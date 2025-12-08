import { useQuery } from '@tanstack/react-query'
import type { CollectionRouter } from '@tinacms/core'
import { gql, request } from 'graphql-request'
import {
  Calendar,
  ChevronLeft,
  FileText,
  Folder,
  GripVertical,
  Home,
  Image,
  Maximize2,
  Menu,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Users,
} from 'lucide-react'
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { TinaProvider, type TinaStore, useTinaStore } from 'tinacms'
import { CollectionList } from './CollectionList'
import { DocumentEditor } from './DocumentEditor'
import { MediaManager } from './MediaManager'
import { VisualEditorPreview } from './VisualEditorPreview'

// API URL from Vite env (set by CLI) or fallback
const API_URL = import.meta.env.TINA_GRAPHQL_URL || 'http://localhost:4001/graphql'

/**
 * Tina config type (used by app package)
 */
interface TinaAppConfig {
  clientId?: string
  apiUrl?: string
  previewUrl?: string
  mediaBaseUrl?: string
  collections?: Array<{
    name: string
    ui?: {
      router?: CollectionRouter
      urlBuilder?: (doc: { document: string }) => string
    }
  }>
}

/**
 * Get Tina config from window with proper typing
 */
function getTinaConfig(): TinaAppConfig | undefined {
  if (typeof window === 'undefined') return undefined
  // biome-ignore lint/suspicious/noExplicitAny: window.__TINA_CONFIG__ may have different types across packages
  return (window as any).__TINA_CONFIG__ as TinaAppConfig | undefined
}

/**
 * GraphQL response types
 */
interface CollectionField {
  name: string
  type: string
  label: string
  required?: boolean
}

interface CollectionData {
  name: string
  label: string
  path: string
  format: string
  fields?: CollectionField[]
}

interface DocumentCountResponse {
  documents: {
    totalCount: number
  }
}

interface TinaAdminProps {
  clientId: string
  apiUrl: string
  branch?: string
  token?: string
}

/**
 * TinaCMS Logo - Official Llama icon
 */
function TinaLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 448 621"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TinaCMS"
    >
      <path
        d="M287.399 275.676C317.558 250.731 330.922 103.315 343.977 50.3249C357.033 -2.6648 411.027 0.0227954 411.027 0.0227954C411.027 0.0227954 397.009 24.4176 402.727 42.6222C408.444 60.8267 447.612 77.0994 447.612 77.0994L439.164 99.3704C439.164 99.3704 421.524 97.114 411.027 118.112C400.53 139.109 424.177 344.885 424.177 344.885C424.177 344.885 354.684 471.46 354.684 524C354.684 576.539 379.552 620.572 379.552 620.572H344.655C344.655 620.572 293.461 559.65 282.963 529.203C272.464 498.757 276.662 468.31 276.662 468.31C276.662 468.31 221.016 465.161 171.674 468.31C122.331 471.46 89.4239 513.876 83.4849 537.603C77.5459 561.329 75.0858 620.572 75.0858 620.572H47.493C30.6986 568.744 17.3602 550.169 24.5962 524C44.6392 451.512 40.7022 410.399 36.0615 392.088C31.4209 373.776 -6.10352e-05 357.794 -6.10352e-05 357.794C15.3916 326.436 31.1026 311.368 98.6837 309.796C166.265 308.225 257.239 300.62 287.399 275.676Z"
        fill="currentColor"
      />
      <path
        d="M106.714 520.964C106.714 520.964 113.844 586.948 151.724 620.573H184.186C151.724 583.798 148.184 487.941 148.184 487.941C131.673 493.317 108.814 512.565 106.714 520.964Z"
        fill="currentColor"
      />
    </svg>
  )
}

/**
 * Check if we're running in local mode
 */
function isLocalMode(): boolean {
  const config = getTinaConfig()
  if (!config) return true
  const isLocalClient = config.clientId === 'local'
  const isLocalApi = !!(
    config.apiUrl?.includes('localhost') || config.apiUrl?.includes('127.0.0.1')
  )
  return isLocalClient || isLocalApi
}

/**
 * Parse hash URL into route state
 */
function parseHash(hash: string): {
  view: 'collections' | 'media'
  collection?: string
  document?: string
} {
  const path = hash.replace(/^#\/?/, '')
  const parts = path.split('/').filter(Boolean)

  if (parts[0] === 'media') {
    return { view: 'media' }
  }

  if (parts[0] === 'collections' && parts.length >= 2) {
    const collection = parts[1]
    const document = parts.length > 2 ? parts.slice(2).join('/') : undefined
    return { view: 'collections', collection, document }
  }

  return { view: 'collections' }
}

/**
 * Build hash URL from route state
 */
function buildHash(view: string, collection?: string | null, document?: string | null): string {
  if (view === 'media') {
    return '#/media'
  }

  if (collection && document) {
    return `#/collections/${collection}/${document}`
  }

  if (collection) {
    return `#/collections/${collection}`
  }

  return '#/collections'
}

export function TinaAdmin({ clientId, apiUrl, branch = 'main', token }: TinaAdminProps) {
  return (
    <StrictMode>
      <TinaProvider clientId={clientId} apiUrl={apiUrl} branch={branch} token={token}>
        <HashRouter />
        <TinaAdminContent />
      </TinaProvider>
    </StrictMode>
  )
}

/**
 * Syncs URL hash with Zustand store
 */
function HashRouter() {
  const setActiveView = useTinaStore((state: TinaStore) => state.setActiveView)
  const selectCollection = useTinaStore((state: TinaStore) => state.selectCollection)
  const selectDocument = useTinaStore((state: TinaStore) => state.selectDocument)
  const activeView = useTinaStore((state: TinaStore) => state.activeView)
  const selectedCollection = useTinaStore((state: TinaStore) => state.selectedCollection)
  const selectedDocument = useTinaStore((state: TinaStore) => state.selectedDocument)

  // biome-ignore lint/correctness/useExhaustiveDependencies: Intentionally run only on mount to initialize state from URL hash
  useEffect(() => {
    const { view, collection, document } = parseHash(window.location.hash)
    setActiveView(view)
    if (collection) selectCollection(collection)
    if (document) selectDocument(document)
  }, [])

  useEffect(() => {
    const handleHashChange = () => {
      const { view, collection, document } = parseHash(window.location.hash)
      setActiveView(view)
      selectCollection(collection || null)
      selectDocument(document || null)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [setActiveView, selectCollection, selectDocument])

  useEffect(() => {
    const newHash = buildHash(activeView, selectedCollection, selectedDocument)
    if (window.location.hash !== newHash) {
      window.history.pushState(null, '', newHash)
    }
  }, [activeView, selectedCollection, selectedDocument])

  return null
}

/**
 * Get icon for collection based on name
 */
function getCollectionIcon(name: string) {
  const iconMap: Record<string, React.ReactNode> = {
    posts: <FileText className="w-4 h-4" />,
    pages: <Home className="w-4 h-4" />,
    events: <Calendar className="w-4 h-4" />,
    authors: <Users className="w-4 h-4" />,
    media: <Image className="w-4 h-4" />,
  }
  return iconMap[name.toLowerCase()] || <Folder className="w-4 h-4" />
}

/**
 * Collections Sidebar - Collapsible sidebar showing all collections
 */
function CollectionsSidebar({
  isCollapsed,
  onCollapsedChange,
  onNavigate,
}: {
  isCollapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  onNavigate?: () => void
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const activeView = useTinaStore((state: TinaStore) => state.activeView)
  const selectedCollection = useTinaStore((state: TinaStore) => state.selectedCollection)
  const selectCollection = useTinaStore((state: TinaStore) => state.selectCollection)
  const selectDocument = useTinaStore((state: TinaStore) => state.selectDocument)
  const setActiveView = useTinaStore((state: TinaStore) => state.setActiveView)

  // Fetch collections from GraphQL - uses same query key as CollectionList for cache sharing
  const { data: collectionsData } = useQuery({
    queryKey: ['collections'],
    queryFn: async () => {
      const query = gql`
        query GetCollections {
          collections {
            name
            label
            path
            format
            fields {
              name
              type
              label
              required
            }
          }
        }
      `
      const result = (await request(API_URL, query)) as { collections: CollectionData[] }
      return result.collections || []
    },
  })

  // Fetch document counts - uses same query key as CollectionList for cache sharing
  const { data: collectionCounts } = useQuery({
    queryKey: ['collectionCounts'],
    queryFn: async () => {
      if (!collectionsData) return {}
      const counts: Record<string, number> = {}
      await Promise.all(
        collectionsData.map(async (col) => {
          try {
            const query = gql`
              query GetDocumentCount($collection: String!) {
                documents(collection: $collection) {
                  totalCount
                }
              }
            `
            const data = (await request(API_URL, query, {
              collection: col.name,
            })) as DocumentCountResponse
            counts[col.name] = data.documents.totalCount
          } catch {
            counts[col.name] = 0
          }
        }),
      )
      return counts
    },
    enabled: !!collectionsData && collectionsData.length > 0,
  })

  const collections = collectionsData || []
  const filteredCollections = collections.filter((c) =>
    (c.label || c.name).toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleCollectionSelect = (name: string) => {
    selectCollection(name)
    selectDocument(null)
    setActiveView('collections')
    onNavigate?.()
  }

  const handleMediaClick = () => {
    selectCollection(null)
    selectDocument(null)
    setActiveView('media')
    onNavigate?.()
  }

  return (
    <div
      className={`h-full bg-white border-r border-gray-200 flex flex-col transition-all duration-200 ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0">
            <TinaLogo className="w-6 h-6 text-white" />
          </div>
          {!isCollapsed && <span className="font-semibold text-gray-900 text-lg">TinaCMS</span>}
        </div>

        {/* Search */}
        {!isCollapsed && (
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search collections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:bg-white focus:border-gray-300 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Collections List */}
      <div className="flex-1 overflow-y-auto">
        <div className={isCollapsed ? 'p-3 space-y-2' : 'p-4 space-y-6'}>
          {/* Content Collections */}
          <div>
            {!isCollapsed && (
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Collections
                </h3>
              </div>
            )}
            <div className="space-y-1">
              {filteredCollections.map((collection: CollectionData) => {
                const isActive = selectedCollection === collection.name
                const count = collectionCounts?.[collection.name]
                return (
                  <button
                    type="button"
                    key={collection.name}
                    onClick={() => handleCollectionSelect(collection.name)}
                    title={
                      isCollapsed
                        ? `${collection.label || collection.name} (${count ?? 0})`
                        : undefined
                    }
                    className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${
                      isCollapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-orange-50 text-orange-600 border border-orange-200'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <div className={isActive ? 'text-orange-500' : 'text-gray-400'}>
                      {getCollectionIcon(collection.name)}
                    </div>
                    {!isCollapsed && (
                      <>
                        <span className="text-sm flex-1 text-left">
                          {collection.label || collection.name}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-medium ${
                            isActive ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {count ?? 0}
                        </span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Media */}
          <div>
            {!isCollapsed && (
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                Assets
              </h3>
            )}
            <div className="space-y-1">
              {(() => {
                const isActive = activeView === 'media'
                return (
                  <button
                    type="button"
                    onClick={handleMediaClick}
                    title={isCollapsed ? 'Media Manager' : undefined}
                    className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${
                      isCollapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-orange-50 text-orange-600 border border-orange-200'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <div className={isActive ? 'text-orange-500' : 'text-gray-400'}>
                      <Image className="w-4 h-4" />
                    </div>
                    {!isCollapsed && (
                      <span className="text-sm flex-1 text-left">Media Manager</span>
                    )}
                  </button>
                )
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className={`border-t border-gray-200 ${isCollapsed ? 'p-3' : 'p-4'}`}>
        <button
          type="button"
          title={isCollapsed ? 'Settings' : undefined}
          className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors hover:bg-gray-100 text-gray-500 ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <Settings className="w-4 h-4" />
          {!isCollapsed && <span className="text-sm">Settings</span>}
        </button>
      </div>
    </div>
  )
}

/**
 * Breadcrumb navigation
 */
function Breadcrumbs() {
  const selectedCollection = useTinaStore((state: TinaStore) => state.selectedCollection)
  const selectedDocument = useTinaStore((state: TinaStore) => state.selectedDocument)
  const selectedFolder = useTinaStore((state: TinaStore) => state.selectedFolder)
  const activeView = useTinaStore((state: TinaStore) => state.activeView)
  const selectCollection = useTinaStore((state: TinaStore) => state.selectCollection)
  const selectDocument = useTinaStore((state: TinaStore) => state.selectDocument)
  const selectFolder = useTinaStore((state: TinaStore) => state.selectFolder)

  const crumbs: { label: string; onClick?: () => void; isFolder?: boolean }[] = []

  if (activeView === 'media') {
    crumbs.push({ label: 'Media' })
  } else {
    crumbs.push({
      label: 'Collections',
      onClick: () => {
        selectCollection(null)
        selectDocument(null)
      },
    })

    if (selectedCollection) {
      crumbs.push({
        label: selectedCollection,
        onClick:
          selectedDocument || selectedFolder
            ? () => {
                selectFolder(null)
                selectDocument(null)
              }
            : undefined,
      })
    }

    // If viewing a folder (no document selected), show folder path
    if (selectedFolder && !selectedDocument) {
      const folderSegments = selectedFolder.split('/')
      folderSegments.forEach((folder: string, index: number) => {
        const folderPath = folderSegments.slice(0, index + 1).join('/')
        const isLastFolder = index === folderSegments.length - 1
        crumbs.push({
          label: folder,
          isFolder: true,
          onClick: isLastFolder ? undefined : () => selectFolder(folderPath),
        })
      })
    }

    // If viewing a document, show the full path with clickable folders
    if (selectedDocument) {
      const pathSegments = selectedDocument.split('/')
      const filename = pathSegments.pop() || selectedDocument

      // Add folder segments (all but the last one which is the filename)
      pathSegments.forEach((folder: string, index: number) => {
        const folderPath = pathSegments.slice(0, index + 1).join('/')
        crumbs.push({
          label: folder,
          isFolder: true,
          onClick: () => {
            selectDocument(null)
            selectFolder(folderPath)
          },
        })
      })

      // Add the filename as the final crumb
      crumbs.push({
        label: filename,
      })
    }
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      {crumbs.map(
        (crumb: { label: string; onClick?: () => void; isFolder?: boolean }, index: number) => (
          <div key={index} className="flex items-center gap-2">
            {index > 0 && <span className="text-gray-300">/</span>}
            {crumb.onClick ? (
              <button
                type="button"
                onClick={crumb.onClick}
                className={`transition-colors ${
                  crumb.isFolder
                    ? 'text-amber-600 hover:text-amber-800 flex items-center gap-1'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                {crumb.isFolder && <Folder className="w-3.5 h-3.5" />}
                {crumb.label}
              </button>
            ) : (
              <span
                className={`font-medium ${crumb.isFolder ? 'text-amber-700 flex items-center gap-1' : 'text-gray-900'}`}
              >
                {crumb.isFolder && <Folder className="w-3.5 h-3.5" />}
                {crumb.label}
              </span>
            )}
          </div>
        ),
      )}
    </div>
  )
}

function TinaAdminContent() {
  const activeView = useTinaStore((state: TinaStore) => state.activeView)
  const selectedCollection = useTinaStore((state: TinaStore) => state.selectedCollection)
  const selectedDocument = useTinaStore((state: TinaStore) => state.selectedDocument)
  const selectCollection = useTinaStore((state: TinaStore) => state.selectCollection)
  const selectDocument = useTinaStore((state: TinaStore) => state.selectDocument)

  const [collectionsSidebarCollapsed, setCollectionsSidebarCollapsed] = useState(false)
  const [contentPanelOpen, setContentPanelOpen] = useState(true)
  const [contentPanelWidth, setContentPanelWidth] = useState(400)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isResizing, setIsResizing] = useState(false)

  const resizeRef = useRef<HTMLDivElement>(null)
  const minWidth = 320
  const maxWidth = 800

  // Get preview URL from config or detect from current location
  const config = getTinaConfig()
  // If we're at /admin, the preview is the root of the same origin
  const defaultPreviewUrl =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.host}`
      : 'http://localhost:3000'
  const previewUrl = config?.previewUrl || defaultPreviewUrl

  // Fetch collections for visual editor
  const { data: collectionsData } = useQuery({
    queryKey: ['collections'],
    queryFn: async () => {
      const data = (await request(
        API_URL,
        gql`
          {
            collections {
              name
              label
              path
              format
            }
          }
        `,
      )) as {
        collections: Array<{
          name: string
          label: string
          path: string
          format: string
        }>
      }
      return data.collections
    },
  })

  interface CollectionWithFormat {
    name: string
    label: string
    path: string
    format: string
  }

  interface ConfigCollection {
    name: string
    ui?: {
      router?: unknown
      urlBuilder?: (doc: { document: string }) => string
    }
  }

  // Map collections for visual editor with routers from config
  const collectionsWithRouters = (collectionsData || []).map((col: CollectionWithFormat) => {
    // Get router from config if available
    const configCollection = config?.collections?.find((c: ConfigCollection) => c.name === col.name)
    return {
      ...col,
      ui: configCollection?.ui,
    }
  })

  // Get current form data from store for visual editing sync
  const activeFormId = useTinaStore((state: TinaStore) => state.activeFormId)
  const forms = useTinaStore((state: TinaStore) => state.forms)
  const formSyncVersion = useTinaStore((state: TinaStore) => state.formSyncVersion)
  const activeFormData = activeFormId ? forms[activeFormId]?.values : undefined

  // Debug: Log form data changes
  useEffect(() => {
    console.log('[TinaAdmin] Form data updated:', {
      activeFormId,
      hasActiveFormData: !!activeFormData,
      activeFormData,
      formsCount: Object.keys(forms).length,
    })
  }, [activeFormId, activeFormData, forms])

  // Debug: Log config and collections to verify urlBuilder is available
  useEffect(() => {
    console.log('[TinaAdmin] Window config:', config)
    console.log('[TinaAdmin] Collections from config:', config?.collections)
    console.log('[TinaAdmin] Collections with routers:', collectionsWithRouters)
    if (config?.collections?.[0]?.ui?.urlBuilder) {
      console.log(
        '[TinaAdmin] urlBuilder is a function:',
        typeof config.collections[0].ui.urlBuilder,
      )
    }
  }, [config, collectionsWithRouters])

  // Handle document selection from visual editor
  const handleDocumentSelect = useCallback(
    (info: { collection: string; document: string; folder?: string }) => {
      selectCollection(info.collection)
      // Build the relative path for the document
      const docPath = info.folder ? `${info.folder}/${info.document}` : info.document
      selectDocument(docPath)
    },
    [selectCollection, selectDocument],
  )

  // Get focusField action from store
  const focusField = useTinaStore((state: TinaStore) => state.focusField)

  // Handle field selection from visual editor (click-to-edit)
  const handleFieldSelect = useCallback(
    (fieldPath: string) => {
      console.log('[TinaAdmin] Field selected:', fieldPath)
      focusField(fieldPath)
    },
    [focusField],
  )

  // Handle resize drag
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
  }, [])

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return

      // Calculate new width based on mouse position
      const sidebarWidth = collectionsSidebarCollapsed ? 80 : 256 // w-20 or w-64
      const newWidth = e.clientX - sidebarWidth

      // Clamp to min/max
      const clampedWidth = Math.min(Math.max(newWidth, minWidth), maxWidth)
      setContentPanelWidth(clampedWidth)
    }

    const handleMouseUp = () => {
      setIsResizing(false)
    }

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, collectionsSidebarCollapsed])

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev)
  }, [])

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Collections Sidebar - always visible */}
      <CollectionsSidebar
        isCollapsed={collectionsSidebarCollapsed}
        onCollapsedChange={setCollectionsSidebarCollapsed}
      />

      {/* Content Panel */}
      <div
        className={`overflow-hidden border-r border-gray-200 bg-white transition-all duration-200 relative ${
          contentPanelOpen ? '' : 'w-0'
        } ${isFullscreen ? 'flex-1' : ''}`}
        style={{
          width: isFullscreen ? undefined : contentPanelOpen ? `${contentPanelWidth}px` : '0px',
        }}
      >
        {contentPanelOpen && (
          <div className="h-full flex flex-col">
            {activeView === 'collections' &&
              (selectedDocument ? (
                <DocumentEditor isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} />
              ) : (
                <CollectionList
                  collection={selectedCollection}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                />
              ))}
            {activeView === 'media' && (
              <MediaManager isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} />
            )}
          </div>
        )}

        {/* Resize Handle - only show when not fullscreen */}
        {contentPanelOpen && !isFullscreen && (
          <div
            ref={resizeRef}
            onMouseDown={handleMouseDown}
            className={`absolute top-0 right-0 w-1 h-full cursor-col-resize group hover:bg-orange-300 transition-colors ${
              isResizing ? 'bg-orange-400' : 'bg-transparent'
            }`}
          >
            <div
              className={`absolute top-1/2 right-0 -translate-y-1/2 translate-x-1/2 w-4 h-8 flex items-center justify-center rounded bg-gray-200 border border-gray-300 opacity-0 group-hover:opacity-100 transition-opacity ${
                isResizing ? 'opacity-100 bg-orange-400 border-orange-400' : ''
              }`}
            >
              <GripVertical className={`h-3 w-3 ${isResizing ? 'text-white' : 'text-gray-500'}`} />
            </div>
          </div>
        )}
      </div>

      {/* Preview Panel - hidden in fullscreen */}
      {!isFullscreen && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar */}
          <div className="h-12 bg-white border-b border-gray-200 flex items-center px-4 gap-3">
            <button
              type="button"
              onClick={() => setCollectionsSidebarCollapsed(!collectionsSidebarCollapsed)}
              className="text-gray-400 hover:text-gray-600"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setContentPanelOpen(!contentPanelOpen)}
              className="text-gray-400 hover:text-gray-600"
            >
              {contentPanelOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            <Breadcrumbs />

            {/* Spacer */}
            <div className="flex-1" />

            {/* Local Mode Badge in top bar */}
            {isLocalMode() && (
              <span className="inline-flex items-center px-2.5 py-1 bg-amber-100 text-amber-800 text-xs font-medium rounded">
                LOCAL
              </span>
            )}
          </div>

          {/* Preview iframe area - full bleed */}
          <div className="flex-1 overflow-hidden">
            <VisualEditorPreview
              previewUrl={previewUrl}
              collections={collectionsWithRouters}
              onDocumentSelect={handleDocumentSelect}
              onFieldSelect={handleFieldSelect}
              currentCollection={selectedCollection ?? undefined}
              currentDocument={selectedDocument ?? undefined}
              formData={activeFormData as Record<string, unknown> | undefined}
              formDataVersion={formSyncVersion}
            />
          </div>
        </div>
      )}
    </div>
  )
}

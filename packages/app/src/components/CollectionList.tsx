import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { gql, request } from 'graphql-request'
import {
  ChevronLeft,
  Circle,
  FileText,
  Folder,
  FolderPlus,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type TinaStore, useTinaStore } from 'tinacms'

interface CollectionListProps {
  collection?: string | null
  isFullscreen?: boolean
  onToggleFullscreen?: () => void
}

// API URLs from Vite env (set by CLI) or fallback
const API_URL = import.meta.env.TINA_GRAPHQL_URL || 'http://localhost:4001/graphql'
const SEARCH_API_URL = import.meta.env.TINA_API_URL
  ? `${import.meta.env.TINA_API_URL}/api/search`
  : 'http://localhost:4001/api/search'

// Search result from the API
interface SearchResultItem {
  _id: string
  _collection: string
  _relativePath: string
  _filename: string
  _title?: string
  _score: number
  _matchedFields?: string[]
  _snippet?: string
}

interface SearchQueryResult {
  results: SearchResultItem[]
  total: number
  nextCursor: string | null
  prevCursor: string | null
}

interface DocumentNode {
  id: string
  filename: string
  basename: string
  relativePath: string
  extension: string
  isFolder: boolean
  title: string | null
  // Search result properties (only present when viewing search results)
  _score?: number
  _snippet?: string
  _matchedFields?: string[]
}

interface DocumentEdge {
  node: DocumentNode
}

interface CollectionField {
  name: string
  type: string
  label: string
  required: boolean
}

interface Collection {
  name: string
  label: string
  path: string | null
  format: string
  fields: CollectionField[]
}

export function CollectionList({
  collection,
  isFullscreen = false,
  onToggleFullscreen,
}: CollectionListProps) {
  const queryClient = useQueryClient()
  const selectCollection = useTinaStore((state: TinaStore) => state.selectCollection)
  const selectDocument = useTinaStore((state: TinaStore) => state.selectDocument)
  const selectedFolder = useTinaStore((state: TinaStore) => state.selectedFolder)
  const selectFolder = useTinaStore((state: TinaStore) => state.selectFolder)

  // Access revisions to show unsaved changes indicator
  const revisions = useTinaStore((state: TinaStore) => state.revisions)

  // Helper to check if a document has unsaved revisions
  const hasUnsavedChanges = useCallback(
    (relativePath: string): boolean => {
      if (!collection) return false
      const formId = `${collection}:${relativePath}`
      const docRevisions = revisions[formId]
      return docRevisions !== undefined && docRevisions.length > 0
    },
    [collection, revisions],
  )

  // Use global folder state
  const currentFolder = selectedFolder
  const setCurrentFolder = selectFolder

  const [showCreateDocument, setShowCreateDocument] = useState(false)
  const [showCreateFolder, setShowCreateFolder] = useState(false)
  const [newDocumentName, setNewDocumentName] = useState('')
  const [newFolderName, setNewFolderName] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // Search state for API-based recursive search
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([])
  const [searchTotal, setSearchTotal] = useState(0)
  const [isSearching, setIsSearching] = useState(false)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  // Execute search against the API (recursive across all documents in collection)
  const executeSearch = useCallback(
    async (query: string) => {
      if (!query.trim() || !collection) {
        setSearchResults([])
        setSearchTotal(0)
        return
      }

      // Cancel any in-flight request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      abortControllerRef.current = new AbortController()

      setIsSearching(true)

      try {
        const params = new URLSearchParams()
        params.set('q', query)
        params.set('collections', collection)
        params.set('limit', '50')

        const response = await fetch(`${SEARCH_API_URL}?${params}`, {
          signal: abortControllerRef.current.signal,
        })

        if (!response.ok) {
          throw new Error(`Search failed: ${response.statusText}`)
        }

        const data: SearchQueryResult = await response.json()
        setSearchResults(data.results)
        setSearchTotal(data.total)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return // Request was cancelled
        }
        console.error('Search failed:', err)
        setSearchResults([])
        setSearchTotal(0)
      } finally {
        setIsSearching(false)
      }
    },
    [collection],
  )

  // Debounced search effect
  useEffect(() => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current)
    }

    if (!searchQuery.trim()) {
      setSearchResults([])
      setSearchTotal(0)
      return
    }

    searchTimerRef.current = setTimeout(() => {
      executeSearch(searchQuery)
    }, 300)

    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current)
      }
    }
  }, [searchQuery, executeSearch])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [])

  const { data: collections } = useQuery({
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
              fields {
                name
                type
                label
                required
              }
            }
          }
        `,
      )) as { collections: Collection[] }
      return data.collections
    },
  })

  const { data: collectionCounts } = useQuery({
    queryKey: ['collectionCounts'],
    queryFn: async () => {
      if (!collections) return {}
      const counts: Record<string, number> = {}
      await Promise.all(
        collections.map(async (col) => {
          try {
            const data = (await request(
              API_URL,
              gql`
                query GetDocumentCount($collection: String!) {
                  documents(collection: $collection) {
                    totalCount
                  }
                }
              `,
              { collection: col.name },
            )) as { documents: { totalCount: number } }
            counts[col.name] = data.documents.totalCount
          } catch {
            counts[col.name] = 0
          }
        }),
      )
      return counts
    },
    enabled: !!collections && collections.length > 0,
  })

  const { data: documentsData, isLoading: documentsLoading } = useQuery({
    queryKey: ['documents', collection, currentFolder],
    queryFn: async () => {
      if (!collection) return null
      const data = (await request(
        API_URL,
        gql`
          query GetDocuments($collection: String!, $folder: String) {
            documents(collection: $collection, folder: $folder) {
              totalCount
              edges {
                node {
                  id
                  filename
                  basename
                  relativePath
                  extension
                  isFolder
                  title
                }
              }
            }
          }
        `,
        { collection, folder: currentFolder },
      )) as {
        documents: {
          totalCount: number
          edges: Array<{ node: DocumentNode }>
        }
      }
      return data.documents
    },
    enabled: !!collection,
  })

  // When searching: use API search results (recursive across all documents)
  // When not searching: show current folder's documents
  const isSearchActive = searchQuery.trim().length > 0

  // Convert search results to document nodes for display
  const searchResultsAsDocuments = useMemo(() => {
    return searchResults.map((result: SearchResultItem) => ({
      node: {
        id: result._id,
        filename: result._filename,
        basename: result._filename.replace(/\.(md|mdx)$/, ''),
        relativePath: result._relativePath,
        extension: result._filename.split('.').pop() || 'md',
        isFolder: false, // Search results are always documents
        title: result._title || null,
        // Extra search result info
        _score: result._score,
        _snippet: result._snippet,
        _matchedFields: result._matchedFields,
      },
    }))
  }, [searchResults])

  // Filtered documents: use search results when searching, folder contents otherwise
  const filteredDocuments = useMemo(() => {
    if (isSearchActive) {
      // Return search results from API (recursive across entire collection)
      return searchResultsAsDocuments
    }
    // Return folder contents (not filtered)
    return documentsData?.edges || []
  }, [isSearchActive, searchResultsAsDocuments, documentsData?.edges])

  const createDocumentMutation = useMutation({
    mutationFn: async ({ name, data }: { name: string; data: object }) => {
      const currentCollection = collections?.find((c) => c.name === collection)
      const format = currentCollection?.format || 'md'
      const filename = name.endsWith(`.${format}`) ? name : `${name}.${format}`
      const relativePath = currentFolder ? `${currentFolder}/${filename}` : filename

      return request(
        API_URL,
        gql`
          mutation CreateDocument(
            $collection: String!
            $relativePath: String!
            $data: String!
          ) {
            createDocument(
              collection: $collection
              relativePath: $relativePath
              data: $data
            ) {
              id
              filename
            }
          }
        `,
        { collection, relativePath, data: JSON.stringify(data) },
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', collection] })
      setShowCreateDocument(false)
      setNewDocumentName('')
    },
  })

  const createFolderMutation = useMutation({
    mutationFn: async (folderName: string) => {
      const folderPath = currentFolder ? `${currentFolder}/${folderName}` : folderName

      return request(
        API_URL,
        gql`
          mutation CreateFolder($collection: String!, $folderPath: String!) {
            createFolder(collection: $collection, folderPath: $folderPath) {
              name
              path
            }
          }
        `,
        { collection, folderPath },
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', collection] })
      setShowCreateFolder(false)
      setNewFolderName('')
    },
  })

  const handleCreateDocument = () => {
    if (!newDocumentName.trim()) return
    createDocumentMutation.mutate({
      name: newDocumentName.trim(),
      data: { title: newDocumentName.trim() },
    })
  }

  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return
    createFolderMutation.mutate(newFolderName.trim())
  }

  const handleItemClick = (item: DocumentNode) => {
    if (item.isFolder) {
      setCurrentFolder(item.relativePath)
    } else {
      selectDocument(item.relativePath)
    }
  }

  const handleBack = () => {
    if (currentFolder) {
      const parts = currentFolder.split('/')
      if (parts.length > 1) {
        setCurrentFolder(parts.slice(0, -1).join('/'))
      } else {
        setCurrentFolder(null)
      }
    } else {
      selectCollection(null)
    }
  }

  const currentCollectionData = collections?.find((c) => c.name === collection)

  // If no collection is selected, show collection cards overview
  if (!collection) {
    return (
      <div className="flex flex-col h-full bg-white">
        {/* Header */}
        <header className="border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Collections</h1>
              <p className="text-sm text-gray-500 mt-1">
                {collections?.length || 0} collection
                {collections?.length !== 1 ? 's' : ''}
              </p>
            </div>
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors rounded"
                title={isFullscreen ? 'Exit fullscreen' : 'Expand to fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
        </header>

        {/* Collection Cards Grid */}
        <div className="flex-1 overflow-auto px-6 py-6">
          {!collections || collections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Folder className="w-12 h-12 text-gray-300 mb-4" />
              <h2 className="text-lg font-medium text-gray-900 mb-1">No collections found</h2>
              <p className="text-sm text-gray-500">Configure collections in your tina/config.ts</p>
            </div>
          ) : (
            <div
              className="grid gap-4"
              style={{
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              }}
            >
              {collections.map((col: Collection) => (
                <button
                  type="button"
                  key={col.name}
                  onClick={() => selectCollection(col.name)}
                  className="group flex flex-col p-6 bg-white border-2 border-gray-200 hover:border-orange-500 hover:shadow-lg rounded-xl text-left transition-all"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center justify-center w-12 h-12 bg-orange-100 rounded-lg group-hover:bg-orange-500 transition-colors">
                      <Folder className="w-6 h-6 text-orange-600 group-hover:text-white transition-colors" />
                    </div>
                    {collectionCounts && (
                      <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs font-semibold rounded-full">
                        {collectionCounts[col.name] || 0}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">{col.label}</h3>
                  <p className="text-sm text-gray-500 mb-3 line-clamp-2">
                    {col.path || 'No path configured'}
                  </p>
                  <div className="flex items-center gap-2 mt-auto">
                    <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-mono rounded">
                      {col.format || 'md'}
                    </span>
                    <span className="text-xs text-gray-400">
                      {col.fields.length} field
                      {col.fields.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Document list view for selected collection

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header - Two lines */}
      <header className="border-b border-gray-200">
        {/* Top line: Back button and collection name */}
        <div className="flex items-center gap-4 px-6 py-3">
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          <div className="h-4 w-px bg-gray-200" />

          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-gray-900">
              {currentCollectionData?.label || collection}
            </h1>
            {currentCollectionData?.format && (
              <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-mono rounded">
                {currentCollectionData.format}
              </span>
            )}
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Fullscreen button */}
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors rounded"
              title={isFullscreen ? 'Exit fullscreen' : 'Expand to fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Bottom line: Actions */}
        <div
          className={`${isFullscreen ? 'flex' : ''} items-center gap-2 px-6 py-3 bg-gray-50 border-t border-gray-100 ${isFullscreen ? 'justify-end' : 'justify-center'}`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateFolder(true)}
              className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <FolderPlus className="w-4 h-4" />
              New Folder
            </button>
            <button
              type="button"
              onClick={() => setShowCreateDocument(true)}
              className="flex items-center gap-2 px-4 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Document
            </button>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <div className="px-6 py-3 border-b border-gray-100">
        <div className="relative max-w-md">
          {isSearching ? (
            <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 animate-spin" />
          ) : (
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          )}
          <input
            type="text"
            placeholder="Search all documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:bg-white focus:border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500 mt-2">
          {isSearchActive ? (
            isSearching ? (
              'Searching...'
            ) : (
              <>
                {searchTotal} result{searchTotal !== 1 ? 's' : ''} across all documents
              </>
            )
          ) : documentsData ? (
            <>
              {documentsData.totalCount} {documentsData.totalCount === 1 ? 'item' : 'items'} in{' '}
              {currentFolder || 'root'}
            </>
          ) : null}
        </p>
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-auto px-6 py-4">
        {documentsLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-pulse text-sm text-gray-500">Loading...</div>
          </div>
        ) : filteredDocuments.length === 0 ? (
          searchQuery.trim() ? (
            // No results from search
            <div className="flex flex-col items-center justify-center py-16">
              <Search className="w-12 h-12 text-gray-300 mb-4" />
              <h2 className="text-lg font-medium text-gray-900 mb-1">No results found</h2>
              <p className="text-sm text-gray-500 mb-4">No documents match "{searchQuery}"</p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 text-sm font-medium rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
              >
                Clear search
              </button>
            </div>
          ) : (
            // Empty collection
            <div className="flex flex-col items-center justify-center py-16">
              <FileText className="w-12 h-12 text-gray-300 mb-4" />
              <h2 className="text-lg font-medium text-gray-900 mb-1">No documents yet</h2>
              <p className="text-sm text-gray-500 mb-4">Create your first document or folder</p>
              <button
                type="button"
                onClick={() => setShowCreateDocument(true)}
                className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Document
              </button>
            </div>
          )
        ) : (
          <div className="flex flex-col gap-1">
            {filteredDocuments.map((edge: DocumentEdge) => (
              <button
                type="button"
                key={edge.node.id}
                onClick={() => handleItemClick(edge.node)}
                className="flex items-center gap-3 px-4 py-3 text-left rounded-lg hover:bg-gray-50 transition-colors group"
              >
                <div className="relative flex items-center justify-center w-9 h-9 bg-gray-100 rounded-lg group-hover:bg-orange-50">
                  {edge.node.isFolder ? (
                    <Folder className="w-5 h-5 text-gray-500" />
                  ) : (
                    <FileText className="w-5 h-5 text-gray-500 group-hover:text-orange-500" />
                  )}
                  {/* Unsaved changes indicator */}
                  {!edge.node.isFolder && hasUnsavedChanges(edge.node.relativePath) && (
                    <Circle
                      className="absolute -top-1 -right-1 w-3 h-3 text-yellow-500 fill-yellow-500"
                      strokeWidth={0}
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {edge.node.title || edge.node.basename}
                    </p>
                    {/* Unsaved changes badge */}
                    {!edge.node.isFolder && hasUnsavedChanges(edge.node.relativePath) && (
                      <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-yellow-100 text-yellow-700 rounded">
                        Unsaved
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 font-mono truncate">
                    {edge.node.isFolder
                      ? 'folder'
                      : isSearchActive
                        ? edge.node.relativePath
                        : edge.node.filename}
                  </p>
                </div>
                {/* Show search score indicator */}
                {isSearchActive && edge.node._score !== undefined && (
                  <div className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 text-xs rounded-full">
                    {Math.round(edge.node._score * 100)}% match
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Create Document Modal */}
      {showCreateDocument && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowCreateDocument(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Create New Document</h2>
              <button
                type="button"
                onClick={() => setShowCreateDocument(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-4">
              <label
                htmlFor="new-document-name"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Document Name
              </label>
              <input
                id="new-document-name"
                type="text"
                placeholder="my-document"
                value={newDocumentName}
                onChange={(e) => setNewDocumentName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateDocument()}
                className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-mono"
              />
              <p className="text-xs text-gray-500 mt-2">
                Will be saved as {newDocumentName || 'my-document'}.
                {currentCollectionData?.format || 'md'}
              </p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowCreateDocument(false)}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateDocument}
                disabled={!newDocumentName.trim() || createDocumentMutation.isPending}
                className="px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {createDocumentMutation.isPending ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {showCreateFolder && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowCreateFolder(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Create New Folder</h2>
              <button
                type="button"
                onClick={() => setShowCreateFolder(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-4">
              <label
                htmlFor="new-folder-name"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Folder Name
              </label>
              <input
                id="new-folder-name"
                type="text"
                placeholder="my-folder"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-mono"
              />
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowCreateFolder(false)}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim() || createFolderMutation.isPending}
                className="px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {createFolderMutation.isPending ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

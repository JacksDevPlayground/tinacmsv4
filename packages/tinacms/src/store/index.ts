import type { FieldPlugin, MediaPlugin } from '@tinacms/core'
import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import { type AuthSlice, createAuthSlice } from './auth'
import { type BranchSlice, createBranchSlice } from './branch'
import {
  type CollectionDocuments,
  type DocumentInfo,
  type DocumentsSlice,
  createDocumentsSlice,
} from './documents'
import { type DraftSlice, type Revision, createDraftSlice } from './draft'
import { type FormsSlice, createFormsSlice } from './forms'
import { type MediaSlice, createMediaSlice } from './media'
import {
  type NavigationSegment,
  type NavigationSlice,
  type PanelState,
  createNavigationSlice,
} from './navigation'
import { type UISlice, createUISlice } from './ui'

// Re-export types
export type { Revision } from './draft'
export type { DocumentInfo, CollectionDocuments } from './documents'
export type { NavigationSegment, PanelState } from './navigation'

// biome-ignore lint/suspicious/noExplicitAny: FieldPlugin variance requires any for registration
type AnyFieldPlugin = FieldPlugin<any>

// Plugins slice
export interface PluginsSlice {
  fieldPlugins: Record<string, FieldPlugin<unknown>>
  mediaPlugin: MediaPlugin | null
  registerFieldPlugin: (plugin: AnyFieldPlugin) => void
  unregisterFieldPlugin: (name: string) => void
  getFieldPlugin: (name: string) => FieldPlugin<unknown> | undefined
  registerMediaPlugin: (plugin: MediaPlugin) => void
  getMediaPlugin: () => MediaPlugin | null
}

// Combined store type
export type TinaStore = AuthSlice &
  FormsSlice &
  MediaSlice &
  UISlice &
  DraftSlice &
  BranchSlice &
  DocumentsSlice &
  NavigationSlice &
  PluginsSlice

// State to persist (auth, UI preferences, draft revisions, and branch settings)
type PersistedState = Pick<
  TinaStore,
  | 'user'
  | 'token'
  | 'isAuthenticated'
  | 'theme'
  | 'sidebarOpen'
  | 'revisions'
  | 'autoSaveEnabled'
  | 'maxRevisionsPerDocument'
  | 'enabled'
  | 'currentBranch'
>

// Create the main Zustand store with middlewares: persist -> devtools
export const useTinaStore = create<TinaStore>()(
  devtools(
    persist(
      (set, get, api) => ({
        // Auth slice
        ...createAuthSlice(set, get, api),

        // Forms slice
        ...createFormsSlice(set, get, api),

        // Media slice
        ...createMediaSlice(set, get, api),

        // UI slice
        ...createUISlice(set, get, api),

        // Draft slice (revisions/versions)
        ...createDraftSlice(set, get, api),

        // Branch slice (git branch management)
        ...createBranchSlice(set, get, api),

        // Documents slice (collection documents cache)
        ...createDocumentsSlice(set, get, api),

        // Navigation slice (form navigation path)
        ...createNavigationSlice(set, get, api),

        // Plugins slice
        fieldPlugins: {},
        mediaPlugin: null,

        registerFieldPlugin: (plugin: AnyFieldPlugin) =>
          set((state) => ({
            fieldPlugins: { ...state.fieldPlugins, [plugin.name]: plugin as FieldPlugin<unknown> },
          })),

        unregisterFieldPlugin: (name: string) =>
          set((state) => {
            const { [name]: removed, ...remainingPlugins } = state.fieldPlugins
            return { fieldPlugins: remainingPlugins }
          }),

        getFieldPlugin: (name: string) => get().fieldPlugins[name],

        registerMediaPlugin: (plugin: MediaPlugin) => set({ mediaPlugin: plugin }),

        getMediaPlugin: () => get().mediaPlugin,
      }),
      {
        name: 'tina-store',
        // Persist auth, UI preferences, draft revisions, and branch settings
        partialize: (state): PersistedState => ({
          user: state.user,
          token: state.token,
          isAuthenticated: state.isAuthenticated,
          theme: state.theme,
          sidebarOpen: state.sidebarOpen,
          // Draft revisions (saved document versions)
          revisions: state.revisions,
          autoSaveEnabled: state.autoSaveEnabled,
          maxRevisionsPerDocument: state.maxRevisionsPerDocument,
          // Branch settings
          enabled: state.enabled,
          currentBranch: state.currentBranch,
        }),
      },
    ),
    { name: 'TinaCMS Store' },
  ),
)

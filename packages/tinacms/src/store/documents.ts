import { StateCreator } from "zustand";

export interface DocumentInfo {
  id: string;
  relativePath: string;
  title?: string;
  basename: string;
  collection: string;
}

export interface CollectionDocuments {
  documents: DocumentInfo[];
  isLoading: boolean;
  lastFetched: number | null;
  error: string | null;
}

export interface DocumentsSlice {
  /** Documents grouped by collection */
  documentsByCollection: Record<string, CollectionDocuments>;

  // Actions
  setCollectionLoading: (collection: string, isLoading: boolean) => void;
  setCollectionDocuments: (
    collection: string,
    documents: DocumentInfo[],
  ) => void;
  setCollectionError: (collection: string, error: string | null) => void;
  getCollectionDocuments: (collection: string) => CollectionDocuments | null;
  invalidateCollection: (collection: string) => void;
  invalidateAllCollections: () => void;
}

const CACHE_TTL = 60000; // 1 minute cache

export const createDocumentsSlice: StateCreator<DocumentsSlice> = (
  set,
  get,
) => ({
  documentsByCollection: {},

  setCollectionLoading: (collection: string, isLoading: boolean) =>
    set((state) => ({
      documentsByCollection: {
        ...state.documentsByCollection,
        [collection]: {
          ...(state.documentsByCollection[collection] || {
            documents: [],
            lastFetched: null,
            error: null,
          }),
          isLoading,
        },
      },
    })),

  setCollectionDocuments: (collection: string, documents: DocumentInfo[]) =>
    set((state) => ({
      documentsByCollection: {
        ...state.documentsByCollection,
        [collection]: {
          documents,
          isLoading: false,
          lastFetched: Date.now(),
          error: null,
        },
      },
    })),

  setCollectionError: (collection: string, error: string | null) =>
    set((state) => ({
      documentsByCollection: {
        ...state.documentsByCollection,
        [collection]: {
          ...(state.documentsByCollection[collection] || {
            documents: [],
            lastFetched: null,
          }),
          isLoading: false,
          error,
        },
      },
    })),

  getCollectionDocuments: (collection: string) => {
    const collectionData = get().documentsByCollection[collection];
    if (!collectionData) return null;

    // Check if cache is still valid
    if (
      collectionData.lastFetched &&
      Date.now() - collectionData.lastFetched < CACHE_TTL
    ) {
      return collectionData;
    }

    // Cache expired
    return null;
  },

  invalidateCollection: (collection: string) =>
    set((state) => {
      const { [collection]: removed, ...remaining } =
        state.documentsByCollection;
      return { documentsByCollection: remaining };
    }),

  invalidateAllCollections: () => set({ documentsByCollection: {} }),
});

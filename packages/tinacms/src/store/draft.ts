import { StateCreator } from "zustand";

// Revision represents a saved version of a document
export interface Revision {
  id: string;
  formId: string;
  collectionName: string;
  documentId: string;
  values: Record<string, unknown>;
  timestamp: number;
  message?: string;
  autoSave?: boolean;
}

export interface DraftSlice {
  // State - revisions stored by formId
  revisions: Record<string, Revision[]>;
  currentRevisionId: string | null;
  autoSaveEnabled: boolean;
  maxRevisionsPerDocument: number;

  // Actions
  saveRevision: (
    formId: string,
    collectionName: string,
    documentId: string,
    values: Record<string, unknown>,
    message?: string,
    autoSave?: boolean,
  ) => void;
  loadRevision: (revisionId: string) => Revision | null;
  deleteRevision: (revisionId: string) => void;
  clearRevisions: (formId: string) => void;
  clearAllRevisions: () => void;
  getRevisionHistory: (formId: string) => Revision[];
  setCurrentRevision: (revisionId: string | null) => void;
  toggleAutoSave: () => void;
  setAutoSaveEnabled: (enabled: boolean) => void;
  setMaxRevisionsPerDocument: (max: number) => void;
}

export const createDraftSlice: StateCreator<DraftSlice> = (set, get) => ({
  // Initial state
  revisions: {},
  currentRevisionId: null,
  autoSaveEnabled: true,
  maxRevisionsPerDocument: 50,

  // Actions
  saveRevision: (
    formId,
    collectionName,
    documentId,
    values,
    message,
    autoSave = false,
  ) =>
    set((state) => {
      const revision: Revision = {
        id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        formId,
        collectionName,
        documentId,
        values,
        timestamp: Date.now(),
        message,
        autoSave,
      };

      const formRevisions = state.revisions[formId] || [];
      const newRevisions = [revision, ...formRevisions].slice(
        0,
        state.maxRevisionsPerDocument,
      );

      return {
        revisions: {
          ...state.revisions,
          [formId]: newRevisions,
        },
        currentRevisionId: revision.id,
      };
    }),

  loadRevision: (revisionId: string) => {
    const state = get();
    for (const formId in state.revisions) {
      const revisionsList = state.revisions[formId];
      if (revisionsList) {
        const revision = revisionsList.find((r) => r.id === revisionId);
        if (revision) return revision;
      }
    }
    return null;
  },

  deleteRevision: (revisionId: string) =>
    set((state) => {
      const newRevisions = { ...state.revisions };

      for (const formId in newRevisions) {
        const revisionsList = newRevisions[formId];
        if (revisionsList) {
          newRevisions[formId] = revisionsList.filter(
            (r) => r.id !== revisionId,
          );
          if (newRevisions[formId]?.length === 0) {
            delete newRevisions[formId];
          }
        }
      }

      return {
        revisions: newRevisions,
        currentRevisionId:
          state.currentRevisionId === revisionId
            ? null
            : state.currentRevisionId,
      };
    }),

  clearRevisions: (formId: string) =>
    set((state) => {
      const { [formId]: removed, ...remainingRevisions } = state.revisions;
      const hasCurrentRevision =
        removed?.some((r) => r.id === state.currentRevisionId) ?? false;
      return {
        revisions: remainingRevisions,
        currentRevisionId: hasCurrentRevision ? null : state.currentRevisionId,
      };
    }),

  clearAllRevisions: () =>
    set({
      revisions: {},
      currentRevisionId: null,
    }),

  getRevisionHistory: (formId: string) => {
    const state = get();
    return state.revisions[formId] || [];
  },

  setCurrentRevision: (revisionId: string | null) =>
    set({ currentRevisionId: revisionId }),

  toggleAutoSave: () =>
    set((state) => ({ autoSaveEnabled: !state.autoSaveEnabled })),

  setAutoSaveEnabled: (enabled: boolean) => set({ autoSaveEnabled: enabled }),

  setMaxRevisionsPerDocument: (max: number) =>
    set({ maxRevisionsPerDocument: max }),
});

import { StateCreator } from "zustand";

export type ActiveView = "collections" | "media" | "settings";

export interface UISlice {
  // State
  sidebarOpen: boolean;
  theme: "light" | "dark" | "system";
  editMode: boolean;
  activeView: ActiveView;
  selectedCollection: string | null;
  selectedDocument: string | null;
  selectedFolder: string | null;
  focusedField: string | null;
  // Actions
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  toggleEditMode: () => void;
  setEditMode: (enabled: boolean) => void;
  setActiveView: (view: ActiveView) => void;
  selectCollection: (collection: string | null) => void;
  selectDocument: (document: string | null) => void;
  selectFolder: (folder: string | null) => void;
  focusField: (fieldPath: string | null) => void;
}

export const createUISlice: StateCreator<UISlice> = (set) => ({
  // Initial state
  sidebarOpen: true,
  theme: "system",
  editMode: false,
  activeView: "collections",
  selectedCollection: null,
  selectedDocument: null,
  selectedFolder: null,
  focusedField: null,

  // Actions
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),

  setTheme: (theme: "light" | "dark" | "system") => set({ theme }),

  toggleEditMode: () => set((state) => ({ editMode: !state.editMode })),

  setEditMode: (enabled: boolean) => set({ editMode: enabled }),

  setActiveView: (view: ActiveView) => set({ activeView: view }),

  selectCollection: (collection: string | null) =>
    set({
      selectedCollection: collection,
      selectedDocument: null,
      selectedFolder: null,
    }),

  selectDocument: (document: string | null) =>
    set({ selectedDocument: document }),

  selectFolder: (folder: string | null) =>
    set({ selectedFolder: folder, selectedDocument: null }),

  focusField: (fieldPath: string | null) => set({ focusedField: fieldPath }),
});

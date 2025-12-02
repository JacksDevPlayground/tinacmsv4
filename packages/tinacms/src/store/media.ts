import { StateCreator } from "zustand";
import type { MediaItem } from "../types";

export interface MediaSlice {
  items: MediaItem[];
  selectedItems: string[];
  currentDirectory: string;
  isLoading: boolean;

  // Actions
  setMediaItems: (items: MediaItem[]) => void;
  addMediaItem: (item: MediaItem) => void;
  removeMediaItem: (itemId: string) => void;
  selectMediaItem: (itemId: string) => void;
  deselectMediaItem: (itemId: string) => void;
  clearSelection: () => void;
  setCurrentDirectory: (directory: string) => void;
  setLoading: (isLoading: boolean) => void;
}

export const createMediaSlice: StateCreator<MediaSlice> = (set) => ({
  items: [],
  selectedItems: [],
  currentDirectory: "/",
  isLoading: false,

  setMediaItems: (items: MediaItem[]) => set({ items }),

  addMediaItem: (item: MediaItem) =>
    set((state) => ({
      items: [...state.items, item],
    })),

  removeMediaItem: (itemId: string) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== itemId),
      selectedItems: state.selectedItems.filter((id) => id !== itemId),
    })),

  selectMediaItem: (itemId: string) =>
    set((state) => ({
      selectedItems: state.selectedItems.includes(itemId)
        ? state.selectedItems
        : [...state.selectedItems, itemId],
    })),

  deselectMediaItem: (itemId: string) =>
    set((state) => ({
      selectedItems: state.selectedItems.filter((id) => id !== itemId),
    })),

  clearSelection: () => set({ selectedItems: [] }),

  setCurrentDirectory: (directory: string) =>
    set({ currentDirectory: directory }),

  setLoading: (isLoading: boolean) => set({ isLoading }),
});

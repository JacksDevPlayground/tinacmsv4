import { StateCreator } from "zustand";

export interface BranchSlice {
  // State
  enabled: boolean;
  branches: string[];
  currentBranch: string | null;
  // Actions
  enableBranching: () => void;
  disableBranching: () => void;
  setBranches: (branches: string[]) => void;
  setCurrentBranch: (branch: string | null) => void;
  createBranch: (branchName: string) => void;
  deleteBranch: (branchName: string) => void;
}

export const createBranchSlice: StateCreator<BranchSlice> = (set) => ({
  // Initial state
  enabled: false,
  branches: [],
  currentBranch: null,

  // Actions
  enableBranching: () => set({ enabled: true }),

  disableBranching: () => set({ enabled: false, currentBranch: null }),

  setBranches: (branches: string[]) => set({ branches }),

  setCurrentBranch: (branch: string | null) => set({ currentBranch: branch }),

  createBranch: (branchName: string) =>
    set((state) => ({
      branches: [...state.branches, branchName],
    })),

  deleteBranch: (branchName: string) =>
    set((state) => ({
      branches: state.branches.filter((b) => b !== branchName),
      currentBranch:
        state.currentBranch === branchName ? null : state.currentBranch,
    })),
});

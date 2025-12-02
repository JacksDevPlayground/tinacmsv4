import { StateCreator } from "zustand";
import type { User } from "../types";

export interface AuthSlice {
  // State
  user: User | null;
  isAuthenticated: boolean;
  token: string | null;
  // Actions
  login: (user: User, token: string) => void;
  logout: () => void;
  setToken: (token: string | null) => void;
}

export const createAuthSlice: StateCreator<AuthSlice> = (set) => ({
  // Initial state
  user: null,
  isAuthenticated: false,
  token: null,

  // Actions
  login: (user: User, token: string) =>
    set({
      user,
      token,
      isAuthenticated: true,
    }),

  logout: () =>
    set({
      user: null,
      token: null,
      isAuthenticated: false,
    }),

  setToken: (token: string | null) => set({ token }),
});

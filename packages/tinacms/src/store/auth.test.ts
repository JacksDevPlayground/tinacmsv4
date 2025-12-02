import { describe, test, expect } from "bun:test";
import { create } from "zustand";
import { createAuthSlice, type AuthSlice } from "./auth";

describe("AuthSlice", () => {
  test("should initialize with default state", () => {
    const store = create<AuthSlice>()(createAuthSlice);
    const state = store.getState();

    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.token).toBeNull();
  });

  test("should login user", () => {
    const store = create<AuthSlice>()(createAuthSlice);
    const user = { id: "1", email: "test@example.com", name: "Test User" };
    const token = "test-token-123";

    store.getState().login(user, token);
    const state = store.getState();

    expect(state.user).toEqual(user);
    expect(state.token).toBe(token);
    expect(state.isAuthenticated).toBe(true);
  });

  test("should logout user", () => {
    const store = create<AuthSlice>()(createAuthSlice);
    const user = { id: "1", email: "test@example.com", name: "Test User" };

    // Login first
    store.getState().login(user, "token");
    expect(store.getState().isAuthenticated).toBe(true);

    // Then logout
    store.getState().logout();
    const state = store.getState();

    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });

  test("should set token", () => {
    const store = create<AuthSlice>()(createAuthSlice);
    const token = "new-token-456";

    store.getState().setToken(token);
    expect(store.getState().token).toBe(token);
  });

  test("should clear token", () => {
    const store = create<AuthSlice>()(createAuthSlice);

    store.getState().setToken("some-token");
    expect(store.getState().token).toBe("some-token");

    store.getState().setToken(null);
    expect(store.getState().token).toBeNull();
  });

  test("should handle multiple login/logout cycles", () => {
    const store = create<AuthSlice>()(createAuthSlice);
    const user1 = { id: "1", email: "user1@example.com", name: "User 1" };
    const user2 = { id: "2", email: "user2@example.com", name: "User 2" };

    // First login
    store.getState().login(user1, "token1");
    expect(store.getState().user).toEqual(user1);

    // Logout
    store.getState().logout();
    expect(store.getState().user).toBeNull();

    // Second login with different user
    store.getState().login(user2, "token2");
    expect(store.getState().user).toEqual(user2);
    expect(store.getState().token).toBe("token2");
  });
});

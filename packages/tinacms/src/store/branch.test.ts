import { describe, test, expect } from "bun:test";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import { createBranchSlice, type BranchSlice } from "./branch";

describe("BranchSlice", () => {
  test("should initialize with default state", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);
    const state = store.getState();

    expect(state.enabled).toBe(false);
    expect(state.branches).toEqual([]);
    expect(state.currentBranch).toBeNull();
  });

  test("should enable branching", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);

    store.getState().enableBranching();
    expect(store.getState().enabled).toBe(true);
  });

  test("should disable branching", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);

    store.getState().enableBranching();
    store.getState().setCurrentBranch("feature-branch");

    store.getState().disableBranching();
    const state = store.getState();

    expect(state.enabled).toBe(false);
    expect(state.currentBranch).toBeNull();
  });

  test("should set branches", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);
    const branches = ["main", "feature-1", "feature-2"];

    store.getState().setBranches(branches);
    expect(store.getState().branches).toEqual(branches);
  });

  test("should set current branch", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);
    const branchName = "feature-branch";

    store.getState().setCurrentBranch(branchName);
    expect(store.getState().currentBranch).toBe(branchName);
  });

  test("should create branch", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);

    store.getState().createBranch("feature-1");
    expect(store.getState().branches).toEqual(["feature-1"]);

    store.getState().createBranch("feature-2");
    expect(store.getState().branches).toEqual(["feature-1", "feature-2"]);
  });

  test("should delete branch", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);

    store.getState().setBranches(["main", "feature-1", "feature-2"]);
    store.getState().deleteBranch("feature-1");

    expect(store.getState().branches).toEqual(["main", "feature-2"]);
  });

  test("should clear current branch when deleting active branch", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);

    store.getState().setBranches(["main", "feature-1"]);
    store.getState().setCurrentBranch("feature-1");

    store.getState().deleteBranch("feature-1");

    expect(store.getState().branches).toEqual(["main"]);
    expect(store.getState().currentBranch).toBeNull();
  });

  test("should not clear current branch when deleting different branch", () => {
    const store: UseBoundStore<StoreApi<BranchSlice>> =
      create<BranchSlice>(createBranchSlice);

    store.getState().setBranches(["main", "feature-1", "feature-2"]);
    store.getState().setCurrentBranch("feature-2");

    store.getState().deleteBranch("feature-1");

    expect(store.getState().branches).toEqual(["main", "feature-2"]);
    expect(store.getState().currentBranch).toBe("feature-2");
  });
});

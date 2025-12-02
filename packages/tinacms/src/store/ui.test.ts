import { describe, test, expect } from "bun:test";
import { create } from "zustand";
import { createUISlice, type UISlice } from "./ui";

describe("UISlice", () => {
  test("should initialize with default state", () => {
    const store = create<UISlice>()(createUISlice);
    const state = store.getState();

    expect(state.sidebarOpen).toBe(true);
    expect(state.theme).toBe("system");
    expect(state.editMode).toBe(false);
    expect(state.activeView).toBe("collections");
    expect(state.selectedCollection).toBeNull();
    expect(state.selectedDocument).toBeNull();
  });

  test("should toggle sidebar", () => {
    const store = create<UISlice>()(createUISlice);

    expect(store.getState().sidebarOpen).toBe(true);

    store.getState().toggleSidebar();
    expect(store.getState().sidebarOpen).toBe(false);

    store.getState().toggleSidebar();
    expect(store.getState().sidebarOpen).toBe(true);
  });

  test("should set sidebar open state", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().setSidebarOpen(false);
    expect(store.getState().sidebarOpen).toBe(false);

    store.getState().setSidebarOpen(true);
    expect(store.getState().sidebarOpen).toBe(true);
  });

  test("should set theme", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().setTheme("light");
    expect(store.getState().theme).toBe("light");

    store.getState().setTheme("dark");
    expect(store.getState().theme).toBe("dark");

    store.getState().setTheme("system");
    expect(store.getState().theme).toBe("system");
  });

  test("should toggle edit mode", () => {
    const store = create<UISlice>()(createUISlice);

    expect(store.getState().editMode).toBe(false);

    store.getState().toggleEditMode();
    expect(store.getState().editMode).toBe(true);

    store.getState().toggleEditMode();
    expect(store.getState().editMode).toBe(false);
  });

  test("should set edit mode", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().setEditMode(true);
    expect(store.getState().editMode).toBe(true);

    store.getState().setEditMode(false);
    expect(store.getState().editMode).toBe(false);
  });

  test("should set active view", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().setActiveView("media");
    expect(store.getState().activeView).toBe("media");

    store.getState().setActiveView("settings");
    expect(store.getState().activeView).toBe("settings");

    store.getState().setActiveView("collections");
    expect(store.getState().activeView).toBe("collections");
  });

  test("should select collection", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().selectCollection("posts");
    expect(store.getState().selectedCollection).toBe("posts");
  });

  test("should clear selected document when selecting collection", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().selectDocument("doc-123");
    expect(store.getState().selectedDocument).toBe("doc-123");

    store.getState().selectCollection("posts");
    expect(store.getState().selectedCollection).toBe("posts");
    expect(store.getState().selectedDocument).toBeNull();
  });

  test("should select document", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().selectDocument("doc-123");
    expect(store.getState().selectedDocument).toBe("doc-123");
  });

  test("should clear collection selection", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().selectCollection("posts");
    expect(store.getState().selectedCollection).toBe("posts");

    store.getState().selectCollection(null);
    expect(store.getState().selectedCollection).toBeNull();
  });

  test("should clear document selection", () => {
    const store = create<UISlice>()(createUISlice);

    store.getState().selectDocument("doc-123");
    expect(store.getState().selectedDocument).toBe("doc-123");

    store.getState().selectDocument(null);
    expect(store.getState().selectedDocument).toBeNull();
  });
});

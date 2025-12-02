import { describe, test, expect } from "bun:test";
import { create } from "zustand";
import { createMediaSlice, type MediaSlice } from "./media";
import type { MediaItem } from "../types";

describe("MediaSlice", () => {
  test("should initialize with default state", () => {
    const store = create<MediaSlice>()(createMediaSlice);
    const state = store.getState();

    expect(state.items).toEqual([]);
    expect(state.selectedItems).toEqual([]);
    expect(state.currentDirectory).toBe("/");
    expect(state.isLoading).toBe(false);
  });

  test("should set media items", () => {
    const store = create<MediaSlice>()(createMediaSlice);
    const items: MediaItem[] = [
      {
        id: "1",
        filename: "image1.jpg",
        type: "image/jpeg",
        size: 1024,
        src: "/uploads/image1.jpg",
        directory: "/uploads",
        createdAt: new Date("2024-01-01"),
      },
      {
        id: "2",
        filename: "image2.jpg",
        type: "image/jpeg",
        size: 2048,
        src: "/uploads/image2.jpg",
        directory: "/uploads",
        createdAt: new Date("2024-01-02"),
      },
    ];

    store.getState().setMediaItems(items);
    expect(store.getState().items).toEqual(items);
  });

  test("should add media item", () => {
    const store = create<MediaSlice>()(createMediaSlice);
    const item: MediaItem = {
      id: "1",
      filename: "image1.jpg",
      type: "image/jpeg",
      size: 1024,
      src: "/uploads/image1.jpg",
      directory: "/uploads",
      createdAt: new Date("2024-01-01"),
    };

    store.getState().addMediaItem(item);
    expect(store.getState().items).toEqual([item]);
  });

  test("should add multiple media items", () => {
    const store = create<MediaSlice>()(createMediaSlice);
    const item1: MediaItem = {
      id: "1",
      filename: "image1.jpg",
      type: "image/jpeg",
      size: 1024,
      src: "/uploads/image1.jpg",
      directory: "/uploads",
      createdAt: new Date("2024-01-01"),
    };
    const item2: MediaItem = {
      id: "2",
      filename: "image2.jpg",
      type: "image/jpeg",
      size: 2048,
      src: "/uploads/image2.jpg",
      directory: "/uploads",
      createdAt: new Date("2024-01-02"),
    };

    store.getState().addMediaItem(item1);
    store.getState().addMediaItem(item2);

    expect(store.getState().items).toEqual([item1, item2]);
  });

  test("should remove media item", () => {
    const store = create<MediaSlice>()(createMediaSlice);
    const items: MediaItem[] = [
      {
        id: "1",
        filename: "image1.jpg",
        type: "image/jpeg",
        size: 1024,
        src: "/uploads/image1.jpg",
        directory: "/uploads",
        createdAt: new Date("2024-01-01"),
      },
      {
        id: "2",
        filename: "image2.jpg",
        type: "image/jpeg",
        size: 2048,
        src: "/uploads/image2.jpg",
        directory: "/uploads",
        createdAt: new Date("2024-01-02"),
      },
    ];

    store.getState().setMediaItems(items);
    store.getState().removeMediaItem("1");

    expect(store.getState().items).toEqual([items[1]]);
  });

  test("should remove media item and its selection", () => {
    const store = create<MediaSlice>()(createMediaSlice);
    const items: MediaItem[] = [
      {
        id: "1",
        filename: "image1.jpg",
        type: "image/jpeg",
        size: 1024,
        src: "/uploads/image1.jpg",
        directory: "/uploads",
        createdAt: new Date("2024-01-01"),
      },
      {
        id: "2",
        filename: "image2.jpg",
        type: "image/jpeg",
        size: 2048,
        src: "/uploads/image2.jpg",
        directory: "/uploads",
        createdAt: new Date("2024-01-02"),
      },
    ];

    store.getState().setMediaItems(items);
    store.getState().selectMediaItem("1");
    store.getState().selectMediaItem("2");

    expect(store.getState().selectedItems).toEqual(["1", "2"]);

    store.getState().removeMediaItem("1");

    expect(store.getState().selectedItems).toEqual(["2"]);
    expect(store.getState().items).toEqual([items[1]]);
  });

  test("should select media item", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().selectMediaItem("1");
    expect(store.getState().selectedItems).toEqual(["1"]);
  });

  test("should select multiple media items", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().selectMediaItem("1");
    store.getState().selectMediaItem("2");
    store.getState().selectMediaItem("3");

    expect(store.getState().selectedItems).toEqual(["1", "2", "3"]);
  });

  test("should not duplicate selected items", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().selectMediaItem("1");
    store.getState().selectMediaItem("1");

    expect(store.getState().selectedItems).toEqual(["1"]);
  });

  test("should deselect media item", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().selectMediaItem("1");
    store.getState().selectMediaItem("2");

    store.getState().deselectMediaItem("1");

    expect(store.getState().selectedItems).toEqual(["2"]);
  });

  test("should clear selection", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().selectMediaItem("1");
    store.getState().selectMediaItem("2");
    store.getState().selectMediaItem("3");

    expect(store.getState().selectedItems).toEqual(["1", "2", "3"]);

    store.getState().clearSelection();

    expect(store.getState().selectedItems).toEqual([]);
  });

  test("should set current directory", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().setCurrentDirectory("/images");
    expect(store.getState().currentDirectory).toBe("/images");

    store.getState().setCurrentDirectory("/images/2024");
    expect(store.getState().currentDirectory).toBe("/images/2024");
  });

  test("should set loading state", () => {
    const store = create<MediaSlice>()(createMediaSlice);

    store.getState().setLoading(true);
    expect(store.getState().isLoading).toBe(true);

    store.getState().setLoading(false);
    expect(store.getState().isLoading).toBe(false);
  });
});

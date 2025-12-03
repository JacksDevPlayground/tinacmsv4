import type { StateCreator } from "zustand";
import type { Field, ObjectField } from "@tinacms/core";

/**
 * Represents a segment in the form navigation path
 */
export interface NavigationSegment {
  /** The field name/key */
  name: string;
  /** Display label for breadcrumb */
  label: string;
  /** The field definition */
  field: Field;
  /** For array items, the index */
  index?: number;
  /** Preview text to show in breadcrumb (e.g., item title) */
  preview?: string;
}

/**
 * Panel state for side-sheet editing of object fields
 */
export interface PanelState {
  /** Whether the panel is open */
  isOpen: boolean;
  /** The root field being edited in the panel */
  rootField: ObjectField | null;
  /** The root field path (for form binding) */
  rootFieldPath: string;
  /** Current root value of the field */
  rootValue: Record<string, unknown>;
  /** Callback to update the root value */
  rootOnChange: ((value: Record<string, unknown>) => void) | null;
  /** Navigation path within the panel (for nested objects) */
  navigationPath: NavigationSegment[];
}

/**
 * Form navigation state for tracking nested field editing
 */
export interface NavigationSlice {
  /** Current navigation path (stack of segments) */
  navigationPath: NavigationSegment[];

  /** Stack of scroll positions (one per navigation depth) */
  scrollPositionStack: number[];

  /** Pending scroll position to restore after navigation back */
  pendingScrollRestore: number | undefined;

  /** Reference to the scroll container element (set by DocumentEditor) */
  scrollContainerRef: React.RefObject<HTMLElement> | null;

  /** Panel state for side-sheet editing */
  panelState: PanelState;

  /** Set the scroll container ref (called by DocumentEditor) */
  setScrollContainerRef: (ref: React.RefObject<HTMLElement> | null) => void;

  /** Navigate into a nested field (push to path) */
  navigateInto: (segment: NavigationSegment) => void;

  /** Navigate back to a specific index in the path */
  navigateToIndex: (index: number) => void;

  /** Navigate back one level (pop from path) */
  navigateBack: () => void;

  /** Navigate to root (clear path) */
  navigateToRoot: () => void;

  /** Get current navigation depth */
  getNavigationDepth: () => number;

  /** Get current segment (last in path) */
  getCurrentSegment: () => NavigationSegment | null;

  /** Get the full field path as a dot-notation string (e.g., "author.bio" or "items[0].title") */
  getFieldPath: () => string;

  /** Update the preview text for the current segment */
  updateCurrentPreview: (preview: string) => void;

  /** Get the scroll position to restore (returns undefined if at root or no saved position) */
  getScrollPositionToRestore: () => number | undefined;

  /** Clear the pending scroll restore (call after restoring scroll) */
  clearPendingScrollRestore: () => void;

  /** Open the side panel for editing an object field */
  openPanel: (
    field: ObjectField,
    fieldPath: string,
    value: Record<string, unknown>,
    onChange: (value: Record<string, unknown>) => void,
  ) => void;

  /** Close the side panel */
  closePanel: () => void;

  /** Update the panel root value (called when editing fields in the panel) */
  updatePanelValue: (value: Record<string, unknown>) => void;

  /** Navigate into a nested field within the panel */
  panelNavigateInto: (segment: NavigationSegment) => void;

  /** Navigate back one level within the panel */
  panelNavigateBack: () => void;

  /** Navigate to a specific index within the panel */
  panelNavigateToIndex: (index: number) => void;

  /** Get current field and value at the panel's navigation path */
  getPanelCurrentView: () => {
    field: ObjectField | null;
    value: Record<string, unknown>;
    path: NavigationSegment[];
  };
}

const initialPanelState: PanelState = {
  isOpen: false,
  rootField: null,
  rootFieldPath: "",
  rootValue: {},
  rootOnChange: null,
  navigationPath: [],
};

export const createNavigationSlice: StateCreator<
  NavigationSlice,
  [],
  [],
  NavigationSlice
> = (set, get) => ({
  navigationPath: [],
  scrollPositionStack: [],
  pendingScrollRestore: undefined,
  scrollContainerRef: null,
  panelState: initialPanelState,

  setScrollContainerRef: (ref: React.RefObject<HTMLElement> | null) =>
    set({ scrollContainerRef: ref }),

  navigateInto: (segment: NavigationSegment) => {
    // Capture current scroll position from the scroll container
    const scrollContainer = get().scrollContainerRef?.current;
    const currentScrollPosition = scrollContainer?.scrollTop ?? 0;

    set((state) => ({
      navigationPath: [...state.navigationPath, segment],
      // Save the current scroll position before navigating into nested content
      scrollPositionStack: [
        ...state.scrollPositionStack,
        currentScrollPosition,
      ],
      pendingScrollRestore: undefined, // Clear any pending restore
    }));
  },

  navigateToIndex: (index: number) =>
    set((state) => {
      // Get the scroll position for the target depth
      const scrollToRestore = state.scrollPositionStack[index];
      return {
        navigationPath: state.navigationPath.slice(0, index + 1),
        // Keep scroll positions up to (but not including) the target index
        scrollPositionStack: state.scrollPositionStack.slice(0, index),
        pendingScrollRestore: scrollToRestore,
      };
    }),

  navigateBack: () =>
    set((state) => {
      // Get the scroll position from the previous level
      const scrollToRestore =
        state.scrollPositionStack[state.scrollPositionStack.length - 1];
      return {
        navigationPath: state.navigationPath.slice(0, -1),
        // Pop the last scroll position
        scrollPositionStack: state.scrollPositionStack.slice(0, -1),
        pendingScrollRestore: scrollToRestore,
      };
    }),

  navigateToRoot: () =>
    set((state) => {
      // Get the root scroll position (first in stack)
      const scrollToRestore = state.scrollPositionStack[0];
      return {
        navigationPath: [],
        scrollPositionStack: [],
        pendingScrollRestore: scrollToRestore,
      };
    }),

  getNavigationDepth: () => get().navigationPath.length,

  getCurrentSegment: () => {
    const path = get().navigationPath;
    return path.length > 0 ? path[path.length - 1]! : null;
  },

  getFieldPath: () => {
    const path = get().navigationPath;
    return path
      .map((segment) => {
        if (segment.index !== undefined) {
          return `${segment.name}[${segment.index}]`;
        }
        return segment.name;
      })
      .join(".");
  },

  updateCurrentPreview: (preview: string) =>
    set((state) => {
      if (state.navigationPath.length === 0) return state;

      const newPath = [...state.navigationPath];
      const lastSegment = newPath[newPath.length - 1];
      if (lastSegment) {
        newPath[newPath.length - 1] = { ...lastSegment, preview };
      }
      return { navigationPath: newPath };
    }),

  getScrollPositionToRestore: () => get().pendingScrollRestore,

  clearPendingScrollRestore: () =>
    set({
      pendingScrollRestore: undefined,
    }),

  openPanel: (
    field: ObjectField,
    fieldPath: string,
    value: Record<string, unknown>,
    onChange: (value: Record<string, unknown>) => void,
  ) =>
    set({
      panelState: {
        isOpen: true,
        rootField: field,
        rootFieldPath: fieldPath,
        rootValue: value,
        rootOnChange: onChange,
        navigationPath: [],
      },
    }),

  closePanel: () =>
    set({
      panelState: initialPanelState,
    }),

  updatePanelValue: (value: Record<string, unknown>) =>
    set((state) => {
      // Call the onChange callback to update the form
      if (state.panelState.rootOnChange) {
        state.panelState.rootOnChange(value);
      }
      return {
        panelState: {
          ...state.panelState,
          rootValue: value,
        },
      };
    }),

  panelNavigateInto: (segment: NavigationSegment) =>
    set((state) => ({
      panelState: {
        ...state.panelState,
        navigationPath: [...state.panelState.navigationPath, segment],
      },
    })),

  panelNavigateBack: () =>
    set((state) => ({
      panelState: {
        ...state.panelState,
        navigationPath: state.panelState.navigationPath.slice(0, -1),
      },
    })),

  panelNavigateToIndex: (index: number) =>
    set((state) => ({
      panelState: {
        ...state.panelState,
        navigationPath: state.panelState.navigationPath.slice(0, index + 1),
      },
    })),

  getPanelCurrentView: () => {
    const state = get();
    const { rootField, rootValue, navigationPath } = state.panelState;

    if (!rootField) {
      return { field: null, value: {}, path: [] };
    }

    // If no navigation, return root
    if (navigationPath.length === 0) {
      return { field: rootField, value: rootValue, path: [] };
    }

    // Traverse the path to get current field and value
    let currentField: ObjectField = rootField;
    let currentValue: Record<string, unknown> = rootValue;

    for (const segment of navigationPath) {
      // Get the nested field definition
      const nestedField = currentField.fields?.find(
        (f) => f.name === segment.name,
      ) as ObjectField | undefined;

      if (!nestedField) {
        return {
          field: currentField,
          value: currentValue,
          path: navigationPath,
        };
      }

      // Get the nested value
      let nestedValue = currentValue[segment.name];

      // Handle array index
      if (segment.index !== undefined && Array.isArray(nestedValue)) {
        nestedValue = nestedValue[segment.index];
      }

      // Parse JSON string if needed
      if (typeof nestedValue === "string") {
        try {
          nestedValue = JSON.parse(nestedValue);
        } catch {
          nestedValue = {};
        }
      }

      currentField = nestedField;
      currentValue = (nestedValue as Record<string, unknown>) || {};
    }

    return { field: currentField, value: currentValue, path: navigationPath };
  },
});

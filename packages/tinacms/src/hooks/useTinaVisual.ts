import { useState, useEffect, useCallback } from "react";
import { useTinaStore } from "../store";

/**
 * Visual editing hook for connecting content pages to TinaCMS
 *
 * This hook enables:
 * - Fetching document data
 * - Real-time syncing with admin panel changes
 * - Visual editing indicators
 *
 * @example
 * ```tsx
 * const { data, isEditing } = useTinaVisual({
 *   collection: 'posts',
 *   document: 'getting-started.mdx',
 *   initialData: props.post
 * });
 *
 * return (
 *   <div data-tina-field="title">
 *     <h1>{data.title}</h1>
 *   </div>
 * );
 * ```
 */

export interface UseTinaVisualOptions<T = any> {
  /** The collection name (e.g. 'posts') */
  collection: string;
  /** The document relative path (e.g. 'getting-started.mdx') */
  document: string;
  /** Initial data from SSR/SSG */
  initialData: T;
  /** Optional query string for custom GraphQL query */
  query?: string;
  /** Optional variables for the query */
  variables?: Record<string, any>;
}

export interface UseTinaVisualResult<T = any> {
  /** The current document data (synced with admin if editing) */
  data: T;
  /** Whether the document is currently being edited in the admin */
  isEditing: boolean;
  /** Whether the admin panel is open */
  isAdminOpen: boolean;
  /** Function to refresh the data */
  refresh: () => void;
}

export function useTinaVisual<T = any>({
  collection,
  document,
  initialData,
}: UseTinaVisualOptions<T>): UseTinaVisualResult<T> {
  const [data, setData] = useState<T>(initialData);

  const editMode = useTinaStore((state) => state.editMode);
  const selectedCollection = useTinaStore((state) => state.selectedCollection);
  const selectedDocument = useTinaStore((state) => state.selectedDocument);

  // Check if this document is currently being edited
  const isEditing =
    editMode &&
    selectedCollection === collection &&
    selectedDocument === document;

  // Listen to form changes when this document is being edited
  useEffect(() => {
    if (!isEditing) return;

    // Subscribe to form changes from the admin panel
    // In a real implementation, this would listen to a form store
    // For now, we'll use a simple message passing approach
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === "tina:formChange") {
        const {
          collection: msgCollection,
          document: msgDocument,
          formData,
        } = event.data;

        if (msgCollection === collection && msgDocument === document) {
          // Merge form changes with existing data
          setData((prev) => ({
            ...prev,
            ...formData,
          }));
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [isEditing, collection, document]);

  const refresh = useCallback(() => {
    // In a real implementation, this would refetch from the API
    // For now, just reset to initial data
    setData(initialData);
  }, [initialData]);

  return {
    data,
    isEditing,
    isAdminOpen: editMode,
    refresh,
  };
}

/**
 * Hook to annotate fields for visual editing
 *
 * @example
 * ```tsx
 * const tinaField = useTinaField();
 *
 * return (
 *   <h1 {...tinaField('title')}>
 *     {data.title}
 *   </h1>
 * );
 * ```
 */
export function useTinaField() {
  const editMode = useTinaStore((state) => state.editMode);

  return useCallback(
    (fieldName: string) => {
      if (!editMode) return {};

      return {
        "data-tina-field": fieldName,
        "data-tina-editable": "true",
        style: {
          outline: editMode ? "2px dashed rgba(59, 130, 246, 0.5)" : undefined,
          outlineOffset: "2px",
        },
      };
    },
    [editMode],
  );
}

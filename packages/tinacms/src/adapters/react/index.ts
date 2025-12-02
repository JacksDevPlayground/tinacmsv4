/**
 * TinaCMS React Framework Adapter
 *
 * This adapter provides React-specific hooks and components for integrating
 * TinaCMS with React-based frameworks (Next.js, Remix, Gatsby, etc.)
 *
 * @example
 * ```tsx
 * import { useTina } from 'tinacms/react';
 *
 * export default function Page({ data, query, variables }) {
 *   const { data: tinaData } = useTina({
 *     data,
 *     query,
 *     variables,
 *   });
 *
 *   return <h1>{tinaData.post.title}</h1>;
 * }
 * ```
 */

import React, { useState, useEffect, useCallback } from "react";
import type { ReactNode, ReactElement } from "react";

// ============================================================================
// Types
// ============================================================================

export interface UseTinaOptions<T = any> {
  /** Initial data from SSR/SSG/getStaticProps */
  data: T;
  /** GraphQL query string */
  query: string;
  /** GraphQL variables */
  variables: Record<string, any>;
}

export interface UseTinaResult<T = any> {
  /** The current document data (synced with admin if editing) */
  data: T;
  /** Whether the document is currently being edited */
  isClient: boolean;
}

export interface TinaFieldProps {
  /** The field name to annotate */
  name: string;
  /** The parent path (for nested objects) */
  parentPath?: string;
}

// ============================================================================
// useTina Hook - Main visual editing hook
// ============================================================================

/**
 * Main hook for connecting content pages to TinaCMS visual editing.
 *
 * This hook:
 * - Returns initial data from SSR/SSG
 * - Syncs real-time changes from the admin panel when editing
 * - Works with any GraphQL query shape
 *
 * @example
 * ```tsx
 * import { useTina } from 'tinacms/react';
 *
 * export default function BlogPost({ data, query, variables }) {
 *   const { data: tinaData } = useTina({ data, query, variables });
 *
 *   return (
 *     <article>
 *       <h1>{tinaData.post.title}</h1>
 *       <p>{tinaData.post.description}</p>
 *     </article>
 *   );
 * }
 * ```
 */
export function useTina<T = any>({
  data: initialData,
  query,
  variables,
}: UseTinaOptions<T>): UseTinaResult<T> {
  const [data, setData] = useState<T>(initialData);
  const [isClient, setIsClient] = useState(false);

  // Detect if we're on the client
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Sync data when initialData changes (SSR updates)
  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  // Listen for form changes from the admin panel
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleMessage = (event: MessageEvent) => {
      // Validate the message is from Tina
      if (event.data?.type !== "tina:formChange") return;

      const { formData } = event.data;
      if (!formData) return;

      // Merge form changes with existing data
      // This assumes the formData matches the query shape
      setData((prev) => {
        if (!prev || typeof prev !== "object") return prev;

        // Deep merge the form data into the current data
        return deepMerge(prev as Record<string, any>, formData) as T;
      });
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [query, variables]);

  return {
    data,
    isClient,
  };
}

// ============================================================================
// tinaField - Field annotation utility
// ============================================================================

/**
 * Generate data attributes for visual editing field annotations.
 *
 * When the admin panel is open, these attributes allow clicking on elements
 * to highlight the corresponding field in the editor.
 *
 * @example
 * ```tsx
 * import { tinaField } from 'tinacms/react';
 *
 * function BlogPost({ post }) {
 *   return (
 *     <article>
 *       <h1 data-tina-field={tinaField(post, 'title')}>
 *         {post.title}
 *       </h1>
 *     </article>
 *   );
 * }
 * ```
 */
export function tinaField<T extends object>(
  object: T | null | undefined,
  property: keyof T & string,
  index?: number,
): string {
  if (!object) return "";

  // Build the field path
  let path = String(property);

  // Handle array indices
  if (typeof index === "number") {
    path = `${path}[${index}]`;
  }

  // Return the path as a string for data-tina-field attribute
  return path;
}

// ============================================================================
// useTinaField - Field annotation hook (alternative API)
// ============================================================================

/**
 * Hook for annotating fields with visual editing metadata.
 *
 * @example
 * ```tsx
 * import { useTinaField } from 'tinacms/react';
 *
 * function BlogPost({ post }) {
 *   const field = useTinaField();
 *
 *   return (
 *     <h1 {...field('title')}>
 *       {post.title}
 *     </h1>
 *   );
 * }
 * ```
 */
export function useTinaField(basePath?: string) {
  return useCallback(
    (fieldName: string, index?: number) => {
      let path = basePath ? `${basePath}.${fieldName}` : fieldName;

      if (typeof index === "number") {
        path = `${path}[${index}]`;
      }

      return {
        "data-tina-field": path,
      };
    },
    [basePath],
  );
}

// ============================================================================
// TinaEditButton - Component to toggle edit mode
// ============================================================================

export interface TinaEditButtonProps {
  /** Custom class name */
  className?: string;
  /** Custom button text */
  children?: ReactNode;
}

/**
 * A button component that opens the Tina admin for editing.
 *
 * @example
 * ```tsx
 * import { TinaEditButton } from 'tinacms/react';
 *
 * function Footer() {
 *   return (
 *     <footer>
 *       <TinaEditButton>Edit this page</TinaEditButton>
 *     </footer>
 *   );
 * }
 * ```
 */
export function TinaEditButton({
  className,
  children = "Edit",
}: TinaEditButtonProps): ReactElement | null {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) return null;

  const handleClick = () => {
    // Navigate to admin
    window.location.href = "/admin";
  };

  return React.createElement(
    "button",
    { onClick: handleClick, className },
    children,
  );
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Deep merge two objects
 */
function deepMerge(
  target: Record<string, any>,
  source: Record<string, any>,
): Record<string, any> {
  const output = { ...target };

  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      if (isObject(target[key]) && isObject(source[key])) {
        output[key] = deepMerge(target[key], source[key]);
      } else {
        output[key] = source[key];
      }
    }
  }

  return output;
}

function isObject(item: unknown): item is Record<string, any> {
  return Boolean(item && typeof item === "object" && !Array.isArray(item));
}

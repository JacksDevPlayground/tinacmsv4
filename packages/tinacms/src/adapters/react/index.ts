/**
 * TinaCMS React Framework Adapter
 *
 * This adapter provides React-specific hooks and components for integrating
 * TinaCMS with React-based frameworks (Next.js, Remix, Gatsby, etc.)
 *
 * @example
 * ```tsx
 * import { useTina } from 'tinacms/adapters/react';
 *
 * export default function Page({ data, query, variables }) {
 *   const { data: tinaData, isEditing } = useTina({
 *     data,
 *     query,
 *     variables,
 *   });
 *
 *   return <h1>{tinaData.post.title}</h1>;
 * }
 * ```
 */

import { useState, useEffect, useCallback, useRef } from "react";
import type { ReactNode, ReactElement } from "react";
import {
  defineFrameworkAdapter,
  TINA_PROTOCOL_VERSION,
  createMessageBase,
  isTinaMessage,
  type UseTinaProps,
  type UseTinaResult,
  type VisualEditingOptions,
  type VisualEditingResult,
  type FrameworkAdapter,
  type TinaConnectionState,
  type TinaConnectionInfo,
  type TinaSynMessage,
  type TinaSynAckMessage,
  type TinaAckMessage,
  type TinaRouteChangeMessage,
  type TinaDocumentInfoMessage,
  type TinaFormChangeMessage,
  type TinaFieldSelectMessage,
  type TinaStatusMessage,
  type TinaBranchSwitchMessage,
  type TinaBranchSwitchedMessage,
  type TinaStatusCode,
  type TinaMessage,
} from "@tinacms/core";
import { useTinaStore, type TinaStore } from "../../store";

// ============================================================================
// Connection State Management
// ============================================================================

/** Global connection state - shared across all useTina instances */
let globalConnectionState: TinaConnectionInfo = {
  state: "disconnected",
  sessionId: null,
  remoteOrigin: null,
  lastActivity: 0,
  retryCount: 0,
};

/** Connection state listeners */
const connectionListeners = new Set<(state: TinaConnectionInfo) => void>();

function updateConnectionState(
  updates: Partial<TinaConnectionInfo>,
): TinaConnectionInfo {
  globalConnectionState = { ...globalConnectionState, ...updates };
  connectionListeners.forEach((listener) => listener(globalConnectionState));
  return globalConnectionState;
}

function useConnectionState(): TinaConnectionInfo {
  const [state, setState] = useState(globalConnectionState);

  useEffect(() => {
    connectionListeners.add(setState);
    return () => {
      connectionListeners.delete(setState);
    };
  }, []);

  return state;
}

// ============================================================================
// Iframe Communication - TCP-like Handshake
// ============================================================================

/** Check if we're running inside an iframe */
function isInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const inIframe = window.self !== window.top;
    console.log("[TinaCMS] isInIframe check:", inIframe);
    return inIframe;
  } catch {
    console.log("[TinaCMS] isInIframe check: true (blocked by same-origin)");
    return true; // Blocked by same-origin policy = we're in iframe
  }
}

/** Connection retry configuration */
const CONNECTION_CONFIG = {
  maxRetries: 3,
  retryDelay: 1000, // ms
  synTimeout: 2000, // ms - time to wait for SYN-ACK
  heartbeatInterval: 30000, // ms
};

/**
 * Send a message to the parent window (admin panel)
 */
function sendToParent(message: TinaMessage): void {
  if (typeof window === "undefined" || !isInIframe()) return;

  try {
    window.parent.postMessage(message, "*");
  } catch (error) {
    console.warn("[TinaCMS] Failed to send message to parent:", error);
  }
}

/**
 * Initiate connection handshake (SYN)
 */
function initiateConnection(): void {
  console.log("[TinaCMS] initiateConnection called", {
    isInIframe: isInIframe(),
    currentState: globalConnectionState.state,
  });

  if (!isInIframe()) {
    console.log("[TinaCMS] Not in iframe, skipping connection");
    return;
  }
  if (globalConnectionState.state === "connected") {
    console.log("[TinaCMS] Already connected, skipping");
    return;
  }
  if (globalConnectionState.state === "connecting") {
    console.log("[TinaCMS] Already connecting, skipping");
    return;
  }

  updateConnectionState({
    state: "connecting",
    lastActivity: Date.now(),
  });

  const synMessage: TinaSynMessage = {
    ...createMessageBase("tina:syn"),
    payload: {
      origin: window.location.origin,
      pathname: window.location.pathname,
      framework: "react",
    },
  };

  console.log("[TinaCMS] Sending SYN message:", synMessage);
  sendToParent(synMessage);

  // Set timeout for SYN-ACK response
  setTimeout(() => {
    if (globalConnectionState.state === "connecting") {
      if (globalConnectionState.retryCount < CONNECTION_CONFIG.maxRetries) {
        updateConnectionState({
          retryCount: globalConnectionState.retryCount + 1,
          state: "disconnected",
        });
        // Retry after delay
        setTimeout(initiateConnection, CONNECTION_CONFIG.retryDelay);
      } else {
        updateConnectionState({ state: "error" });
        console.warn("[TinaCMS] Connection failed after max retries");
      }
    }
  }, CONNECTION_CONFIG.synTimeout);
}

/**
 * Handle incoming SYN-ACK from admin panel
 */
function handleSynAck(message: TinaSynAckMessage): void {
  if (globalConnectionState.state !== "connecting") return;

  updateConnectionState({
    state: "confirming",
    sessionId: message.payload.sessionId,
    remoteOrigin: message.payload.origin,
    lastActivity: Date.now(),
    // Store branch info from admin (v1.1.0)
    branch: message.payload.branch,
  });

  // Send ACK to complete handshake
  const ackMessage: TinaAckMessage = {
    ...createMessageBase("tina:ack"),
    payload: {
      sessionId: message.payload.sessionId,
      connected: true,
    },
  };

  sendToParent(ackMessage);

  // Mark as connected
  updateConnectionState({
    state: "connected",
    lastActivity: Date.now(),
    retryCount: 0,
  });

  console.log(
    "[TinaCMS] Connected to admin panel",
    message.payload.branch ? `(branch: ${message.payload.branch.current})` : "",
  );
}

/**
 * Send route change notification to admin
 */
function notifyRouteChange(
  pathname: string,
  searchParams: Record<string, string> = {},
): void {
  if (globalConnectionState.state !== "connected") return;

  const message: TinaRouteChangeMessage = {
    ...createMessageBase("tina:route-change"),
    payload: {
      pathname,
      searchParams,
    },
  };

  sendToParent(message);
}

/**
 * Send document info to admin (response to document request)
 */
function sendDocumentInfo(info: TinaDocumentInfoMessage["payload"]): void {
  if (globalConnectionState.state !== "connected") return;

  const message: TinaDocumentInfoMessage = {
    ...createMessageBase("tina:document-info"),
    payload: info,
  };

  sendToParent(message);
}

/**
 * Send field selection to admin
 */
function sendFieldSelect(
  fieldPath: string,
  rect?: { top: number; left: number; width: number; height: number },
): void {
  if (globalConnectionState.state !== "connected") return;

  const message: TinaFieldSelectMessage = {
    ...createMessageBase("tina:field-select"),
    payload: {
      fieldPath,
      rect,
    },
  };

  sendToParent(message);
}

/**
 * Send status update to admin (v1.1.0)
 * Reports loading/error states so admin can show appropriate UI
 */
function sendStatus(
  status: TinaStatusCode,
  options?: {
    isLoading?: boolean;
    isError?: boolean;
    error?: { message: string; code?: string; recoverable?: boolean };
    document?: { collection: string; relativePath: string };
  },
): void {
  if (globalConnectionState.state !== "connected") return;

  const message: TinaStatusMessage = {
    ...createMessageBase("tina:status"),
    payload: {
      status,
      isLoading: options?.isLoading ?? status === "loading",
      isError: options?.isError ?? status === "error",
      error: options?.error,
      document: options?.document,
    },
  };

  sendToParent(message);
}

/**
 * Send branch switched confirmation to admin (v1.1.0)
 */
function sendBranchSwitched(
  branch: string,
  success: boolean,
  error?: string,
): void {
  if (globalConnectionState.state !== "connected") return;

  const message: TinaBranchSwitchedMessage = {
    ...createMessageBase("tina:branch-switched"),
    payload: {
      branch,
      success,
      error,
    },
  };

  sendToParent(message);
}

// ============================================================================
// Message Handler Setup
// ============================================================================

let messageHandlerInitialized = false;

function initializeMessageHandler(): void {
  if (messageHandlerInitialized) return;
  if (typeof window === "undefined") return;
  if (!isInIframe()) return;

  messageHandlerInitialized = true;

  window.addEventListener("message", (event: MessageEvent) => {
    if (!isTinaMessage(event.data)) return;

    const message = event.data as TinaMessage;
    updateConnectionState({ lastActivity: Date.now() });

    switch (message.type) {
      case "tina:syn-ack":
        handleSynAck(message as TinaSynAckMessage);
        break;

      case "tina:form-change":
        // Handled by individual useTina instances via their own listeners
        break;

      case "tina:field-focus":
      case "tina:field-blur":
        // Handled by useVisualEditing
        break;

      case "tina:document-request":
        // This will be handled by the useTina hook that knows the current document
        break;

      default:
        // Unknown message type
        break;
    }
  });

  // Initiate connection
  initiateConnection();
}

// ============================================================================
// useTina Hook Implementation
// ============================================================================

/**
 * Internal useTina implementation for React.
 * Handles connection handshake and real-time form updates.
 */
function useTinaInternal<T extends object>({
  query,
  variables,
  data: initialData,
}: UseTinaProps<T>): UseTinaResult<T> {
  const [data, setData] = useState<T>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<
    { message: string; code?: string } | undefined
  >(undefined);
  const editMode = useTinaStore((state: TinaStore) => state.editMode);
  const connectionState = useConnectionState();

  // Track if we have received live edits from admin - if so, don't reset on HMR
  const hasLiveEditsRef = useRef(false);
  // Track the document identity to detect actual document changes
  const documentIdentityRef = useRef(JSON.stringify(variables));

  // Track current document info for responding to admin requests
  const documentInfoRef = useRef<{
    query: string;
    variables: Record<string, unknown>;
  }>({ query, variables });

  // Update ref when query/variables change
  useEffect(() => {
    documentInfoRef.current = { query, variables };
  }, [query, variables]);

  // Initialize message handler and connection (only in iframe)
  useEffect(() => {
    initializeMessageHandler();
  }, []);

  // Notify admin of route changes (on connection and on navigation)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (connectionState.state !== "connected") return;

    // Send current route on connection
    const sendCurrentRoute = () => {
      const searchParams: Record<string, string> = {};
      new URLSearchParams(window.location.search).forEach((value, key) => {
        searchParams[key] = value;
      });
      notifyRouteChange(window.location.pathname, searchParams);
    };

    // Send immediately on connection
    sendCurrentRoute();

    // Listen for navigation events (popstate for back/forward, and custom event for pushState)
    const handlePopState = () => {
      sendCurrentRoute();
    };

    // Monkey-patch pushState/replaceState to detect SPA navigation
    const originalPushState = history.pushState.bind(history);
    const originalReplaceState = history.replaceState.bind(history);

    history.pushState = function (...args) {
      originalPushState(...args);
      sendCurrentRoute();
    };

    history.replaceState = function (...args) {
      originalReplaceState(...args);
      sendCurrentRoute();
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      // Restore original methods
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
    };
  }, [connectionState.state]);

  // Sync data when initialData changes (SSR updates)
  // But DON'T reset if we have live edits and the document hasn't changed
  // This prevents HMR/Fast Refresh from wiping out live-edited data
  useEffect(() => {
    const currentIdentity = JSON.stringify(variables);
    const isDocumentChange = currentIdentity !== documentIdentityRef.current;

    if (isDocumentChange) {
      // Different document - reset everything
      setData(initialData);
      hasLiveEditsRef.current = false;
      documentIdentityRef.current = currentIdentity;
      setIsError(false);
      setError(undefined);
    } else if (!hasLiveEditsRef.current) {
      // Same document but no live edits yet - sync initial data
      // This handles the case where SSR data is updated
      setData(initialData);
      setIsError(false);
      setError(undefined);
    }
    // If same document and has live edits, keep the live-edited data
  }, [initialData, variables]);

  // Listen for form changes and branch switches from admin panel
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isInIframe()) return;

    const handleMessage = (event: MessageEvent) => {
      if (!isTinaMessage(event.data)) return;

      const message = event.data as TinaMessage;

      if (message.type === "tina:form-change") {
        const formChange = message as TinaFormChangeMessage;
        const newData = formChange.payload.data;
        const collection = formChange.payload.collection;

        console.log("[useTina] Received form-change message:", {
          collection: formChange.payload.collection,
          document: formChange.payload.document,
          data: newData,
        });

        // Mark that we have received live edits - prevents HMR from resetting
        hasLiveEditsRef.current = true;

        setData((prev) => {
          if (!prev || typeof prev !== "object") return prev;

          // The data structure is typically: { getCollection: { _sys: {...}, ...fields } }
          // We need to find the right key to merge into
          const prevRecord = prev as Record<string, unknown>;

          // Try to find the getter key (e.g., "getPosts", "getPages")
          // Convention: get + PascalCase(collection)
          const pascalCollection = collection
            .split(/[-_\s]/)
            .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
            .join("");
          const getterKey = `get${pascalCollection}`;

          // Also check for query key patterns like "post", "posts", or the collection name directly
          const possibleKeys = [
            getterKey,
            collection,
            `${collection}Connection`,
          ];

          let targetKey: string | null = null;
          for (const key of possibleKeys) {
            if (key in prevRecord && typeof prevRecord[key] === "object") {
              targetKey = key;
              break;
            }
          }

          if (targetKey && prevRecord[targetKey]) {
            // Merge the new data into the nested object
            const merged = {
              ...prevRecord,
              [targetKey]: deepMerge(
                prevRecord[targetKey] as Record<string, unknown>,
                newData as Record<string, unknown>,
              ),
            } as T;
            console.log("[useTina] Merged data:", {
              prev,
              targetKey,
              newData,
              merged,
            });
            return merged;
          }

          // Fallback: try direct merge (for simpler data structures)
          const merged = deepMerge(
            prevRecord,
            newData as Record<string, unknown>,
          ) as T;
          console.log("[useTina] Merged data (fallback):", {
            prev,
            newData,
            merged,
          });
          return merged;
        });
      }

      // Handle branch switch from admin (v1.1.0)
      if (message.type === "tina:branch-switch") {
        const branchSwitch = message as TinaBranchSwitchMessage;

        if (branchSwitch.payload.reload) {
          // Full page reload for branch switch
          window.location.reload();
        } else {
          // Signal that we need to refetch - the app should handle this
          // For now, we just update connection state and notify
          setIsLoading(true);
          sendStatus("loading", {
            isLoading: true,
            document: extractDocumentInfo(documentInfoRef.current.variables),
          });

          // The actual refetch would need to be handled by the app
          // This is a hook into the process - the site needs to implement
          // branch-aware data fetching
          console.log(
            "[TinaCMS] Branch switch requested:",
            branchSwitch.payload.branch,
          );

          // Send confirmation (in real implementation, this would happen after refetch)
          sendBranchSwitched(branchSwitch.payload.branch, true);
          setIsLoading(false);
        }
      }

      // Respond to document info requests
      if (message.type === "tina:document-request") {
        // Extract document info from variables
        // This assumes variables contain collection/document info
        const vars = documentInfoRef.current.variables;
        const relativePath = vars.relativePath as string | undefined;

        if (relativePath) {
          // Parse relativePath to get folder and document
          const pathParts = relativePath.split("/");
          const document = pathParts.pop()?.replace(/\.[^/.]+$/, "") || "";
          const folder = pathParts.join("/") || undefined;

          sendDocumentInfo({
            found: true,
            collection: Object.keys(vars).find(
              (k) => k !== "relativePath",
            ) as string,
            document,
            folder,
            query: documentInfoRef.current.query,
            variables: vars,
          });
        } else {
          sendDocumentInfo({ found: false });
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Determine if we're in editing mode
  // Either from Zustand store (for same-window editing) or from iframe connection
  const isEditing = editMode || connectionState.state === "connected";

  // Automatic click-to-edit: Listen for clicks on data-tina-field elements
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isEditing) return;
    if (!isInIframe()) return;

    const handleClick = (event: MouseEvent) => {
      // Find the closest element with data-tina-field
      const target = event.target as HTMLElement;
      const fieldElement = target.closest("[data-tina-field]") as HTMLElement;

      if (!fieldElement) return;

      const fieldPath = fieldElement.getAttribute("data-tina-field");
      if (!fieldPath) return;

      // Prevent default behavior (e.g., link clicks) when clicking editable fields
      event.preventDefault();
      event.stopPropagation();

      console.log("[useTina] Field clicked:", fieldPath);

      // Get element position for potential highlight positioning
      const rect = fieldElement.getBoundingClientRect();

      // Send to admin panel
      sendFieldSelect(fieldPath, {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    };

    // Use capture phase to handle clicks before other handlers
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [isEditing]);

  return {
    data,
    isLoading,
    isError,
    error,
    isEditing,
  };
}

/**
 * Extract document info from variables for status reporting
 */
function extractDocumentInfo(
  variables: Record<string, unknown>,
): { collection: string; relativePath: string } | undefined {
  const relativePath = variables.relativePath as string | undefined;
  if (!relativePath) return undefined;

  // Try to find collection name from variables
  const collection =
    Object.keys(variables).find((k) => k !== "relativePath") || "unknown";

  return { collection, relativePath };
}

// ============================================================================
// useVisualEditing Hook Implementation
// ============================================================================

/**
 * Internal useVisualEditing implementation for React.
 */
function useVisualEditingInternal(
  options?: VisualEditingOptions,
): VisualEditingResult {
  const editMode = useTinaStore((state: TinaStore) => state.editMode);
  const connectionState = useConnectionState();

  // Track selected field
  const [selectedField, setSelectedField] = useState<string | null>(null);

  const enabled = options?.enabled ?? true;
  const isConnected = connectionState.state === "connected";
  const isEditing = (editMode || isConnected) && enabled;

  // Listen for field focus/blur from admin
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isInIframe()) return;

    const handleMessage = (event: MessageEvent) => {
      if (!isTinaMessage(event.data)) return;

      const message = event.data as TinaMessage;

      if (message.type === "tina:field-focus") {
        setSelectedField(message.payload.fieldPath);
      } else if (message.type === "tina:field-blur") {
        if (selectedField === message.payload.fieldPath) {
          setSelectedField(null);
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [selectedField]);

  // Automatic click-to-edit: Listen for clicks on data-tina-field elements
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isEditing) return;

    const handleClick = (event: MouseEvent) => {
      // Find the closest element with data-tina-field
      const target = event.target as HTMLElement;
      const fieldElement = target.closest("[data-tina-field]") as HTMLElement;

      if (!fieldElement) return;

      const fieldPath = fieldElement.getAttribute("data-tina-field");
      if (!fieldPath) return;

      // Prevent default behavior (e.g., link clicks) when clicking editable fields
      event.preventDefault();
      event.stopPropagation();

      console.log("[TinaCMS] Field clicked:", fieldPath);

      // Update local state
      setSelectedField(fieldPath);

      // Get element position for potential highlight positioning
      const rect = fieldElement.getBoundingClientRect();

      // Send to admin panel
      sendFieldSelect(fieldPath, {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });

      // Call custom callback if provided
      options?.onFieldClick?.(fieldPath);
    };

    // Use capture phase to handle clicks before other handlers
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [isEditing, options]);

  const handleFieldClick = useCallback(
    (fieldName: string) => {
      if (!isEditing) return;

      setSelectedField(fieldName);

      // Send to admin panel
      sendFieldSelect(fieldName);

      // Call custom callback if provided
      options?.onFieldClick?.(fieldName);
    },
    [isEditing, options],
  );

  return {
    isEditing,
    selectedField,
    onClick: handleFieldClick,
  };
}

// ============================================================================
// useConnection Hook - For checking connection status
// ============================================================================

/**
 * Hook to get the current connection state with the admin panel.
 * Useful for showing connection status UI.
 *
 * @example
 * ```tsx
 * function ConnectionStatus() {
 *   const { state, sessionId } = useConnection();
 *
 *   if (state === 'connected') {
 *     return <span>Connected to TinaCMS</span>;
 *   }
 *   if (state === 'connecting') {
 *     return <span>Connecting...</span>;
 *   }
 *   return null;
 * }
 * ```
 */
export function useConnection(): TinaConnectionInfo {
  return useConnectionState();
}

// ============================================================================
// React Framework Adapter
// ============================================================================

/**
 * The React/Next.js framework adapter for TinaCMS.
 *
 * This adapter is the default and ships with the `tinacms` package.
 * It provides React-specific implementations for:
 * - `useTina` - Reactive data binding hook with iframe handshake
 * - `useVisualEditing` - Click-to-edit functionality
 *
 * @example Using in a Next.js page
 * ```tsx
 * import { useTina } from 'tinacms/adapters/react';
 *
 * export default function BlogPost({ data, query, variables }) {
 *   const { data: post, isEditing } = useTina({ data, query, variables });
 *
 *   return (
 *     <article>
 *       <h1>{post.title}</h1>
 *       {isEditing && <span>Editing mode active</span>}
 *     </article>
 *   );
 * }
 * ```
 */
export const reactAdapter: FrameworkAdapter = defineFrameworkAdapter({
  name: "react",

  useTina: useTinaInternal,

  useVisualEditing: useVisualEditingInternal,

  // Router integration can be added when needed
  router: undefined,

  // Data fetching helpers can be framework-specific
  dataFetching: undefined,
});

// ============================================================================
// Exported Hooks (for direct import)
// ============================================================================

/**
 * Main hook for connecting content pages to TinaCMS visual editing.
 *
 * This hook:
 * - Returns initial data from SSR/SSG
 * - Initiates TCP-like handshake with admin panel (when in iframe)
 * - Syncs real-time changes from the admin panel when editing
 * - Works with any GraphQL query shape
 *
 * @example
 * ```tsx
 * import { useTina } from 'tinacms/adapters/react';
 *
 * export default function BlogPost({ data, query, variables }) {
 *   const { data: tinaData, isEditing } = useTina({ data, query, variables });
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
export function useTina<T extends object>(
  props: UseTinaProps<T>,
): UseTinaResult<T> {
  return useTinaInternal(props);
}

/**
 * Hook for enabling visual editing (click-to-edit) functionality.
 *
 * @example
 * ```tsx
 * import { useVisualEditing } from 'tinacms/adapters/react';
 *
 * function BlogPost({ post }) {
 *   const { isEditing, selectedField, onClick } = useVisualEditing();
 *
 *   return (
 *     <h1
 *       onClick={() => onClick('title')}
 *       className={selectedField === 'title' ? 'selected' : ''}
 *     >
 *       {post.title}
 *     </h1>
 *   );
 * }
 * ```
 */
export function useVisualEditing(
  options?: VisualEditingOptions,
): VisualEditingResult {
  return useVisualEditingInternal(options);
}

// ============================================================================
// tinaField - Field annotation utility
// ============================================================================

export interface TinaFieldProps {
  /** The field name to annotate */
  name: string;
  /** The parent path (for nested objects) */
  parentPath?: string;
}

/**
 * Generate data attributes for visual editing field annotations.
 *
 * When the admin panel is open, these attributes allow clicking on elements
 * to highlight the corresponding field in the editor.
 *
 * @example
 * ```tsx
 * import { tinaField } from 'tinacms/adapters/react';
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
 * import { useTinaField } from 'tinacms/adapters/react';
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
 * import { TinaEditButton } from 'tinacms/adapters/react';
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

  // Using createElement to avoid JSX compilation issues
  return {
    type: "button",
    props: { onClick: handleClick, className, children },
    key: null,
  } as unknown as ReactElement;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Deep merge two objects
 */
function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const output = { ...target };

  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      if (isObject(target[key]) && isObject(source[key])) {
        output[key] = deepMerge(
          target[key] as Record<string, unknown>,
          source[key] as Record<string, unknown>,
        );
      } else {
        output[key] = source[key];
      }
    }
  }

  return output;
}

function isObject(item: unknown): item is Record<string, unknown> {
  return Boolean(item && typeof item === "object" && !Array.isArray(item));
}

// ============================================================================
// Re-export types
// ============================================================================

export type {
  UseTinaProps,
  UseTinaResult,
  VisualEditingOptions,
  VisualEditingResult,
  TinaConnectionState,
  TinaConnectionInfo,
} from "@tinacms/core";

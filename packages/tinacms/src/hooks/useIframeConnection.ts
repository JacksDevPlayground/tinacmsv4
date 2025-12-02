/**
 * useIframeConnection - Admin Panel Side of Visual Editing
 *
 * This hook manages the connection between the TinaCMS admin panel
 * and the site preview iframe. It handles the TCP-like handshake
 * and provides methods for communicating with the preview.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  TINA_PROTOCOL_VERSION,
  createMessageBase,
  isTinaMessage,
  generateMessageId,
  type TinaConnectionState,
  type TinaConnectionInfo,
  type TinaMessage,
  type TinaSynMessage,
  type TinaSynAckMessage,
  type TinaAckMessage,
  type TinaRouteChangeMessage,
  type TinaDocumentInfoMessage,
  type TinaDocumentRequestMessage,
  type TinaFormChangeMessage,
  type TinaFieldFocusMessage,
  type TinaFieldBlurMessage,
  type TinaFieldSelectMessage,
  type TinaStatusMessage,
  type TinaBranchSwitchMessage,
  type TinaBranchSwitchedMessage,
  type TinaStatusCode,
  type RouterContext,
  type RouterResult,
  type CollectionRouter,
} from "@tinacms/core";

// ============================================================================
// Types
// ============================================================================

export interface IframeConnectionOptions {
  /** Collections with their router configurations */
  collections: Array<{
    name: string;
    router?: CollectionRouter;
  }>;
  /** Branch configuration (v1.1.0) */
  branch?: {
    /** Currently active branch */
    current: string;
    /** Available branches */
    available?: string[];
    /** Whether branching is enabled */
    enabled: boolean;
  };
  /** Callback when document is identified from route */
  onDocumentIdentified?: (info: {
    collection: string;
    document: string;
    folder?: string;
  }) => void;
  /** Callback when route changes in the iframe */
  onRouteChange?: (
    pathname: string,
    searchParams: Record<string, string>,
  ) => void;
  /** Callback when connection state changes */
  onConnectionChange?: (state: TinaConnectionState) => void;
  /** Callback when a field is selected/clicked in the preview (v1.2.0) */
  onFieldSelect?: (
    fieldPath: string,
    rect?: { top: number; left: number; width: number; height: number },
  ) => void;
  /** Callback when site reports status (v1.1.0) */
  onStatusChange?: (status: {
    status: TinaStatusCode;
    isLoading: boolean;
    isError: boolean;
    error?: { message: string; code?: string; recoverable?: boolean };
    document?: { collection: string; relativePath: string };
  }) => void;
  /** Callback when branch switch completes (v1.1.0) */
  onBranchSwitched?: (branch: string, success: boolean, error?: string) => void;
}

export interface IframeConnectionResult {
  /** Reference to attach to the iframe element */
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  /** Current connection state */
  connectionState: TinaConnectionState;
  /** Full connection info */
  connectionInfo: TinaConnectionInfo;
  /** Current pathname in the iframe */
  currentPath: string | null;
  /** Current document info (if route matched a collection router) */
  currentDocument: {
    collection: string;
    document: string;
    folder?: string;
  } | null;
  /** Site status (v1.1.0) - loading/error states from the iframe */
  siteStatus: {
    status: TinaStatusCode;
    isLoading: boolean;
    isError: boolean;
    error?: { message: string; code?: string; recoverable?: boolean };
  };
  /** Send form changes to the iframe */
  sendFormChange: (
    collection: string,
    document: string,
    data: Record<string, unknown>,
    fieldPath?: string,
  ) => void;
  /** Focus a field in the preview */
  focusField: (fieldPath: string) => void;
  /** Blur a field in the preview */
  blurField: (fieldPath: string) => void;
  /** Navigate the iframe to a new URL */
  navigate: (url: string) => void;
  /** Request document info from the iframe */
  requestDocumentInfo: () => void;
  /** Switch the preview to a different branch (v1.1.0) */
  switchBranch: (branch: string, reload?: boolean) => void;
}

// ============================================================================
// Connection State
// ============================================================================

const initialConnectionInfo: TinaConnectionInfo = {
  state: "disconnected",
  sessionId: null,
  remoteOrigin: null,
  lastActivity: 0,
  retryCount: 0,
};

// ============================================================================
// Hook Implementation
// ============================================================================

/**
 * Hook for managing iframe connection from the admin panel.
 *
 * @example
 * ```tsx
 * function VisualEditor({ collections }) {
 *   const {
 *     iframeRef,
 *     connectionState,
 *     currentDocument,
 *     sendFormChange,
 *   } = useIframeConnection({
 *     collections,
 *     onDocumentIdentified: (doc) => {
 *       console.log('Editing:', doc.collection, doc.document);
 *     },
 *   });
 *
 *   return (
 *     <iframe
 *       ref={iframeRef}
 *       src="http://localhost:3000"
 *       className="w-full h-full"
 *     />
 *   );
 * }
 * ```
 */
export function useIframeConnection(
  options: IframeConnectionOptions,
): IframeConnectionResult {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [connectionInfo, setConnectionInfo] = useState<TinaConnectionInfo>(
    initialConnectionInfo,
  );
  const [currentPath, setCurrentPath] = useState<string | null>(null);
  const [currentDocument, setCurrentDocument] = useState<{
    collection: string;
    document: string;
    folder?: string;
  } | null>(null);
  // Site status (v1.1.0)
  const [siteStatus, setSiteStatus] = useState<{
    status: TinaStatusCode;
    isLoading: boolean;
    isError: boolean;
    error?: { message: string; code?: string; recoverable?: boolean };
  }>({
    status: "idle",
    isLoading: false,
    isError: false,
  });

  // Store options in ref to avoid stale closures
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Store current session ID in a ref for immediate access in message handlers
  const sessionIdRef = useRef<string | null>(null);

  // Update connection state helper
  const updateConnection = useCallback(
    (updates: Partial<TinaConnectionInfo>) => {
      setConnectionInfo((prev) => {
        const next = { ...prev, ...updates };

        // Update session ID ref
        if (updates.sessionId !== undefined) {
          sessionIdRef.current = updates.sessionId;
        }

        if (updates.state && updates.state !== prev.state) {
          optionsRef.current.onConnectionChange?.(updates.state);
        }
        return next;
      });
    },
    [],
  );

  // Send message to iframe
  const sendToIframe = useCallback((message: TinaMessage) => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) return;

    try {
      iframe.contentWindow.postMessage(message, "*");
    } catch (error) {
      console.warn("[TinaCMS Admin] Failed to send message to iframe:", error);
    }
  }, []);

  // Try to match a route against collection routers (URL → Document)
  const matchRoute = useCallback(
    (
      pathname: string,
      searchParams: Record<string, string>,
    ): { collection: string; document: string; folder?: string } | null => {
      for (const collection of optionsRef.current.collections) {
        if (!collection.router) continue;

        const context: RouterContext = {
          pathname,
          searchParams,
          collection: collection.name,
        };

        const result = collection.router(context);

        // Handle string result (path) vs object result
        if (result && typeof result === "object" && result.document) {
          return {
            collection: collection.name,
            document: result.document,
            folder: result.folder,
          };
        }
      }
      return null;
    },
    [],
  );

  // Handle incoming messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      console.log(
        "[TinaCMS Admin] Received postMessage:",
        event.data?.type || event.data,
      );

      if (!isTinaMessage(event.data)) {
        console.log("[TinaCMS Admin] Not a Tina message, ignoring");
        return;
      }

      const message = event.data as TinaMessage;
      console.log("[TinaCMS Admin] Processing Tina message:", message.type);
      updateConnection({ lastActivity: Date.now() });

      switch (message.type) {
        case "tina:syn": {
          // Site is initiating connection
          console.log("[TinaCMS Admin] Handling SYN message");
          const syn = message as TinaSynMessage;
          const sessionId = generateMessageId();

          // Get collections that have routers
          const routerCollections = optionsRef.current.collections
            .filter((c) => c.router)
            .map((c) => c.name);

          // Send SYN-ACK with branch info (v1.1.0)
          const synAck: TinaSynAckMessage = {
            ...createMessageBase("tina:syn-ack"),
            payload: {
              origin: window.location.origin,
              sessionId,
              routerCollections,
              branch: optionsRef.current.branch,
            },
          };

          console.log("[TinaCMS Admin] Sending SYN-ACK:", synAck);
          sendToIframe(synAck);

          updateConnection({
            state: "confirming",
            sessionId,
            remoteOrigin: syn.payload.origin,
            branch: optionsRef.current.branch,
          });

          // Also update current path from SYN
          setCurrentPath(syn.payload.pathname);
          break;
        }

        case "tina:ack": {
          // Connection confirmed
          const ack = message as TinaAckMessage;
          console.log("[TinaCMS Admin] ACK received, comparing sessions:", {
            ackSessionId: ack.payload.sessionId,
            currentSessionId: sessionIdRef.current,
          });
          if (ack.payload.sessionId === sessionIdRef.current) {
            updateConnection({
              state: "connected",
              retryCount: 0,
            });
            console.log("[TinaCMS Admin] Connected to site preview");
          } else {
            console.warn("[TinaCMS Admin] Session ID mismatch, ignoring ACK");
          }
          break;
        }

        case "tina:route-change": {
          // Route changed in iframe
          const routeChange = message as TinaRouteChangeMessage;
          setCurrentPath(routeChange.payload.pathname);
          optionsRef.current.onRouteChange?.(
            routeChange.payload.pathname,
            routeChange.payload.searchParams,
          );

          // Try to match route to a collection
          const match = matchRoute(
            routeChange.payload.pathname,
            routeChange.payload.searchParams,
          );

          if (match) {
            setCurrentDocument(match);
            optionsRef.current.onDocumentIdentified?.(match);
          } else {
            setCurrentDocument(null);
          }
          break;
        }

        case "tina:document-info": {
          // Response to document request
          const docInfo = message as TinaDocumentInfoMessage;
          if (docInfo.payload.found && docInfo.payload.collection) {
            const info = {
              collection: docInfo.payload.collection,
              document: docInfo.payload.document!,
              folder: docInfo.payload.folder,
            };
            setCurrentDocument(info);
            optionsRef.current.onDocumentIdentified?.(info);
          } else {
            setCurrentDocument(null);
          }
          break;
        }

        case "tina:field-select": {
          // User clicked a field in the preview - focus the field in the form
          const fieldSelectMsg = message as TinaFieldSelectMessage;
          const { fieldPath, rect } = fieldSelectMsg.payload;
          console.log("[TinaCMS Admin] Field selected:", fieldPath);
          optionsRef.current.onFieldSelect?.(fieldPath, rect);
          break;
        }

        case "tina:status": {
          // Site is reporting its status (v1.1.0)
          const statusMsg = message as TinaStatusMessage;
          const newStatus = {
            status: statusMsg.payload.status,
            isLoading: statusMsg.payload.isLoading,
            isError: statusMsg.payload.isError,
            error: statusMsg.payload.error,
          };
          setSiteStatus(newStatus);
          optionsRef.current.onStatusChange?.(statusMsg.payload);
          break;
        }

        case "tina:branch-switched": {
          // Site confirms branch switch (v1.1.0)
          const branchMsg = message as TinaBranchSwitchedMessage;
          optionsRef.current.onBranchSwitched?.(
            branchMsg.payload.branch,
            branchMsg.payload.success,
            branchMsg.payload.error,
          );
          break;
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [connectionInfo.sessionId, sendToIframe, updateConnection, matchRoute]);

  // Handle iframe load
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      // Reset connection state when iframe loads/reloads
      updateConnection({
        state: "disconnected",
        sessionId: null,
        remoteOrigin: null,
        retryCount: 0,
      });
      setCurrentPath(null);
      setCurrentDocument(null);
    };

    iframe.addEventListener("load", handleLoad);
    return () => iframe.removeEventListener("load", handleLoad);
  }, [updateConnection]);

  // Send form changes to iframe
  const sendFormChange = useCallback(
    (
      collection: string,
      document: string,
      data: Record<string, unknown>,
      fieldPath?: string,
    ) => {
      if (connectionInfo.state !== "connected") return;

      const message: TinaFormChangeMessage = {
        ...createMessageBase("tina:form-change"),
        payload: {
          collection,
          document,
          data,
          fieldPath,
        },
      };

      sendToIframe(message);
    },
    [connectionInfo.state, sendToIframe],
  );

  // Focus a field in the preview
  const focusField = useCallback(
    (fieldPath: string) => {
      if (connectionInfo.state !== "connected") return;

      const message: TinaFieldFocusMessage = {
        ...createMessageBase("tina:field-focus"),
        payload: { fieldPath },
      };

      sendToIframe(message);
    },
    [connectionInfo.state, sendToIframe],
  );

  // Blur a field in the preview
  const blurField = useCallback(
    (fieldPath: string) => {
      if (connectionInfo.state !== "connected") return;

      const message: TinaFieldBlurMessage = {
        ...createMessageBase("tina:field-blur"),
        payload: { fieldPath },
      };

      sendToIframe(message);
    },
    [connectionInfo.state, sendToIframe],
  );

  // Navigate iframe to a new URL
  const navigate = useCallback((url: string) => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    try {
      iframe.src = url;
    } catch (error) {
      console.warn("[TinaCMS Admin] Failed to navigate iframe:", error);
    }
  }, []);

  // Request document info from iframe
  const requestDocumentInfo = useCallback(() => {
    if (connectionInfo.state !== "connected") return;

    const message: TinaDocumentRequestMessage = {
      ...createMessageBase("tina:document-request"),
      payload: {
        pathname: currentPath || "/",
      },
    };

    sendToIframe(message);
  }, [connectionInfo.state, currentPath, sendToIframe]);

  // Switch branch in the preview (v1.1.0)
  const switchBranch = useCallback(
    (branch: string, reload?: boolean) => {
      if (connectionInfo.state !== "connected") return;

      const message: TinaBranchSwitchMessage = {
        ...createMessageBase("tina:branch-switch"),
        payload: {
          branch,
          previousBranch: optionsRef.current.branch?.current,
          reload,
        },
      };

      sendToIframe(message);
    },
    [connectionInfo.state, sendToIframe],
  );

  return {
    iframeRef,
    connectionState: connectionInfo.state,
    connectionInfo,
    currentPath,
    currentDocument,
    siteStatus,
    sendFormChange,
    focusField,
    blurField,
    navigate,
    requestDocumentInfo,
    switchBranch,
  };
}

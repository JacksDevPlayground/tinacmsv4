/**
 * VisualEditorPreview - Iframe Preview for Visual Editing
 *
 * This component renders the site in an iframe and manages
 * the connection for visual editing. When a collection has
 * a router configured, it will automatically load the
 * corresponding document when the user navigates in the preview.
 */

import { useState, useEffect, useRef } from "react";
import { useIframeConnection, type IframeConnectionOptions } from "tinacms";
import type { TinaConnectionState, CollectionRouter } from "@tinacms/core";
import {
  Loader2,
  AlertCircle,
  ExternalLink,
  Wifi,
  WifiOff,
} from "lucide-react";

// ============================================================================
// Types
// ============================================================================

/**
 * Minimal collection info needed for visual editing
 * (doesn't require full Collection type with fields)
 */
export interface VisualEditorCollection {
  name: string;
  label?: string;
  path?: string;
  format?: string;
  ui?: {
    router?: CollectionRouter;
  };
}

export interface VisualEditorPreviewProps {
  /** URL of the site to preview */
  previewUrl: string;
  /** Collections with router configurations */
  collections: VisualEditorCollection[];
  /** Callback when a document is identified from the route */
  onDocumentSelect?: (info: {
    collection: string;
    document: string;
    folder?: string;
  }) => void;
  /** Callback when a field is clicked in the preview */
  onFieldSelect?: (fieldPath: string) => void;
  /** Callback when form data should be synced to preview */
  formData?: Record<string, unknown>;
  /** Version number that increments on save to force sync */
  formDataVersion?: number;
  /** Current collection being edited */
  currentCollection?: string;
  /** Current document being edited */
  currentDocument?: string;
}

// ============================================================================
// Connection Status Indicator
// ============================================================================

function ConnectionStatus({
  state,
  currentPath,
}: {
  state: TinaConnectionState;
  currentPath: string | null;
}) {
  const statusConfig: Record<
    TinaConnectionState,
    { icon: React.ReactNode; label: string; color: string }
  > = {
    disconnected: {
      icon: <WifiOff className="w-3 h-3" />,
      label: "Disconnected",
      color: "text-gray-400",
    },
    connecting: {
      icon: <Loader2 className="w-3 h-3 animate-spin" />,
      label: "Connecting...",
      color: "text-amber-500",
    },
    confirming: {
      icon: <Loader2 className="w-3 h-3 animate-spin" />,
      label: "Confirming...",
      color: "text-amber-500",
    },
    connected: {
      icon: <Wifi className="w-3 h-3" />,
      label: "Connected",
      color: "text-green-500",
    },
    error: {
      icon: <AlertCircle className="w-3 h-3" />,
      label: "Error",
      color: "text-red-500",
    },
  };

  const config = statusConfig[state];

  return (
    <div className="flex items-center gap-2 text-xs">
      <div className={`flex items-center gap-1 ${config.color}`}>
        {config.icon}
        <span>{config.label}</span>
      </div>
      {state === "connected" && currentPath && (
        <span className="text-gray-400 truncate max-w-48" title={currentPath}>
          {currentPath}
        </span>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function VisualEditorPreview({
  previewUrl,
  collections,
  onDocumentSelect,
  onFieldSelect,
  formData,
  formDataVersion,
  currentCollection,
  currentDocument,
}: VisualEditorPreviewProps) {
  const [url, setUrl] = useState(previewUrl);

  // Track the last navigated document to avoid duplicate navigations
  const lastNavigatedRef = useRef<{
    collection: string;
    document: string;
  } | null>(null);

  // Build collection options for the hook
  const collectionOptions: IframeConnectionOptions["collections"] =
    collections.map((col) => ({
      name: col.name,
      router: col.ui?.router,
    }));

  // Use the iframe connection hook
  const {
    iframeRef,
    connectionState,
    connectionInfo,
    currentPath,
    currentDocument: detectedDocument,
    sendFormChange,
    focusField,
    blurField,
    navigate,
    requestDocumentInfo,
  } = useIframeConnection({
    collections: collectionOptions,
    onDocumentIdentified: (info) => {
      console.log("[VisualEditor] Document identified:", info);
      // Update lastNavigatedRef when document is identified from preview navigation
      lastNavigatedRef.current = {
        collection: info.collection,
        document: info.document,
      };
      onDocumentSelect?.(info);
    },
    onFieldSelect: (fieldPath, rect) => {
      console.log("[VisualEditor] Field selected:", fieldPath, rect);
      onFieldSelect?.(fieldPath);
    },
    onRouteChange: (pathname, searchParams) => {
      console.log("[VisualEditor] Route changed:", pathname, searchParams);
    },
    onConnectionChange: (state) => {
      console.log("[VisualEditor] Connection state:", state);
    },
  });

  // Navigate iframe when current document changes (from admin selection)
  useEffect(() => {
    if (!currentCollection || !currentDocument) {
      lastNavigatedRef.current = null;
      return;
    }

    // Check if this is a new document selection (not from iframe navigation)
    const isSameAsLastNavigated =
      lastNavigatedRef.current?.collection === currentCollection &&
      lastNavigatedRef.current?.document === currentDocument;

    if (isSameAsLastNavigated) {
      return; // Don't navigate if we just came from iframe
    }

    // Find the collection with router
    const collection = collections.find((c) => c.name === currentCollection);
    if (!collection?.ui?.router) {
      console.log(
        "[VisualEditor] No router for collection:",
        currentCollection,
      );
      return;
    }

    // Parse document path for folder structure
    const lastSlashIndex = currentDocument.lastIndexOf("/");
    const folder =
      lastSlashIndex > 0
        ? currentDocument.substring(0, lastSlashIndex)
        : undefined;
    const docName =
      lastSlashIndex > 0
        ? currentDocument.substring(lastSlashIndex + 1)
        : currentDocument;

    // Build the preview URL using router (Document → URL mode)
    const result = collection.ui.router({
      document: docName,
      collection: currentCollection,
      folder,
    });

    // Extract path from result (can be string or { path: string })
    const previewPath = typeof result === "string" ? result : result?.path;

    if (previewPath) {
      console.log("[VisualEditor] Navigating to:", previewPath);
      lastNavigatedRef.current = {
        collection: currentCollection,
        document: currentDocument,
      };

      // Build full URL and navigate
      try {
        const targetUrl = new URL(previewPath, previewUrl);
        setUrl(targetUrl.toString());
      } catch {
        // If previewPath is already a full URL or relative path issue
        const targetUrl = previewUrl.replace(/\/$/, "") + previewPath;
        setUrl(targetUrl);
      }
    }
  }, [currentCollection, currentDocument, collections, previewUrl]);

  // Sync form data changes to the iframe
  // Use JSON serialization to detect actual content changes, not just reference changes
  // Also use formDataVersion to force sync after save
  const formDataJson = formData ? JSON.stringify(formData) : null;
  const lastSyncedRef = useRef<{
    json: string | null;
    version: number | undefined;
  }>({
    json: null,
    version: undefined,
  });

  useEffect(() => {
    if (
      connectionState === "connected" &&
      formData &&
      currentCollection &&
      currentDocument
    ) {
      // Force sync if version changed (after save) or if content changed
      const shouldSync =
        formDataJson !== lastSyncedRef.current.json ||
        formDataVersion !== lastSyncedRef.current.version;

      if (shouldSync) {
        console.log("[VisualEditor] Sending form change:", {
          collection: currentCollection,
          document: currentDocument,
          formData,
          version: formDataVersion,
          reason:
            formDataVersion !== lastSyncedRef.current.version
              ? "version_change"
              : "content_change",
        });
        sendFormChange(currentCollection, currentDocument, formData);
        lastSyncedRef.current = {
          json: formDataJson,
          version: formDataVersion,
        };
      }
    }
  }, [
    connectionState,
    formDataJson,
    formData,
    formDataVersion,
    currentCollection,
    currentDocument,
    sendFormChange,
  ]);

  const handleOpenExternal = () => {
    window.open(url, "_blank");
  };

  // Check if any collection has a router configured
  const hasRouterCollections = collections.some((col) => col.ui?.router);

  return (
    <div className="flex flex-col h-full w-full">
      {hasRouterCollections ? (
        <>
          {/* Full-bleed iframe */}
          <div className="flex-1 relative">
            <iframe
              ref={iframeRef}
              src={url}
              className="absolute inset-0 w-full h-full border-0"
              title="Site Preview"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
            />

            {/* Connection overlay when not connected */}
            {connectionState !== "connected" && (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                <div className="text-center p-6">
                  {connectionState === "connecting" ||
                  connectionState === "confirming" ? (
                    <>
                      <Loader2 className="w-8 h-8 mx-auto mb-3 text-orange-500 animate-spin" />
                      <h3 className="text-sm font-medium text-gray-700 mb-1">
                        Connecting to preview...
                      </h3>
                      <p className="text-xs text-gray-500">
                        Waiting for the site to respond
                      </p>
                    </>
                  ) : connectionState === "error" ? (
                    <>
                      <AlertCircle className="w-8 h-8 mx-auto mb-3 text-red-500" />
                      <h3 className="text-sm font-medium text-gray-700 mb-1">
                        Connection failed
                      </h3>
                      <p className="text-xs text-gray-500 mb-3">
                        Make sure your site uses the useTina hook
                      </p>
                      <button
                        onClick={() => navigate(url)}
                        className="px-3 py-1.5 text-xs bg-orange-500 text-white rounded hover:bg-orange-600"
                      >
                        Retry
                      </button>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-8 h-8 mx-auto mb-3 text-gray-400" />
                      <h3 className="text-sm font-medium text-gray-700 mb-1">
                        Not connected
                      </h3>
                      <p className="text-xs text-gray-500">
                        Navigate to a page with useTina hook
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Minimal status bar at bottom */}
          <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50 border-t border-gray-200">
            <ConnectionStatus
              state={connectionState}
              currentPath={currentPath}
            />
            <button
              onClick={handleOpenExternal}
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
              title="Open in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      ) : (
        // No router configured placeholder
        <div className="flex items-center justify-center h-full text-gray-400">
          <div className="text-center p-6 max-w-md">
            <svg
              className="w-16 h-16 mx-auto mb-4 text-orange-200"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
            <h3 className="text-lg font-semibold text-gray-600 mb-2">
              Visual Editing
            </h3>
            <p className="text-sm text-gray-400 mb-4">
              To enable visual editing, add a router function to your
              collection's UI configuration.
            </p>
            <div className="text-left bg-gray-50 rounded-lg p-4 text-xs font-mono text-gray-600">
              <div className="text-gray-400 mb-1">// tina/config.ts</div>
              <div>ui: {"{"}</div>
              <div className="pl-4">router: {"({ pathname }) => {"}</div>
              <div className="pl-8">
                const match = pathname.match(/^\\/posts\\/(.+)$/);
              </div>
              <div className="pl-8">
                if (match) return {"{ document: match[1] }"};
              </div>
              <div className="pl-8">return null;</div>
              <div className="pl-4">{"}"}</div>
              <div>{"}"}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTinaStore, type TinaStore, type Revision } from "tinacms";
import {
  Save,
  X,
  Loader2,
  Cloud,
  CloudOff,
  History,
  GitCompare,
  RotateCcw,
  Trash2,
  Clock,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { request, gql } from "graphql-request";
import type { Field } from "@tinacms/core";
import {
  generateSchemaFromFields,
  validateFormData,
} from "../utils/validation";

// Temporary hardcoded API URL - in production this would come from config
const API_URL = "http://localhost:4001/graphql";

// Auto-save delay in milliseconds
const AUTO_SAVE_DELAY = 2000;

/**
 * Convert collection name to PascalCase for GraphQL type name
 */
function pascalCase(str: string): string {
  return str
    .split(/[-_\s]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

/**
 * Draft status indicator states
 */
type DraftStatus = "idle" | "pending" | "saving" | "saved" | "error";

interface DocumentEditorProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function DocumentEditor({
  isFullscreen = false,
  onToggleFullscreen,
}: DocumentEditorProps) {
  const queryClient = useQueryClient();
  const selectedCollection = useTinaStore(
    (state: TinaStore) => state.selectedCollection,
  );
  const selectedDocument = useTinaStore(
    (state: TinaStore) => state.selectedDocument,
  );
  const selectDocument = useTinaStore(
    (state: TinaStore) => state.selectDocument,
  );
  const getFieldPlugin = useTinaStore(
    (state: TinaStore) => state.getFieldPlugin,
  );

  // Draft/revision store actions
  const saveRevision = useTinaStore((state: TinaStore) => state.saveRevision);
  const getRevisionHistory = useTinaStore(
    (state: TinaStore) => state.getRevisionHistory,
  );
  const autoSaveEnabled = useTinaStore(
    (state: TinaStore) => state.autoSaveEnabled,
  );
  const clearRevisions = useTinaStore(
    (state: TinaStore) => state.clearRevisions,
  );
  const deleteRevision = useTinaStore(
    (state: TinaStore) => state.deleteRevision,
  );
  const loadRevision = useTinaStore((state: TinaStore) => state.loadRevision);

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});
  const [draftStatus, setDraftStatus] = useState<DraftStatus>("idle");
  const [showDraftRestorePrompt, setShowDraftRestorePrompt] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<Record<string, any> | null>(
    null,
  );
  const [showRevisionPanel, setShowRevisionPanel] = useState(false);
  const [showDiffView, setShowDiffView] = useState(false);
  const [selectedRevision, setSelectedRevision] = useState<Revision | null>(
    null,
  );

  // Refs for auto-save timer
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formDataRef = useRef(formData);
  formDataRef.current = formData;

  // Form ID for draft storage
  const formId =
    selectedCollection && selectedDocument
      ? `${selectedCollection}:${selectedDocument}`
      : null;

  // Fetch collection schema
  const { data: collection } = useQuery({
    queryKey: ["collection", selectedCollection],
    queryFn: async () => {
      if (!selectedCollection) return null;

      const query = gql`
        query GetCollection($name: String!) {
          collection(name: $name) {
            name
            label
            fields {
              name
              type
              label
              required
              component
              options {
                label
                value
              }
            }
          }
        }
      `;

      const result = (await request(API_URL, query, {
        name: selectedCollection,
      })) as any;

      return result.collection;
    },
    enabled: !!selectedCollection,
  });

  // Fetch the document data - depends on collection schema being loaded first
  const { data: document, isLoading } = useQuery({
    queryKey: [
      "document",
      selectedCollection,
      selectedDocument,
      collection?.fields,
    ],
    queryFn: async () => {
      if (!selectedCollection || !selectedDocument || !collection?.fields)
        return null;

      // Build GraphQL query dynamically based on collection
      const collectionTypeName = selectedCollection
        .split(/[-_\s]/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join("");

      // Build field selection from collection schema (exclude complex types for now)
      const fieldNames = collection.fields
        .filter((f: any) => !["object", "rich-text"].includes(f.type))
        .map((f: any) => f.name)
        .join("\n            ");

      const query = gql`
        query GetDocument($relativePath: String!) {
          get${collectionTypeName}(relativePath: $relativePath) {
            _sys {
              filename
              basename
              path
              relativePath
              extension
            }
            ${fieldNames}
          }
        }
      `;

      const result = (await request(API_URL, query, {
        relativePath: selectedDocument,
      })) as any;

      const doc = result[`get${collectionTypeName}`];
      return doc;
    },
    enabled: !!selectedCollection && !!selectedDocument && !!collection?.fields,
  });

  // Check for existing draft when document loads
  useEffect(() => {
    if (!document || !formId) return;

    const { _sys, ...serverFields } = document;

    // Check if there's a saved draft for this document
    const revisions = getRevisionHistory(formId);
    const latestDraft = revisions[0];

    if (
      latestDraft &&
      latestDraft.timestamp > Date.now() - 24 * 60 * 60 * 1000
    ) {
      // Draft exists and is less than 24 hours old
      // Check if draft differs from server version
      const draftValues = latestDraft.values as Record<string, any>;
      const hasDifferences = Object.keys(draftValues).some(
        (key) =>
          JSON.stringify(draftValues[key]) !==
          JSON.stringify(serverFields[key]),
      );

      if (hasDifferences) {
        // Show prompt to restore draft
        setPendingDraft(draftValues);
        setShowDraftRestorePrompt(true);
        setFormData(serverFields); // Load server version by default
      } else {
        // Draft matches server, just load server version
        setFormData(serverFields);
      }
    } else {
      // No recent draft, load server version
      setFormData(serverFields);
    }
  }, [document, formId, getRevisionHistory]);

  // Generate validation schema from collection fields - MUST be before any returns
  const validationSchema = useMemo(() => {
    if (!collection?.fields) return null;
    return generateSchemaFromFields(collection.fields);
  }, [collection?.fields]);

  // Auto-save draft function
  const saveDraft = useCallback(() => {
    if (!formId || !selectedCollection || !selectedDocument) return;

    setDraftStatus("saving");

    // Save to revision store (which persists to localStorage)
    saveRevision(
      formId,
      selectedCollection,
      selectedDocument,
      formDataRef.current,
      undefined,
      true, // autoSave flag
    );

    // Show saved status briefly
    setDraftStatus("saved");
    setTimeout(() => {
      setDraftStatus("idle");
    }, 2000);
  }, [formId, selectedCollection, selectedDocument, saveRevision]);

  // Schedule auto-save when form changes
  useEffect(() => {
    if (!isDirty || !autoSaveEnabled) return;

    // Clear existing timer
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    // Set pending status
    setDraftStatus("pending");

    // Schedule new auto-save
    autoSaveTimerRef.current = setTimeout(() => {
      saveDraft();
    }, AUTO_SAVE_DELAY);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [formData, isDirty, autoSaveEnabled, saveDraft]);

  // Save mutation - MUST be before any returns
  const saveMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      if (!selectedCollection || !selectedDocument) {
        throw new Error("No document selected");
      }

      const typeName = pascalCase(selectedCollection);
      const mutation = gql`
        mutation UpdateDocument($relativePath: String!, $data: String!) {
          update${typeName}(relativePath: $relativePath, data: $data) {
            _sys {
              filename
            }
          }
        }
      `;

      return request(API_URL, mutation, {
        relativePath: selectedDocument,
        data: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      // Invalidate document query to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: ["document", selectedCollection, selectedDocument],
      });
      setIsDirty(false);
      setDraftStatus("idle");

      // Clear drafts for this document since we've saved to server
      if (formId) {
        clearRevisions(formId);
      }
    },
  });

  // Event handlers
  const handleFieldChange = (key: string, value: any) => {
    const newFormData = { ...formData, [key]: value };
    setFormData(newFormData);
    setIsDirty(true);

    // Broadcast form changes for visual editing
    if (window.parent !== window) {
      window.parent.postMessage(
        {
          type: "tina:formChange",
          collection: selectedCollection,
          document: selectedDocument,
          formData: newFormData,
        },
        "*",
      );
    }

    // Clear validation error for this field when user changes it
    if (validationErrors[key]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[key];
        return newErrors;
      });
    }
  };

  const handleSave = async () => {
    // Validate form data before saving
    if (validationSchema) {
      const validation = validateFormData(validationSchema, formData);

      if (!validation.success) {
        setValidationErrors(validation.errors);
        return;
      }

      // Clear validation errors if validation passes
      setValidationErrors({});
    }

    saveMutation.mutate(formData);
  };

  const handleReset = () => {
    if (!document) return;
    const { _sys, ...fields } = document;
    setFormData(fields);
    setIsDirty(false);
    setValidationErrors({});
    setDraftStatus("idle");

    // Clear any pending auto-save
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
  };

  const handleRestoreDraft = () => {
    if (pendingDraft) {
      setFormData(pendingDraft);
      setIsDirty(true);
      setShowDraftRestorePrompt(false);
      setPendingDraft(null);
    }
  };

  const handleDiscardDraft = () => {
    setShowDraftRestorePrompt(false);
    setPendingDraft(null);
    if (formId) {
      clearRevisions(formId);
    }
  };

  // Get all revisions for current document
  const revisions = formId ? getRevisionHistory(formId) : [];

  // Format relative time
  const formatRelativeTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  // Format full timestamp
  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  // Handle revision selection for diff view
  const handleViewDiff = (revision: Revision) => {
    setSelectedRevision(revision);
    setShowDiffView(true);
  };

  // Handle restoring a revision
  const handleRestoreRevision = (revision: Revision) => {
    const values = revision.values as Record<string, any>;
    setFormData(values);
    setIsDirty(true);
    setShowRevisionPanel(false);
    setSelectedRevision(null);
  };

  // Handle deleting a revision
  const handleDeleteRevision = (revisionId: string) => {
    deleteRevision(revisionId);
    if (selectedRevision?.id === revisionId) {
      setSelectedRevision(null);
      setShowDiffView(false);
    }
  };

  // Get diff between current form and revision
  const getDiff = (revision: Revision) => {
    const revisionValues = revision.values as Record<string, any>;
    const fields = collection?.fields || [];
    const diffs: Array<{
      field: string;
      label: string;
      current: any;
      revision: any;
      status: "added" | "removed" | "changed" | "unchanged";
    }> = [];

    for (const field of fields) {
      const currentValue = formData[field.name];
      const revisionValue = revisionValues[field.name];
      const currentStr = JSON.stringify(currentValue);
      const revisionStr = JSON.stringify(revisionValue);

      let status: "added" | "removed" | "changed" | "unchanged" = "unchanged";
      if (currentStr !== revisionStr) {
        if (
          revisionValue === undefined ||
          revisionValue === null ||
          revisionValue === ""
        ) {
          status = "added";
        } else if (
          currentValue === undefined ||
          currentValue === null ||
          currentValue === ""
        ) {
          status = "removed";
        } else {
          status = "changed";
        }
      }

      diffs.push({
        field: field.name,
        label: field.label || field.name,
        current: currentValue,
        revision: revisionValue,
        status,
      });
    }

    return diffs;
  };

  // Conditional renders AFTER all hooks
  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-white">
        <div className="flex items-center justify-center h-full">
          <p className="text-xs text-gray-500 uppercase tracking-widest font-mono">
            LOADING DOCUMENT...
          </p>
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="flex flex-col h-full bg-white">
        <div className="flex flex-col items-center justify-center h-full gap-2">
          <p className="text-sm font-semibold text-gray-900">
            Document not found
          </p>
          <p className="text-xs text-gray-500">
            The requested document could not be loaded
          </p>
        </div>
      </div>
    );
  }

  // Draft status indicator text
  const getDraftStatusDisplay = () => {
    switch (draftStatus) {
      case "pending":
        return { text: "DRAFT PENDING...", icon: CloudOff };
      case "saving":
        return { text: "SAVING DRAFT...", icon: Loader2 };
      case "saved":
        return { text: "DRAFT SAVED", icon: Cloud };
      default:
        return null;
    }
  };

  const draftStatusDisplay = getDraftStatusDisplay();

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Draft Restore Prompt */}
      {showDraftRestorePrompt && (
        <div className="bg-yellow-50 border-b-2 border-yellow-400 p-4">
          <div className="flex items-center gap-3">
            <History
              className="h-5 w-5 flex-shrink-0"
              style={{ color: "#ca8a04" }}
            />
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-yellow-900 mb-1">
                UNSAVED DRAFT FOUND
              </p>
              <p className="text-xs text-yellow-700">
                You have unsaved changes from a previous session.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-100 transition-colors"
                onClick={handleDiscardDraft}
              >
                DISCARD
              </button>
              <button
                className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] transition-colors"
                onClick={handleRestoreDraft}
              >
                RESTORE DRAFT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header with Document Info */}
      <header className="flex flex-col border-b border-gray-200 bg-white">
        {/* Top row: Document title and path */}
        <div className="flex items-start justify-between px-4 pt-4 pb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-sm font-bold uppercase tracking-wide text-gray-900 truncate">
                {document._sys.basename}
              </h1>
              {isDirty && (
                <span
                  className="h-2 w-2 rounded-full bg-yellow-400 flex-shrink-0"
                  title="Unsaved changes"
                />
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-gray-500 font-mono">
              <span className="truncate">{document._sys.relativePath}</span>
              {/* Draft status indicator */}
              {draftStatusDisplay && (
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="text-gray-300">|</span>
                  <draftStatusDisplay.icon
                    className={`h-3 w-3 ${draftStatus === "saving" ? "animate-spin" : ""}`}
                  />
                  <span>{draftStatusDisplay.text}</span>
                </span>
              )}
            </div>
          </div>
          {onToggleFullscreen && (
            <button
              onClick={onToggleFullscreen}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors rounded"
              title={isFullscreen ? "Exit fullscreen" : "Expand to fullscreen"}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Bottom row: Action buttons */}
        <div className="flex items-center gap-2 px-4 pb-3">
          <button
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-100 transition-colors rounded"
            onClick={() => selectDocument(null)}
            aria-label="Close document"
          >
            <X className="h-4 w-4" />
            CLOSE
          </button>
          <button
            className="relative flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-100 transition-colors rounded"
            onClick={() => setShowRevisionPanel(!showRevisionPanel)}
            title="View revision history"
          >
            <History className="h-4 w-4" />
            HISTORY
            {revisions.length > 0 && (
              <span className="absolute -top-0 -right-0 bg-[#EC4815] text-white text-[9px] font-semibold px-1.5 py-0.5 min-w-[16px] text-center rounded-full">
                {revisions.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Form Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
        {/* Validation Error Summary */}
        {Object.keys(validationErrors).length > 0 && (
          <div className="bg-red-50 border-2 border-red-600 p-4 mb-6 rounded-lg">
            <h3 className="text-red-600 text-xs font-semibold uppercase tracking-widest mb-2">
              VALIDATION ERRORS
            </h3>
            <ul className="list-none pl-0 text-red-600 text-xs font-mono">
              {Object.entries(validationErrors).map(([field, error]) => (
                <li key={field} className="mb-1">
                  • {field}: {error}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* No fields message */}
        {(!collection?.fields || collection.fields.length === 0) && (
          <div className="flex flex-col items-center justify-center h-64 bg-white rounded-lg border border-gray-200 shadow-sm">
            <p className="text-sm font-semibold text-gray-900 mb-1">
              No fields defined
            </p>
            <p className="text-xs text-gray-500">
              This collection doesn't have any fields defined
            </p>
          </div>
        )}

        {/* All fields in a single form */}
        <div className="space-y-6">
          {collection?.fields?.map((field: Field) => {
            const plugin = getFieldPlugin(field.component || field.type);
            const fieldError = validationErrors[field.name];

            return (
              <div key={field.name}>
                {!plugin ? (
                  // Fallback to basic text input
                  <div className="space-y-2">
                    <label
                      htmlFor={field.name}
                      className="block text-xs font-semibold uppercase tracking-wide text-gray-700"
                    >
                      {field.label || field.name}
                      {field.required && (
                        <span className="text-red-600 ml-1">*</span>
                      )}
                    </label>
                    <input
                      id={field.name}
                      type="text"
                      value={formData[field.name] ?? ""}
                      onChange={(e) =>
                        handleFieldChange(field.name, e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 focus:border-[#EC4815] focus:outline-none text-sm font-mono rounded"
                    />
                    {fieldError && (
                      <p className="text-red-600 text-xs mt-1 font-mono">
                        {fieldError}
                      </p>
                    )}
                  </div>
                ) : (
                  // Use plugin component
                  <>
                    {(() => {
                      const FieldComponent = plugin.Component;
                      return (
                        <FieldComponent
                          field={field}
                          value={formData[field.name]}
                          onChange={(value: any) =>
                            handleFieldChange(field.name, value)
                          }
                        />
                      );
                    })()}
                    {fieldError && (
                      <p className="text-red-600 text-xs mt-2 font-mono">
                        {fieldError}
                      </p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer with Save Button */}
      <footer className="flex items-center justify-between p-4 border-t border-gray-200 bg-white">
        <div className="flex items-center gap-2">
          {saveMutation.isError ? (
            <p className="text-red-600 uppercase tracking-wide text-xs font-mono">
              ERROR:{" "}
              {(saveMutation.error as Error)?.message || "Failed to save"}
            </p>
          ) : isDirty ? (
            <p className="uppercase tracking-wide text-xs text-gray-700">
              UNSAVED CHANGES
            </p>
          ) : (
            <p className="uppercase tracking-wide text-xs text-gray-400">
              NO CHANGES
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {isDirty && (
            <button
              className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors rounded"
              onClick={handleReset}
              disabled={saveMutation.isPending}
            >
              DISCARD
            </button>
          )}
          <button
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] disabled:opacity-50 disabled:cursor-not-allowed transition-colors rounded"
            onClick={handleSave}
            disabled={!isDirty || saveMutation.isPending}
            aria-label="Save document"
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveMutation.isPending ? "SAVING..." : "SAVE"}
          </button>
        </div>
      </footer>

      {/* Revision History Panel */}
      {showRevisionPanel && (
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-white border-l border-gray-200 flex flex-col shadow-xl z-10">
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h2 className="text-sm font-bold uppercase tracking-wide text-gray-900">
              Revision History
            </h2>
            <button
              className="px-2 py-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              onClick={() => setShowRevisionPanel(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {revisions.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                <Clock className="h-12 w-12 mb-4 text-gray-300" />
                <p className="text-sm font-semibold text-gray-900 mb-1">
                  No revisions yet
                </p>
                <p className="text-xs text-gray-500">
                  Changes will be auto-saved as you edit
                </p>
              </div>
            ) : (
              <div className="space-y-0">
                {revisions.map((revision) => (
                  <div
                    key={revision.id}
                    className={`flex items-center gap-3 p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${selectedRevision?.id === revision.id ? "bg-blue-50" : ""}`}
                    onClick={() => setSelectedRevision(revision)}
                  >
                    <div className="h-2 w-2 rounded-full bg-gray-300 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-900 mb-0.5">
                        {formatRelativeTime(revision.timestamp)}
                        {revision.autoSave && (
                          <span className="ml-2 px-1.5 py-0.5 bg-blue-100 text-blue-700 text-[9px] font-semibold uppercase tracking-wide">
                            AUTO
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-gray-500 font-mono truncate">
                        {formatTimestamp(revision.timestamp)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        className="px-2 py-1 text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-colors"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleViewDiff(revision);
                        }}
                        title="Compare with current"
                      >
                        <GitCompare className="h-4 w-4" />
                      </button>
                      <button
                        className="px-2 py-1 text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-colors"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRestoreRevision(revision);
                        }}
                        title="Restore this revision"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        className="px-2 py-1 text-red-500 hover:text-red-700 hover:bg-red-100 transition-colors"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRevision(revision.id);
                        }}
                        title="Delete revision"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Diff View Modal */}
      {showDiffView && selectedRevision && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowDiffView(false)}
        >
          <div
            className="bg-white w-full max-w-6xl max-h-[90vh] rounded-lg shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-sm font-bold uppercase tracking-wide text-gray-900">
                Compare: Current vs{" "}
                {formatRelativeTime(selectedRevision.timestamp)}
              </h2>
              <button
                className="px-2 py-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                onClick={() => setShowDiffView(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="bg-gray-100 p-2 mb-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                      Revision ({formatRelativeTime(selectedRevision.timestamp)}
                      )
                    </p>
                  </div>
                  {getDiff(selectedRevision).map((diff) => (
                    <div key={diff.field} className="mb-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1">
                        {diff.label}
                      </p>
                      <div
                        className={`p-3 border font-mono text-xs whitespace-pre-wrap break-words ${
                          diff.status === "added"
                            ? "bg-red-50 border-red-300 text-red-900"
                            : diff.status === "removed"
                              ? "bg-green-50 border-green-300 text-green-900"
                              : diff.status === "changed"
                                ? "bg-yellow-50 border-yellow-300 text-yellow-900"
                                : "bg-gray-50 border-gray-300 text-gray-700"
                        }`}
                      >
                        {diff.revision !== undefined && diff.revision !== null
                          ? typeof diff.revision === "object"
                            ? JSON.stringify(diff.revision, null, 2)
                            : String(diff.revision)
                          : "(empty)"}
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="bg-gray-100 p-2 mb-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                      Current (unsaved)
                    </p>
                  </div>
                  {getDiff(selectedRevision).map((diff) => (
                    <div key={diff.field} className="mb-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1">
                        {diff.label}
                      </p>
                      <div
                        className={`p-3 border font-mono text-xs whitespace-pre-wrap break-words ${
                          diff.status === "added"
                            ? "bg-green-50 border-green-300 text-green-900"
                            : diff.status === "removed"
                              ? "bg-red-50 border-red-300 text-red-900"
                              : diff.status === "changed"
                                ? "bg-yellow-50 border-yellow-300 text-yellow-900"
                                : "bg-gray-50 border-gray-300 text-gray-700"
                        }`}
                      >
                        {diff.current !== undefined && diff.current !== null
                          ? typeof diff.current === "object"
                            ? JSON.stringify(diff.current, null, 2)
                            : String(diff.current)
                          : "(empty)"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50">
              <button
                className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-200 transition-colors"
                onClick={() => setShowDiffView(false)}
              >
                CLOSE
              </button>
              <button
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] transition-colors"
                onClick={() => {
                  handleRestoreRevision(selectedRevision);
                  setShowDiffView(false);
                }}
              >
                <RotateCcw className="h-4 w-4" />
                RESTORE THIS REVISION
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

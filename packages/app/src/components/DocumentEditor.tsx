import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useForm,
  Controller,
  useWatch,
  type ControllerRenderProps,
  type FieldValues,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { generateSchemaFromFields } from "../utils/validation";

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

  // Field focus from visual editing (click-to-edit)
  const focusedField = useTinaStore((state: TinaStore) => state.focusedField);
  const focusFieldAction = useTinaStore((state: TinaStore) => state.focusField);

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

  // Form store actions for visual editing sync
  const registerForm = useTinaStore((state: TinaStore) => state.registerForm);
  const updateFormValues = useTinaStore(
    (state: TinaStore) => state.updateFormValues,
  );
  const syncFormValues = useTinaStore(
    (state: TinaStore) => state.syncFormValues,
  );
  const unregisterForm = useTinaStore(
    (state: TinaStore) => state.unregisterForm,
  );
  const setActiveForm = useTinaStore((state: TinaStore) => state.setActiveForm);

  // Local UI state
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
  // Track if we just saved to avoid resetting form on cache update
  const justSavedRef = useRef(false);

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

  // Generate validation schema from collection fields
  const validationSchema = useMemo(() => {
    if (!collection?.fields) return null;
    return generateSchemaFromFields(collection.fields);
  }, [collection?.fields]);

  // Fetch the document data
  const { data: documentData, isLoading } = useQuery({
    queryKey: [
      "document",
      selectedCollection,
      selectedDocument,
      collection?.fields,
    ],
    queryFn: async () => {
      if (!selectedCollection || !selectedDocument || !collection?.fields)
        return null;

      const collectionTypeName = selectedCollection
        .split(/[-_\s]/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join("");

      // Build field selection from collection schema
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

  // Extract initial values from document (exclude _sys)
  const initialValues = useMemo(() => {
    if (!documentData) return {};
    const { _sys, ...fields } = documentData;
    return fields;
  }, [documentData]);

  // Initialize React Hook Form
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
    getValues,
    setValue,
  } = useForm({
    resolver: validationSchema ? zodResolver(validationSchema) : undefined,
    defaultValues: initialValues,
    mode: "onChange",
  });

  // Watch all form values for syncing to store
  const watchedValues = useWatch({ control });

  // Reset form when document changes (but not after save)
  useEffect(() => {
    // Skip reset if we just saved - the cache was updated directly
    if (justSavedRef.current) {
      justSavedRef.current = false;
      return;
    }

    if (documentData) {
      const { _sys, ...fields } = documentData;

      // Check for existing draft
      if (formId) {
        const revisions = getRevisionHistory(formId);
        const latestDraft = revisions[0];

        if (
          latestDraft &&
          latestDraft.timestamp > Date.now() - 24 * 60 * 60 * 1000
        ) {
          const draftValues = latestDraft.values as Record<string, any>;
          const hasDifferences = Object.keys(draftValues).some(
            (key) =>
              JSON.stringify(draftValues[key]) !== JSON.stringify(fields[key]),
          );

          if (hasDifferences) {
            setPendingDraft(draftValues);
            setShowDraftRestorePrompt(true);
          }
        }
      }

      reset(fields);
    }
  }, [documentData, formId, getRevisionHistory, reset]);

  // Register/unregister form in store for visual editing sync
  useEffect(() => {
    if (!formId || !selectedCollection || !selectedDocument) return;

    const currentValues = getValues();
    registerForm({
      id: formId,
      collectionName: selectedCollection,
      documentPath: selectedDocument,
      values: currentValues,
      initialValues: initialValues,
      isDirty: false,
      isSubmitting: false,
      errors: {},
    });
    setActiveForm(formId);

    return () => {
      unregisterForm(formId);
      setActiveForm(null);
    };
  }, [
    formId,
    selectedCollection,
    selectedDocument,
    registerForm,
    unregisterForm,
    setActiveForm,
    getValues,
    initialValues,
  ]);

  // Sync form values to store when they change (for visual editing)
  useEffect(() => {
    if (formId && watchedValues && Object.keys(watchedValues).length > 0) {
      console.log("[DocumentEditor] Syncing form values to store:", {
        formId,
        values: watchedValues,
      });
      updateFormValues(formId, watchedValues as Record<string, unknown>);
    }
  }, [formId, watchedValues, updateFormValues]);

  // Focus field when clicked in preview (click-to-edit)
  useEffect(() => {
    if (!focusedField) return;

    // Parse array field paths like "tags[0]" or "authors[1].name"
    const arrayMatch = focusedField.match(
      /^([a-zA-Z_][a-zA-Z0-9_]*)\[(\d+)\](.*)$/,
    );

    let fieldWrapper: Element | null = null;
    let targetInput:
      | HTMLInputElement
      | HTMLTextAreaElement
      | HTMLSelectElement
      | null = null;

    if (arrayMatch && arrayMatch[1] && arrayMatch[2]) {
      // Array field: e.g., "tags[0]" -> fieldName="tags", index=0
      const fieldName = arrayMatch[1];
      const index = parseInt(arrayMatch[2], 10);

      // Find the array field wrapper
      fieldWrapper = document.querySelector(`[data-field-name="${fieldName}"]`);

      if (fieldWrapper) {
        // Find all focusable inputs in the array field and select the one at the index
        const inputs = fieldWrapper.querySelectorAll("input, textarea, select");
        if (inputs[index]) {
          targetInput = inputs[index] as
            | HTMLInputElement
            | HTMLTextAreaElement
            | HTMLSelectElement;
        }
      }
    } else {
      // Regular field
      fieldWrapper = document.querySelector(
        `[data-field-name="${focusedField}"]`,
      );

      if (fieldWrapper) {
        // Look for input, textarea, select, or contenteditable elements
        targetInput = fieldWrapper.querySelector(
          'input, textarea, select, [contenteditable="true"]',
        ) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      }
    }

    if (fieldWrapper) {
      fieldWrapper.scrollIntoView({ behavior: "smooth", block: "center" });

      // Focus the input after scroll completes
      setTimeout(() => {
        if (targetInput) {
          targetInput.focus();
          // Move cursor to end of text (for input/textarea only)
          if (
            targetInput.tagName === "INPUT" ||
            targetInput.tagName === "TEXTAREA"
          ) {
            const len = (targetInput as HTMLInputElement | HTMLTextAreaElement)
              .value.length;
            (
              targetInput as HTMLInputElement | HTMLTextAreaElement
            ).setSelectionRange(len, len);
          }
          // For select elements, the focus itself is enough - the blue border will show
        }
      }, 150);
    }

    // Clear the focused field after processing
    focusFieldAction(null);
  }, [focusedField, focusFieldAction]);

  // Auto-save draft function
  const saveDraft = useCallback(() => {
    if (!formId || !selectedCollection || !selectedDocument) return;

    setDraftStatus("saving");

    const currentValues = getValues();
    saveRevision(
      formId,
      selectedCollection,
      selectedDocument,
      currentValues,
      undefined,
      true,
    );

    setDraftStatus("saved");
    setTimeout(() => {
      setDraftStatus("idle");
    }, 2000);
  }, [formId, selectedCollection, selectedDocument, saveRevision, getValues]);

  // Schedule auto-save when form is dirty
  useEffect(() => {
    if (!isDirty || !autoSaveEnabled) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    setDraftStatus("pending");

    autoSaveTimerRef.current = setTimeout(() => {
      saveDraft();
    }, AUTO_SAVE_DELAY);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [watchedValues, isDirty, autoSaveEnabled, saveDraft]);

  // Save mutation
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

      await request(API_URL, mutation, {
        relativePath: selectedDocument,
        data: JSON.stringify(data),
      });

      // Return the saved data so we can update the cache
      return data;
    },
    onSuccess: (savedData) => {
      // Mark that we just saved so the reset effect skips
      justSavedRef.current = true;

      // Instead of invalidating (which triggers refetch and resets form),
      // update the cache directly with the saved data to preserve the preview
      queryClient.setQueryData(
        ["document", selectedCollection, selectedDocument, collection?.fields],
        (oldData: any) => {
          if (!oldData) return oldData;
          // Merge saved data with existing _sys info
          return {
            ...oldData,
            ...savedData,
          };
        },
      );

      // Reset the form's dirty state without changing values
      // This marks the current values as the new "initial" values
      reset(savedData, { keepValues: true });

      // Force sync to iframe after save
      // Since reset with keepValues doesn't trigger useWatch,
      // we need to manually update the store to notify the iframe
      if (formId) {
        syncFormValues(formId, savedData);
      }

      setDraftStatus("idle");

      if (formId) {
        clearRevisions(formId);
      }
    },
  });

  // Form submission handler
  const onSubmit = (data: Record<string, any>) => {
    saveMutation.mutate(data);
  };

  const handleReset = () => {
    reset(initialValues);
    setDraftStatus("idle");

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
  };

  const handleRestoreDraft = () => {
    if (pendingDraft) {
      // Check if restored draft differs from the saved document (initialValues)
      const hasDifferencesFromSaved = Object.keys(pendingDraft).some(
        (key) =>
          JSON.stringify(pendingDraft[key]) !==
          JSON.stringify(initialValues[key]),
      );

      if (hasDifferencesFromSaved) {
        // Use setValue to mark form as dirty when draft differs from saved
        Object.entries(pendingDraft).forEach(([key, value]) => {
          setValue(key, value, { shouldDirty: true });
        });
      } else {
        reset(pendingDraft);
      }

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

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const handleViewDiff = (revision: Revision) => {
    setSelectedRevision(revision);
    setShowDiffView(true);
  };

  const handleRestoreRevision = (revision: Revision) => {
    const values = revision.values as Record<string, any>;

    // Check if restored values differ from the saved document (initialValues)
    const hasDifferencesFromSaved = Object.keys(values).some(
      (key) =>
        JSON.stringify(values[key]) !== JSON.stringify(initialValues[key]),
    );

    if (hasDifferencesFromSaved) {
      // Use setValue for each field to mark form as dirty
      // This ensures the Save button is enabled when restored values differ from saved
      Object.entries(values).forEach(([key, value]) => {
        setValue(key, value, { shouldDirty: true });
      });
    } else {
      // Values match saved state, just reset normally
      reset(values);
    }

    setShowRevisionPanel(false);
    setSelectedRevision(null);
  };

  const handleDeleteRevision = (revisionId: string) => {
    deleteRevision(revisionId);
    if (selectedRevision?.id === revisionId) {
      setSelectedRevision(null);
      setShowDiffView(false);
    }
  };

  const getDiff = (revision: Revision) => {
    const revisionValues = revision.values as Record<string, any>;
    // Compare revision against the SAVED state (initialValues), not current form values
    // This shows what would change if you restore this revision
    const savedValues = initialValues;
    const fields = collection?.fields || [];
    const diffs: Array<{
      field: string;
      label: string;
      saved: any;
      revision: any;
      status: "added" | "removed" | "changed" | "unchanged";
    }> = [];

    for (const field of fields) {
      const savedValue = savedValues[field.name];
      const revisionValue = revisionValues[field.name];
      const savedStr = JSON.stringify(savedValue);
      const revisionStr = JSON.stringify(revisionValue);

      let status: "added" | "removed" | "changed" | "unchanged" = "unchanged";
      if (savedStr !== revisionStr) {
        if (
          savedValue === undefined ||
          savedValue === null ||
          savedValue === ""
        ) {
          status = "added";
        } else if (
          revisionValue === undefined ||
          revisionValue === null ||
          revisionValue === ""
        ) {
          status = "removed";
        } else {
          status = "changed";
        }
      }

      diffs.push({
        field: field.name,
        label: field.label || field.name,
        saved: savedValue,
        revision: revisionValue,
        status,
      });
    }

    return diffs;
  };

  // Conditional renders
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

  if (!documentData) {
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
        <div className="flex items-start justify-between px-4 pt-4 pb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-sm font-bold uppercase tracking-wide text-gray-900 truncate">
                {documentData._sys.basename}
              </h1>
              {isDirty && (
                <span
                  className="h-2 w-2 rounded-full bg-yellow-400 flex-shrink-0"
                  title="Unsaved changes"
                />
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-gray-500 font-mono">
              <span className="truncate">{documentData._sys.relativePath}</span>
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
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex-1 overflow-y-auto p-6 bg-gray-50"
      >
        {/* Validation Error Summary */}
        {Object.keys(errors).length > 0 && (
          <div className="bg-red-50 border-2 border-red-600 p-4 mb-6 rounded-lg">
            <h3 className="text-red-600 text-xs font-semibold uppercase tracking-widest mb-2">
              VALIDATION ERRORS
            </h3>
            <ul className="list-none pl-0 text-red-600 text-xs font-mono">
              {Object.entries(errors).map(([field, error]) => (
                <li key={field} className="mb-1">
                  • {field}: {(error as any)?.message || "Invalid value"}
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

        {/* All fields using Controller */}
        <div className="space-y-6">
          {collection?.fields?.map((field: Field) => {
            const plugin = getFieldPlugin(field.component || field.type);
            const fieldError = errors[field.name];

            return (
              <div key={field.name} data-field-name={field.name}>
                <Controller
                  name={field.name}
                  control={control}
                  render={({
                    field: controllerField,
                  }: {
                    field: ControllerRenderProps<FieldValues, string>;
                  }) => {
                    if (!plugin) {
                      // Fallback to basic text input
                      return (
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
                            value={controllerField.value ?? ""}
                            onChange={(e) =>
                              controllerField.onChange(e.target.value)
                            }
                            onBlur={controllerField.onBlur}
                            className="w-full px-3 py-2 border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none text-sm font-mono rounded transition-all"
                          />
                          {fieldError && (
                            <p className="text-red-600 text-xs mt-1 font-mono">
                              {(fieldError as any)?.message || "Invalid value"}
                            </p>
                          )}
                        </div>
                      );
                    }

                    // Use plugin component
                    const FieldComponent = plugin.Component;
                    return (
                      <>
                        <FieldComponent
                          field={field}
                          value={controllerField.value}
                          onChange={controllerField.onChange}
                          error={
                            fieldError
                              ? (fieldError as any)?.message || "Invalid value"
                              : undefined
                          }
                        />
                      </>
                    );
                  }}
                />
              </div>
            );
          })}
        </div>
      </form>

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
              type="button"
              className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors rounded"
              onClick={handleReset}
              disabled={isSubmitting || saveMutation.isPending}
            >
              DISCARD
            </button>
          )}
          <button
            type="submit"
            form="document-form"
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] disabled:opacity-50 disabled:cursor-not-allowed transition-colors rounded"
            onClick={handleSubmit(onSubmit)}
            disabled={!isDirty || isSubmitting || saveMutation.isPending}
            aria-label="Save document"
          >
            {isSubmitting || saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isSubmitting || saveMutation.isPending ? "SAVING..." : "SAVE"}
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
            className="bg-white w-full max-w-4xl max-h-[90vh] rounded-lg shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-gray-900">
                  Revision vs Saved
                </h2>
                <p className="text-xs text-gray-500 font-mono mt-1">
                  Showing changes from saved state to revision (
                  {formatRelativeTime(selectedRevision.timestamp)})
                </p>
              </div>
              <button
                className="px-2 py-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors rounded"
                onClick={() => setShowDiffView(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="font-mono text-sm">
                {getDiff(selectedRevision).map((diff) => {
                  if (diff.status === "unchanged") return null;

                  const formatValue = (val: any) => {
                    if (val === undefined || val === null || val === "")
                      return "(empty)";
                    if (typeof val === "object")
                      return JSON.stringify(val, null, 2);
                    return String(val);
                  };

                  const savedLines = formatValue(diff.saved).split("\n");
                  const revisionLines = formatValue(diff.revision).split("\n");

                  return (
                    <div key={diff.field} className="border-b border-gray-200">
                      {/* Field header */}
                      <div className="bg-gray-100 px-4 py-2 border-b border-gray-200">
                        <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                          {diff.label}
                        </span>
                        <span className="ml-2 text-xs text-gray-500">
                          {diff.status === "added" && "(added)"}
                          {diff.status === "removed" && "(removed)"}
                          {diff.status === "changed" && "(modified)"}
                        </span>
                      </div>

                      {/* Diff lines */}
                      <div className="divide-y divide-gray-100">
                        {/* Show removed lines (from saved - what will be replaced) */}
                        {(diff.status === "removed" ||
                          diff.status === "changed") &&
                          savedLines.map((line, i) => (
                            <div
                              key={`s-${i}`}
                              className="flex bg-red-50 text-red-900"
                            >
                              <span className="w-8 flex-shrink-0 text-center text-red-400 bg-red-100 select-none py-1">
                                -
                              </span>
                              <span className="flex-1 px-3 py-1 whitespace-pre-wrap break-words">
                                {line}
                              </span>
                            </div>
                          ))}

                        {/* Show added lines (from revision - what will be restored) */}
                        {(diff.status === "added" ||
                          diff.status === "changed") &&
                          revisionLines.map((line, i) => (
                            <div
                              key={`r-${i}`}
                              className="flex bg-green-50 text-green-900"
                            >
                              <span className="w-8 flex-shrink-0 text-center text-green-400 bg-green-100 select-none py-1">
                                +
                              </span>
                              <span className="flex-1 px-3 py-1 whitespace-pre-wrap break-words">
                                {line}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  );
                })}

                {/* Show message if no changes */}
                {getDiff(selectedRevision).every(
                  (d) => d.status === "unchanged",
                ) && (
                  <div className="p-8 text-center text-gray-500">
                    No differences found
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50">
              <button
                className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-200 transition-colors rounded"
                onClick={() => setShowDiffView(false)}
              >
                CLOSE
              </button>
              <button
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] transition-colors rounded"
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

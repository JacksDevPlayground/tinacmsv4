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
import {
  useTinaStore,
  PanelContextProvider,
  type TinaStore,
  type Revision,
  type NavigationSegment,
  type PanelState,
} from "tinacms";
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
  ChevronLeft,
  ChevronRight,
  Home,
} from "lucide-react";
import { request, gql } from "graphql-request";
import type { Field, ObjectField, ArrayField } from "@tinacms/core";
import { generateSchemaFromFields } from "../utils/validation";
import { FormBreadcrumbs } from "./FormBreadcrumbs";
import {
  computeJsonDiff,
  formatPrimitiveValue,
  normalizeValue,
  type DiffLine,
} from "../utils/jsonDiff";

// API URL from Vite env (set by CLI) or fallback
const API_URL =
  import.meta.env.TINA_GRAPHQL_URL || "http://localhost:4001/graphql";

// Auto-save delay in milliseconds
const AUTO_SAVE_DELAY = 2000;

/**
 * Recursively normalize data by parsing JSON strings to objects.
 * This handles the case where nested objects are stored as JSON strings
 * in the content files (e.g., YAML multiline strings containing JSON).
 *
 * Handles both:
 * - Object fields stored as JSON strings (e.g., seo: '{"metaTitle":"..."}'')
 * - Array items stored as JSON strings (e.g., gallery: ['{"caption":"..."}'])
 */
function normalizeFormData(data: unknown): unknown {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => {
      // Try to parse string items as JSON (for nested objects stored as JSON strings)
      if (typeof item === "string") {
        try {
          const parsed = JSON.parse(item);
          // Only convert if it's an object, not a primitive
          if (typeof parsed === "object" && parsed !== null) {
            return normalizeFormData(parsed);
          }
        } catch {
          // Not valid JSON, keep as string
        }
      }
      return normalizeFormData(item);
    });
  }

  if (typeof data === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(
      data as Record<string, unknown>,
    )) {
      // Try to parse string values as JSON objects (for object fields stored as JSON strings)
      if (typeof value === "string") {
        try {
          const parsed = JSON.parse(value);
          // Only convert if it's an object or array, not a primitive
          if (typeof parsed === "object" && parsed !== null) {
            result[key] = normalizeFormData(parsed);
            continue;
          }
        } catch {
          // Not valid JSON, keep as string
        }
      }
      result[key] = normalizeFormData(value);
    }
    return result;
  }

  return data;
}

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
 * Get error from nested RHF errors object by dot-notation path.
 * e.g., getErrorByPath(errors, "productDetails.productName")
 * traverses errors.productDetails.productName
 */
function getErrorByPath(
  errors: Record<string, any>,
  path: string,
): { message: string } | undefined {
  const segments = path.split(/\.|\[|\]/).filter(Boolean);
  let current: any = errors;

  for (const segment of segments) {
    if (current === null || current === undefined) return undefined;
    current = current[segment];
  }

  // Check if we found an error object (has message property)
  if (current && typeof current === "object" && "message" in current) {
    return current;
  }

  return undefined;
}

/**
 * Draft status indicator states
 */
type DraftStatus = "idle" | "pending" | "saving" | "saved" | "error";

/**
 * Extract nested errors for a field from the flat errors object.
 * For a field like "links", this will extract errors like:
 * - "links[0].text" -> { "[0].text": "Error message" }
 * - "links[1].url" -> { "[1].url": "Error message" }
 *
 * @param errors - The flat errors object from React Hook Form
 * @param fieldPath - The path to the parent field (e.g., "links" or "seo")
 * @returns Record of relative paths to error messages
 */
function extractNestedErrors(
  errors: Record<string, any>,
  fieldPath: string,
): Record<string, string> {
  const nestedErrors: Record<string, string> = {};
  const prefix = fieldPath + ".";
  const arrayPrefix = fieldPath + "[";

  for (const [path, error] of Object.entries(errors)) {
    let relativePath: string | null = null;

    if (path.startsWith(prefix)) {
      // Object field: "seo.metaTitle" -> "metaTitle"
      relativePath = path.slice(prefix.length);
    } else if (path.startsWith(arrayPrefix)) {
      // Array field: "links[0].text" -> "[0].text"
      relativePath = path.slice(fieldPath.length);
    }

    if (relativePath !== null && error) {
      const message =
        typeof error === "string" ? error : error?.message || "Invalid value";
      nestedErrors[relativePath] = message;
    }
  }

  return nestedErrors;
}

/**
 * Flatten React Hook Form nested errors into a flat object.
 * RHF stores errors as nested objects like { links: { 0: { text: { message: "..." } } } }
 * This converts them to flat paths like { "links[0].text": { message: "..." } }
 */
function flattenErrors(
  errors: Record<string, any>,
  prefix: string = "",
): Record<string, any> {
  const result: Record<string, any> = {};

  for (const [key, value] of Object.entries(errors)) {
    if (value === null || value === undefined) continue;

    // Check if this is an error object (has message property)
    if (value && typeof value === "object" && "message" in value) {
      const path = prefix ? `${prefix}.${key}` : key;
      result[path] = value;
    } else if (Array.isArray(value)) {
      // Array of errors (for array fields)
      value.forEach((item, index) => {
        if (item) {
          const arrayPath = prefix
            ? `${prefix}.${key}[${index}]`
            : `${key}[${index}]`;
          const nested = flattenErrors(item, arrayPath);
          Object.assign(result, nested);
        }
      });
    } else if (typeof value === "object") {
      // Check if it's an indexed object (array errors are sometimes stored as { 0: {...}, 1: {...} })
      const keys = Object.keys(value);
      const isArrayLike = keys.length > 0 && keys.every((k) => /^\d+$/.test(k));

      if (isArrayLike) {
        // Treat as array
        for (const [index, item] of Object.entries(value)) {
          if (item) {
            const arrayPath = prefix
              ? `${prefix}.${key}[${index}]`
              : `${key}[${index}]`;
            const nested = flattenErrors(
              item as Record<string, any>,
              arrayPath,
            );
            Object.assign(result, nested);
          }
        }
      } else {
        // Regular nested object
        const nestedPath = prefix ? `${prefix}.${key}` : key;
        const nested = flattenErrors(value, nestedPath);
        Object.assign(result, nested);
      }
    }
  }

  return result;
}

/**
 * Panel Content Component - Handles navigation within the side panel
 */
interface PanelContentProps {
  panelState: PanelState;
  getFieldPlugin: (name: string) => any;
  updatePanelValue: (value: Record<string, unknown>) => void;
  panelNavigateInto: (segment: NavigationSegment) => void;
  panelNavigateBack: () => void;
  panelNavigateToIndex: (index: number) => void;
  getPanelCurrentView: () => {
    field: ObjectField | null;
    value: Record<string, unknown>;
    path: NavigationSegment[];
  };
  closePanel: () => void;
  /** The root field name that opened this panel (e.g., "productDetails") */
  panelRootFieldName: string;
  /** Flattened errors from React Hook Form */
  flatErrors: Record<string, any>;
}

function PanelContent({
  panelState,
  getFieldPlugin,
  updatePanelValue,
  panelNavigateInto,
  panelNavigateBack,
  panelNavigateToIndex,
  getPanelCurrentView,
  closePanel,
  panelRootFieldName,
  flatErrors,
}: PanelContentProps) {
  // Get current view based on navigation path
  const {
    field: currentField,
    value: currentValue,
    path: navPath,
  } = getPanelCurrentView();

  if (!currentField) return null;

  // Build the full path for nested value updates
  const updateNestedValue = (fieldName: string, newFieldValue: unknown) => {
    // Start with root value
    let rootValue = { ...panelState.rootValue };

    if (navPath.length === 0) {
      // At root level, update directly
      rootValue[fieldName] = newFieldValue;
    } else {
      // Navigate to the nested location and update
      let current: any = rootValue;
      for (let i = 0; i < navPath.length; i++) {
        const segment = navPath[i]!;
        // Ensure we have an object at this level
        if (
          !current[segment.name] ||
          typeof current[segment.name] !== "object"
        ) {
          current[segment.name] = segment.index !== undefined ? [] : {};
        }

        if (i === navPath.length - 1) {
          // Last segment - update the field here
          if (segment.index !== undefined) {
            if (!Array.isArray(current[segment.name])) {
              current[segment.name] = [];
            }
            if (!current[segment.name][segment.index]) {
              current[segment.name][segment.index] = {};
            }
            current[segment.name][segment.index] = {
              ...current[segment.name][segment.index],
              [fieldName]: newFieldValue,
            };
          } else {
            current[segment.name] = {
              ...current[segment.name],
              [fieldName]: newFieldValue,
            };
          }
        } else {
          // Traverse deeper
          if (segment.index !== undefined) {
            if (!Array.isArray(current[segment.name])) {
              current[segment.name] = [];
            }
            if (!current[segment.name][segment.index]) {
              current[segment.name][segment.index] = {};
            }
            current = current[segment.name][segment.index];
          } else {
            current = current[segment.name];
          }
        }
      }
    }

    updatePanelValue(rootValue);
  };

  // Handle navigating into a nested object field
  const handleNavigateInto = (nestedField: Field) => {
    panelNavigateInto({
      name: nestedField.name,
      label: nestedField.label || nestedField.name,
      field: nestedField,
    });
  };

  // Get current title for header
  const currentTitle =
    navPath.length > 0
      ? navPath[navPath.length - 1]!.label
      : panelState.rootField?.label || panelState.rootField?.name || "Edit";

  return (
    <div className="fixed inset-0 bg-black/30 z-50" onClick={closePanel}>
      <div
        className="absolute right-0 top-0 bottom-0 w-[480px] max-w-full bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Panel Header with Breadcrumbs */}
        <div className="flex flex-col border-b border-gray-200 bg-gray-50">
          {/* Breadcrumb navigation */}
          {navPath.length > 0 && (
            <div className="flex items-center gap-1 px-4 pt-3 pb-1 text-xs">
              <button
                onClick={() => panelNavigateToIndex(-1)}
                className="flex items-center gap-1 text-gray-500 hover:text-gray-700 transition-colors"
              >
                <Home className="h-3 w-3" />
                <span>
                  {panelState.rootField?.label || panelState.rootField?.name}
                </span>
              </button>
              {navPath.map((segment, idx) => (
                <div key={idx} className="flex items-center gap-1">
                  <ChevronRight className="h-3 w-3 text-gray-400" />
                  <button
                    onClick={() => panelNavigateToIndex(idx)}
                    className={`hover:text-gray-700 transition-colors ${
                      idx === navPath.length - 1
                        ? "text-gray-900 font-medium"
                        : "text-gray-500"
                    }`}
                  >
                    {segment.label}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Header row */}
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              {navPath.length > 0 && (
                <button
                  onClick={panelNavigateBack}
                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-colors rounded"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-gray-900">
                  {currentTitle}
                </h2>
                {currentField.description && navPath.length === 0 && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    {currentField.description}
                  </p>
                )}
              </div>
            </div>
            <button
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-colors rounded"
              onClick={closePanel}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Panel Content - Nested Fields */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
          <PanelContextProvider>
            <div className="space-y-6">
              {(currentField.fields || []).map((nestedField: Field) => {
                const plugin = getFieldPlugin(
                  nestedField.component || nestedField.type,
                );

                // Build the full error path for this field
                // Start with the root field name (e.g., "productDetails")
                // Then add navigation path segments
                // Finally add the current field name
                let errorPath = panelRootFieldName;
                for (const segment of navPath) {
                  if (segment.index !== undefined) {
                    errorPath += `[${segment.index}].${segment.name}`;
                  } else {
                    errorPath += `.${segment.name}`;
                  }
                }
                errorPath += `.${nestedField.name}`;

                // Get error for this field from flatErrors
                const fieldError = flatErrors[errorPath];
                const fieldErrorMessage =
                  fieldError?.message ||
                  (fieldError ? "Invalid value" : undefined);

                // For container fields, extract nested errors
                const isContainerField =
                  nestedField.type === "object" || nestedField.type === "array";
                let nestedFieldErrors: Record<string, string> | undefined;
                if (isContainerField) {
                  nestedFieldErrors = {};
                  const prefix = errorPath + ".";
                  const arrayPrefix = errorPath + "[";
                  for (const [path, error] of Object.entries(flatErrors)) {
                    if (path.startsWith(prefix)) {
                      nestedFieldErrors[path.slice(prefix.length)] =
                        error?.message || "Invalid value";
                    } else if (path.startsWith(arrayPrefix)) {
                      nestedFieldErrors[path.slice(errorPath.length)] =
                        error?.message || "Invalid value";
                    }
                  }
                  if (Object.keys(nestedFieldErrors).length === 0) {
                    nestedFieldErrors = undefined;
                  }
                }
                const hasNestedErrors =
                  nestedFieldErrors &&
                  Object.keys(nestedFieldErrors).length > 0;

                // Get the field value, parsing JSON if needed
                let fieldValue = currentValue[nestedField.name];
                if (
                  typeof fieldValue === "string" &&
                  nestedField.type === "object"
                ) {
                  try {
                    fieldValue = JSON.parse(fieldValue);
                  } catch {
                    fieldValue = {};
                  }
                }

                const handleNestedChange = (newValue: unknown) => {
                  updateNestedValue(nestedField.name, newValue);
                };

                // For object fields, render a clickable card that navigates into it
                if (nestedField.type === "object") {
                  const objectField = nestedField as ObjectField;
                  const displayType = objectField.displayType || "window";

                  // For window/panel display types, show navigation card
                  if (displayType !== "flat") {
                    const objValue =
                      typeof fieldValue === "object" && fieldValue
                        ? (fieldValue as Record<string, unknown>)
                        : {};
                    const previewText = getObjectPreview(
                      objValue,
                      objectField.fields || [],
                    );

                    // Check if this nested object has any errors
                    const nestedObjectHasErrors =
                      hasNestedErrors || !!fieldErrorMessage;

                    return (
                      <div
                        key={nestedField.name}
                        data-field-name={nestedField.name}
                      >
                        <button
                          type="button"
                          onClick={() => handleNavigateInto(nestedField)}
                          className={`w-full text-left p-4 bg-white border-2 rounded hover:border-gray-300 hover:shadow-sm transition-all ${nestedObjectHasErrors ? "border-red-500" : "border-gray-200"}`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                                {nestedField.label || nestedField.name}
                                {nestedField.required && (
                                  <span className="text-red-600 ml-1">*</span>
                                )}
                              </span>
                              {previewText && (
                                <p className="text-sm text-gray-900 mt-1 truncate">
                                  {previewText}
                                </p>
                              )}
                              {nestedField.description && (
                                <p className="text-xs text-gray-500 mt-1">
                                  {nestedField.description}
                                </p>
                              )}
                            </div>
                            <ChevronRight className="h-5 w-5 text-gray-400 flex-shrink-0 ml-2" />
                          </div>
                        </button>
                        {nestedObjectHasErrors && (
                          <p className="text-red-600 text-xs font-mono mt-1">
                            Has validation errors
                          </p>
                        )}
                      </div>
                    );
                  }
                }

                if (!plugin) {
                  return (
                    <div
                      key={nestedField.name}
                      data-field-name={nestedField.name}
                      className="space-y-2"
                    >
                      <label className="block text-xs font-semibold uppercase tracking-wide text-gray-700">
                        {nestedField.label || nestedField.name}
                        {nestedField.required && (
                          <span className="text-red-600 ml-1">*</span>
                        )}
                      </label>
                      <input
                        type="text"
                        value={String(fieldValue ?? "")}
                        onChange={(e) => handleNestedChange(e.target.value)}
                        className={`w-full px-3 py-2 border focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none text-sm font-mono rounded transition-all ${fieldErrorMessage ? "border-red-500" : "border-gray-300"}`}
                      />
                      {fieldErrorMessage && (
                        <p className="text-red-600 text-xs font-mono">
                          {fieldErrorMessage}
                        </p>
                      )}
                    </div>
                  );
                }

                const FieldComponent = plugin.Component;
                return (
                  <div
                    key={nestedField.name}
                    data-field-name={nestedField.name}
                  >
                    <FieldComponent
                      field={nestedField}
                      value={fieldValue}
                      onChange={handleNestedChange}
                      error={
                        fieldErrorMessage ||
                        (hasNestedErrors ? "Has validation errors" : undefined)
                      }
                      fieldErrors={nestedFieldErrors}
                    />
                  </div>
                );
              })}
            </div>
          </PanelContextProvider>
        </div>

        {/* Panel Footer */}
        <div className="flex items-center justify-end p-4 border-t border-gray-200 bg-white">
          <button
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] transition-colors rounded"
            onClick={closePanel}
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Get a preview string from an object value
 */
function getObjectPreview(
  value: Record<string, unknown>,
  fields: Field[],
): string | null {
  if (!value || typeof value !== "object") return null;

  // Look for title/name fields first
  const titleField = fields.find(
    (f) => (f as any).isTitle || f.name === "title" || f.name === "name",
  );
  if (titleField && value[titleField.name]) {
    const val = value[titleField.name];
    if (typeof val === "string" && val.trim()) {
      return val.length > 50 ? val.slice(0, 50) + "..." : val;
    }
  }

  // Look for other string fields
  for (const field of fields) {
    const val = value[field.name];
    if (typeof val === "string" && val.trim()) {
      return val.length > 50 ? val.slice(0, 50) + "..." : val;
    }
  }

  return null;
}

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

  // Navigation store actions for nested form editing
  const navigationPath = useTinaStore(
    (state: TinaStore) => state.navigationPath,
  );
  const navigateToRoot = useTinaStore(
    (state: TinaStore) => state.navigateToRoot,
  );
  const navigateInto = useTinaStore((state: TinaStore) => state.navigateInto);
  const getFieldPath = useTinaStore((state: TinaStore) => state.getFieldPath);
  const setScrollContainerRef = useTinaStore(
    (state: TinaStore) => state.setScrollContainerRef,
  );
  const pendingScrollRestore = useTinaStore(
    (state: TinaStore) => state.pendingScrollRestore,
  );
  const clearPendingScrollRestore = useTinaStore(
    (state: TinaStore) => state.clearPendingScrollRestore,
  );

  // Panel state for side sheet editing
  const panelState = useTinaStore((state: TinaStore) => state.panelState);
  const closePanel = useTinaStore((state: TinaStore) => state.closePanel);
  const updatePanelValue = useTinaStore(
    (state: TinaStore) => state.updatePanelValue,
  );
  const panelNavigateInto = useTinaStore(
    (state: TinaStore) => state.panelNavigateInto,
  );
  const panelNavigateBack = useTinaStore(
    (state: TinaStore) => state.panelNavigateBack,
  );
  const panelNavigateToIndex = useTinaStore(
    (state: TinaStore) => state.panelNavigateToIndex,
  );
  const getPanelCurrentView = useTinaStore(
    (state: TinaStore) => state.getPanelCurrentView,
  );

  // Ref for the scrollable form container
  const scrollContainerRef = useRef<HTMLFormElement>(null);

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

      // Fragment for recursive field structure (5 levels deep for complex nested objects)
      const query = gql`
        fragment FieldFragment on CollectionField {
          name
          type
          label
          description
          required
          component
          options {
            label
            value
          }
          collections
          displayType
          addLabel
        }

        query GetCollection($name: String!) {
          collection(name: $name) {
            name
            label
            fields {
              ...FieldFragment
              fields {
                ...FieldFragment
                fields {
                  ...FieldFragment
                  fields {
                    ...FieldFragment
                    fields {
                      ...FieldFragment
                    }
                    itemField {
                      ...FieldFragment
                    }
                  }
                  itemField {
                    ...FieldFragment
                    fields {
                      ...FieldFragment
                    }
                    itemField {
                      ...FieldFragment
                    }
                  }
                }
                itemField {
                  ...FieldFragment
                  fields {
                    ...FieldFragment
                    fields {
                      ...FieldFragment
                    }
                    itemField {
                      ...FieldFragment
                    }
                  }
                  itemField {
                    ...FieldFragment
                  }
                }
              }
              itemField {
                ...FieldFragment
                fields {
                  ...FieldFragment
                  fields {
                    ...FieldFragment
                    fields {
                      ...FieldFragment
                    }
                    itemField {
                      ...FieldFragment
                    }
                  }
                  itemField {
                    ...FieldFragment
                    fields {
                      ...FieldFragment
                    }
                  }
                }
                itemField {
                  ...FieldFragment
                  fields {
                    ...FieldFragment
                  }
                  itemField {
                    ...FieldFragment
                  }
                }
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
    const schema = generateSchemaFromFields(collection.fields);
    return schema;
  }, [collection?.fields]);

  // Create a stable resolver that uses the current schema
  // React Hook Form doesn't re-evaluate the resolver prop after initial render,
  // so we create a wrapper resolver that always uses the latest schema
  const dynamicResolver = useCallback(
    async (values: Record<string, any>, context: any, options: any) => {
      if (!validationSchema) {
        // No schema yet, allow submission
        return { values, errors: {} };
      }

      // Use zodResolver with the current schema
      const resolver = zodResolver(validationSchema);
      const result = await resolver(values, context, options);

      // IMPORTANT: Return the ORIGINAL values, not the transformed values from Zod
      // The preprocess transforms are only for validation purposes (parsing JSON strings)
      // We want to save the original form values to preserve the data structure
      if (Object.keys(result.errors).length === 0) {
        return { values, errors: {} };
      }

      return result;
    },
    [validationSchema],
  );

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
      // For object and rich-text fields, we just include the field name
      // The GraphQL server should handle returning the proper structure
      const fieldNames = collection.fields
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

  // Extract initial values from document (exclude _sys) and normalize JSON strings
  const initialValues = useMemo(() => {
    if (!documentData) return {};
    const { _sys, ...fields } = documentData;
    // Normalize the data to convert JSON strings in arrays to proper objects
    return normalizeFormData(fields) as Record<string, unknown>;
  }, [documentData]);

  // Compute which fields to render based on navigation path
  // When navigated into an object/array item, we render only its nested fields
  const { currentFields, currentValuePath } = useMemo(() => {
    if (!collection?.fields || navigationPath.length === 0) {
      // At root level, show all collection fields
      return {
        currentFields: collection?.fields || [],
        currentValuePath: "",
      };
    }

    // Build the value path and find the current fields
    let fields: Field[] = collection.fields;
    const pathParts: string[] = [];

    for (const segment of navigationPath) {
      // Find the field in the current fields array
      const field = fields.find((f) => f.name === segment.name);
      if (!field) {
        // Field not found, return to root
        return {
          currentFields: collection.fields,
          currentValuePath: "",
        };
      }

      // Build path part
      if (segment.index !== undefined) {
        pathParts.push(`${segment.name}[${segment.index}]`);
      } else {
        pathParts.push(segment.name);
      }

      // Get nested fields based on field type
      if (field.type === "object") {
        const objectField = field as ObjectField;
        fields = objectField.fields || [];
      } else if (field.type === "array") {
        const arrayField = field as ArrayField;
        const itemField = arrayField.itemField;
        if (itemField && itemField.type === "object") {
          const objectItemField = itemField as ObjectField;
          fields = objectItemField.fields || [];
        } else if (itemField) {
          // Array of primitives - show single item field
          fields = [itemField];
        } else {
          fields = [];
        }
      } else {
        // Not a nested field type
        fields = [];
      }
    }

    return {
      currentFields: fields,
      currentValuePath: pathParts.join("."),
    };
  }, [collection?.fields, navigationPath]);

  // Initialize React Hook Form
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
    getValues,
    setValue,
    setFocus,
  } = useForm({
    resolver: dynamicResolver,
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

  // Reset navigation when document changes
  useEffect(() => {
    // Clear navigation path when switching documents
    navigateToRoot();
  }, [selectedCollection, selectedDocument, navigateToRoot]);

  // Register scroll container ref with the navigation store
  useEffect(() => {
    setScrollContainerRef(scrollContainerRef as React.RefObject<HTMLElement>);
    return () => {
      setScrollContainerRef(null);
    };
  }, [setScrollContainerRef]);

  // Restore scroll position when navigating back
  useEffect(() => {
    if (pendingScrollRestore !== undefined && scrollContainerRef.current) {
      // Use requestAnimationFrame to ensure the DOM has updated
      requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = pendingScrollRestore;
        }
        clearPendingScrollRestore();
      });
    }
  }, [pendingScrollRestore, clearPendingScrollRestore]);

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
          // Move cursor to end of text (for text-based input/textarea only)
          // setSelectionRange doesn't work on date, datetime-local, time, color, etc.
          if (
            targetInput.tagName === "INPUT" ||
            targetInput.tagName === "TEXTAREA"
          ) {
            const inputEl = targetInput as
              | HTMLInputElement
              | HTMLTextAreaElement;
            const inputType = (inputEl as HTMLInputElement).type?.toLowerCase();
            const supportsSelection =
              !inputType ||
              ["text", "search", "url", "tel", "password"].includes(inputType);

            if (supportsSelection) {
              const len = inputEl.value.length;
              inputEl.setSelectionRange(len, len);
            }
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

  // Parse an error path into segments
  // e.g., "links[0].text" -> ["links", 0, "text"]
  // e.g., "seo.metaTitle" -> ["seo", "metaTitle"]
  // e.g., "settings.display.colors.primary" -> ["settings", "display", "colors", "primary"]
  const parseErrorPath = (path: string): (string | number)[] => {
    const segments: (string | number)[] = [];
    const regex = /([^.\[\]]+)|\[(\d+)\]/g;
    let match;
    while ((match = regex.exec(path)) !== null) {
      if (match[1] !== undefined) {
        segments.push(match[1]);
      } else if (match[2] !== undefined) {
        segments.push(parseInt(match[2], 10));
      }
    }
    return segments;
  };

  // Format an error path for user-friendly display
  // e.g., "links[0].text" with fields -> "Links > Item 1 > Text"
  const formatErrorPathForDisplay = useCallback(
    (path: string): string => {
      const fields = collection?.fields;
      if (!fields) return path;

      const segments = parseErrorPath(path);
      const parts: string[] = [];
      let currentFields = fields;

      for (const segment of segments) {
        if (typeof segment === "number") {
          parts.push(`Item ${segment + 1}`);
        } else {
          const field = currentFields.find((f: Field) => f.name === segment);
          if (field) {
            parts.push(field.label || field.name);
            // Update currentFields for nested navigation
            if (field.type === "object") {
              currentFields = (field as ObjectField).fields || [];
            } else if (field.type === "array") {
              const itemField = (field as ArrayField).itemField;
              if (itemField?.type === "object") {
                currentFields = (itemField as ObjectField).fields || [];
              }
            }
          } else {
            parts.push(segment);
          }
        }
      }

      return parts.join(" > ");
    },
    [collection?.fields],
  );

  // Find a field definition by name from a list of fields
  const findFieldByName = (
    fields: Field[],
    name: string,
  ): Field | undefined => {
    return fields.find((f) => f.name === name);
  };

  // Navigate to a nested field with validation error
  // Handles different display types: window, panel, flat
  // Properly navigates into array items and expands collapsed items
  const navigateToErrorField = useCallback(
    (errorPath: string) => {
      const fields = collection?.fields;
      if (!fields) return;

      const segments = parseErrorPath(errorPath);
      if (segments.length === 0) return;

      // First, navigate to root to clear any existing navigation
      navigateToRoot();

      // Helper to focus on a field after navigation/scrolling
      // Uses both DOM scrolling and React Hook Form's setFocus
      const focusOnField = (
        fieldName: string | number,
        delay: number = 100,
      ) => {
        setTimeout(() => {
          // First try to scroll the field into view
          const fieldWrapper = document.querySelector(
            `[data-field-name="${fieldName}"]`,
          );
          if (fieldWrapper) {
            fieldWrapper.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }
          // Use React Hook Form's setFocus which handles nested paths
          // errorPath is the full path like "productDetails.productName"
          setTimeout(() => {
            try {
              setFocus(errorPath as any);
            } catch {
              // Fallback to DOM focus if setFocus fails
              if (fieldWrapper) {
                const input = fieldWrapper.querySelector(
                  'input, textarea, select, [contenteditable="true"]',
                ) as HTMLElement | null;
                if (input) {
                  input.focus();
                }
              }
            }
          }, 200);
        }, delay);
      };

      // Helper to find and focus on a nested field within a container
      const focusNestedField = (
        container: Element,
        targetFieldName: string | number,
        delay: number = 0,
      ) => {
        setTimeout(() => {
          const nestedField = container.querySelector(
            `[data-field-name="${targetFieldName}"]`,
          );
          if (nestedField) {
            nestedField.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
            const input = nestedField.querySelector(
              'input, textarea, select, [contenteditable="true"]',
            ) as HTMLElement | null;
            if (input) {
              setTimeout(() => input.focus(), 300);
            }
          }
        }, delay);
      };

      // For fields at root level, just try to focus
      if (segments.length === 1) {
        const fieldName = segments[0] as string;
        focusOnField(fieldName);
        return;
      }

      // Analyze the path to determine the best navigation strategy
      // We need to find the first object/array field and check its displayType
      let currentFields = fields;
      let currentField: Field | undefined;
      const firstFieldName = segments[0] as string;
      currentField = findFieldByName(currentFields, firstFieldName);

      if (!currentField) {
        // Field not found, just try to focus on root
        focusOnField(firstFieldName);
        return;
      }

      // Get displayType for the first nested container (object or array)
      const displayType = (currentField as any).displayType || "window";
      const isArrayField = currentField.type === "array";

      // For flat display, fields are visible inline
      if (displayType === "flat") {
        setTimeout(() => {
          const containerWrapper = document.querySelector(
            `[data-field-name="${firstFieldName}"]`,
          );
          if (!containerWrapper) return;

          // Handle flat array with index
          if (isArrayField && typeof segments[1] === "number") {
            const itemIndex = segments[1];
            const targetFieldName = segments[segments.length - 1];

            // Find the array item
            const arrayItem = containerWrapper.querySelector(
              `[data-array-item="${itemIndex}"]`,
            );
            if (arrayItem) {
              // Check if item is collapsed by looking for ChevronRight icon
              // ChevronRight = collapsed, ChevronDown = expanded
              // The expand button contains an SVG with a path - ChevronRight points right, ChevronDown points down
              const buttons = arrayItem.querySelectorAll("button");
              let isCollapsed = false;
              let expandButton: HTMLButtonElement | null = null;

              // Find the expand/collapse button (it's typically the one with chevron icons)
              for (const button of buttons) {
                const svg = button.querySelector("svg");
                if (svg) {
                  // Check the SVG's children to determine if it's a chevron
                  // ChevronRight has a specific path, as does ChevronDown
                  // Simpler check: if the button is in the card header area
                  const isInHeader = button.closest(
                    '[style*="cardHeader"], [style*="backgroundColor: #f9fafb"]',
                  );
                  if (isInHeader) {
                    expandButton = button as HTMLButtonElement;
                    // Check if collapsed by looking at polyline/path attributes
                    // ChevronRight's polyline is "9 18 15 12 9 6" (pointing right)
                    // ChevronDown's polyline is "6 9 12 15 18 9" (pointing down)
                    const polyline = svg.querySelector("polyline");
                    if (polyline) {
                      const points = polyline.getAttribute("points") || "";
                      // ChevronRight typically has points like "9 18 15 12 9 6"
                      // ChevronDown typically has points like "6 9 12 15 18 9"
                      isCollapsed =
                        points.includes("9 18") || points.includes("9,18");
                    }
                    break;
                  }
                }
              }

              // Only click to expand if the item is collapsed
              if (expandButton && isCollapsed) {
                expandButton.click();
              }

              // Wait for expansion animation (if needed), then focus on the target field
              setTimeout(
                () => {
                  if (typeof targetFieldName === "string") {
                    focusNestedField(arrayItem, targetFieldName, 0);
                  }
                },
                isCollapsed ? 200 : 50,
              );
            }
          } else {
            // Handle flat object (no array index)
            const targetFieldName = segments[segments.length - 1];
            if (typeof targetFieldName === "string") {
              focusNestedField(containerWrapper, targetFieldName, 0);
            }
          }
        }, 150);
        return;
      }

      // For panel display, click the panel trigger
      if (displayType === "panel") {
        setTimeout(() => {
          const fieldWrapper = document.querySelector(
            `[data-field-name="${firstFieldName}"]`,
          );
          if (!fieldWrapper) return;

          // Handle panel array with index
          if (isArrayField && typeof segments[1] === "number") {
            const itemIndex = segments[1];
            // Find the specific array item and click its panel button
            const arrayItem = fieldWrapper.querySelector(
              `[data-array-item="${itemIndex}"]`,
            );
            if (arrayItem) {
              const panelButton = arrayItem.querySelector(
                "button",
              ) as HTMLButtonElement | null;
              if (panelButton) {
                panelButton.click();
                // After panel opens, focus on target field
                const targetFieldName = segments[segments.length - 1];
                setTimeout(() => {
                  if (typeof targetFieldName === "string") {
                    const nestedField = document.querySelector(
                      `[data-field-name="${targetFieldName}"]`,
                    );
                    if (nestedField) {
                      nestedField.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                      const input = nestedField.querySelector(
                        'input, textarea, select, [contenteditable="true"]',
                      ) as HTMLElement | null;
                      if (input) {
                        setTimeout(() => input.focus(), 300);
                      }
                    }
                  }
                }, 300);
              }
            }
          } else {
            // Handle panel object (no array index)
            const panelButton = fieldWrapper.querySelector(
              "button",
            ) as HTMLButtonElement | null;
            if (panelButton) {
              panelButton.click();
              const targetFieldName = segments[segments.length - 1];
              setTimeout(() => {
                if (typeof targetFieldName === "string") {
                  const nestedField = document.querySelector(
                    `[data-field-name="${targetFieldName}"]`,
                  );
                  if (nestedField) {
                    nestedField.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                    const input = nestedField.querySelector(
                      'input, textarea, select, [contenteditable="true"]',
                    ) as HTMLElement | null;
                    if (input) {
                      setTimeout(() => input.focus(), 300);
                    }
                  }
                }
              }, 300);
            }
          }
        }, 150);
        return;
      }

      // For window display (default), use navigateInto to drill down
      // Build navigation segments for each level except the last one (the target field)
      const navigationSegments: {
        name: string;
        label: string;
        field: Field;
        index?: number;
      }[] = [];

      currentFields = fields;
      for (let i = 0; i < segments.length - 1; i++) {
        const segment = segments[i];
        const nextSegment = segments[i + 1];

        if (typeof segment === "string") {
          currentField = findFieldByName(currentFields, segment);
          if (!currentField) break;

          if (typeof nextSegment === "number") {
            // Array field with index - navigate INTO the array item
            if (currentField.type === "array") {
              const arrayField = currentField as ArrayField;
              navigationSegments.push({
                name: currentField.name,
                label: `${currentField.label || currentField.name} [${nextSegment + 1}]`,
                field: currentField,
                index: nextSegment,
              });
              if (arrayField.itemField?.type === "object") {
                const objectItemField = arrayField.itemField as ObjectField;
                currentFields = objectItemField.fields || [];
              }
              i++; // Skip the array index segment since we included it
            }
          } else {
            // Object field - navigate into it
            if (currentField.type === "object") {
              const objectField = currentField as ObjectField;
              navigationSegments.push({
                name: currentField.name,
                label: currentField.label || currentField.name,
                field: currentField,
              });
              currentFields = objectField.fields || [];
            }
          }
        }
      }

      // Navigate into each segment sequentially, then focus on the target field
      if (navigationSegments.length > 0) {
        const navigateSequentially = (index: number) => {
          if (index >= navigationSegments.length) {
            // After all navigation completes, focus on the target field
            const lastSegment = segments[segments.length - 1];
            if (lastSegment !== undefined) {
              // Use longer delay to ensure React has re-rendered after navigation
              focusOnField(lastSegment, 300);
            }
            return;
          }

          const seg = navigationSegments[index]!;
          navigateInto(seg);
          // Allow time for the view to render before continuing
          setTimeout(() => navigateSequentially(index + 1), 300);
        };

        // Start navigation after root navigation completes
        setTimeout(() => navigateSequentially(0), 200);
      } else {
        // No navigation needed (shouldn't happen with segments.length > 1)
        const rootFieldName = segments[0] as string;
        focusOnField(rootFieldName);
      }
    },
    [collection?.fields, navigateToRoot, navigateInto, setFocus],
  );

  // Focus on the first field with an error
  // Flattens nested errors to get full paths like "productDetails.productName"
  const focusOnFirstError = useCallback(
    (fieldErrors: Record<string, any>) => {
      // Flatten the nested error structure to get full paths
      const flatErrors = flattenErrors(fieldErrors);
      const errorPaths = Object.keys(flatErrors);
      if (errorPaths.length === 0) return;

      const firstErrorPath = errorPaths[0]!;

      // Use the navigation-based approach to drill into nested fields
      navigateToErrorField(firstErrorPath);
    },
    [navigateToErrorField],
  );

  // Handle validation errors on submit
  const onValidationError = useCallback(
    (fieldErrors: Record<string, any>) => {
      focusOnFirstError(fieldErrors);
    },
    [focusOnFirstError],
  );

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

  // Get granular diff lines for a revision using the JSON diff utility
  const getGranularDiff = (revision: Revision): DiffLine[] => {
    const revisionValues = normalizeValue(revision.values) as Record<
      string,
      unknown
    >;
    const savedValues = normalizeValue(initialValues) as Record<
      string,
      unknown
    >;

    // Compare saved (old) values with revision (new) values
    // This shows: "if you restore this revision, what changes from saved state?"
    return computeJsonDiff(savedValues, revisionValues);
  };

  // Group diff lines by top-level field for organized display
  const getGroupedDiff = (revision: Revision) => {
    const diffLines = getGranularDiff(revision);
    const fields = collection?.fields || [];

    // Group by top-level field name
    const grouped: Map<string, { field: Field; lines: DiffLine[] }> = new Map();

    for (const line of diffLines) {
      // Extract top-level field name from path
      const topLevelName = line.path.split(".")[0]?.split("[")[0] || line.path;

      if (!grouped.has(topLevelName)) {
        const field = fields.find((f: Field) => f.name === topLevelName);
        if (field) {
          grouped.set(topLevelName, { field, lines: [] });
        } else {
          // Field not found in schema, create a placeholder
          grouped.set(topLevelName, {
            field: {
              name: topLevelName,
              type: "string",
              label: topLevelName,
            } as Field,
            lines: [],
          });
        }
      }

      grouped.get(topLevelName)!.lines.push(line);
    }

    return grouped;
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

      {/* Breadcrumb Navigation for nested editing */}
      <FormBreadcrumbs rootLabel={documentData._sys.basename} />

      {/* Form Content */}
      <form
        ref={scrollContainerRef}
        onSubmit={handleSubmit(onSubmit, onValidationError)}
        className="flex-1 overflow-y-auto p-6 bg-gray-50"
      >
        {/* Validation Error Summary */}
        {Object.keys(errors).length > 0 &&
          (() => {
            const flatErrors = flattenErrors(errors);
            const errorEntries = Object.entries(flatErrors);
            return (
              <div className="bg-red-50 border-2 border-red-600 p-4 mb-6 rounded-lg">
                <h3 className="text-red-600 text-xs font-semibold uppercase tracking-widest mb-2">
                  VALIDATION ERRORS ({errorEntries.length})
                </h3>
                <ul className="list-none pl-0 text-red-600 text-xs font-mono">
                  {errorEntries.map(([errorPath, error]) => (
                    <li key={errorPath} className="mb-1">
                      <button
                        type="button"
                        onClick={() => navigateToErrorField(errorPath)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        • {formatErrorPathForDisplay(errorPath)}:{" "}
                        {(error as any)?.message || "Invalid value"}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}

        {/* No fields message */}
        {currentFields.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 bg-white rounded-lg border border-gray-200 shadow-sm">
            <p className="text-sm font-semibold text-gray-900 mb-1">
              No fields defined
            </p>
            <p className="text-xs text-gray-500">
              {navigationPath.length > 0
                ? "This object doesn't have any nested fields"
                : "This collection doesn't have any fields defined"}
            </p>
          </div>
        )}

        {/* Fields using Controller - renders currentFields based on navigation */}
        <div className="space-y-6">
          {currentFields.map((field: Field) => {
            const plugin = getFieldPlugin(field.component || field.type);
            // Build the full field path for react-hook-form
            const fieldPath = currentValuePath
              ? `${currentValuePath}.${field.name}`
              : field.name;

            // Try to get field error from flattened errors first, then from nested path
            const flatErrors = flattenErrors(errors);
            const fieldError =
              flatErrors[fieldPath] || getErrorByPath(errors, fieldPath);

            // For object/array fields, extract nested errors
            const isContainerField =
              field.type === "object" || field.type === "array";
            const nestedErrors = isContainerField
              ? extractNestedErrors(flatErrors, fieldPath)
              : undefined;

            // Check if there are any nested errors (for showing red border on container)
            const hasNestedErrors =
              nestedErrors && Object.keys(nestedErrors).length > 0;

            return (
              <div key={field.name} data-field-name={field.name}>
                <Controller
                  name={fieldPath}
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
                              : hasNestedErrors
                                ? "Has validation errors"
                                : undefined
                          }
                          fieldErrors={nestedErrors}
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
            onClick={handleSubmit(onSubmit, onValidationError)}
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
                <div className="flex items-center gap-4 mt-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center justify-center w-4 h-4 bg-red-100 text-red-500 rounded text-[10px] font-bold">
                      -
                    </span>
                    <span className="text-gray-600">
                      Current (will be replaced)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center justify-center w-4 h-4 bg-green-100 text-green-500 rounded text-[10px] font-bold">
                      +
                    </span>
                    <span className="text-gray-600">
                      Revision (will be restored)
                    </span>
                  </div>
                </div>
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
                {(() => {
                  const groupedDiff = getGroupedDiff(selectedRevision);
                  const hasChanges = groupedDiff.size > 0;

                  if (!hasChanges) {
                    return (
                      <div className="p-8 text-center text-gray-500">
                        No differences found
                      </div>
                    );
                  }

                  return Array.from(groupedDiff.entries()).map(
                    ([fieldName, { field, lines }]) => (
                      <div key={fieldName} className="border-b border-gray-200">
                        {/* Field header */}
                        <div className="bg-gray-100 px-4 py-2 border-b border-gray-200">
                          <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                            {field.label || field.name}
                          </span>
                          <span className="ml-2 text-xs text-gray-500">
                            ({lines.filter((l) => !l.isStructural).length}{" "}
                            change
                            {lines.filter((l) => !l.isStructural).length !== 1
                              ? "s"
                              : ""}
                            )
                          </span>
                        </div>

                        {/* Granular diff lines */}
                        <div className="divide-y divide-gray-100">
                          {lines.map((line, idx) => {
                            // Skip structural lines (brackets) for cleaner view
                            if (line.isStructural) {
                              // Show structural context for arrays/objects
                              const indent = "  ".repeat(line.depth);
                              const bracket = line.isOpening
                                ? line.key.startsWith("[")
                                  ? "["
                                  : "{"
                                : line.key;

                              // Only show structural lines for added/removed whole objects
                              if (
                                line.type === "added" ||
                                line.type === "removed"
                              ) {
                                const bgClass =
                                  line.type === "added"
                                    ? "bg-green-50 text-green-800"
                                    : "bg-red-50 text-red-800";
                                const gutterClass =
                                  line.type === "added"
                                    ? "bg-green-100 text-green-500"
                                    : "bg-red-100 text-red-500";
                                const sign = line.type === "added" ? "+" : "-";

                                return (
                                  <div key={idx} className={`flex ${bgClass}`}>
                                    <span
                                      className={`w-8 flex-shrink-0 text-center ${gutterClass} select-none py-1`}
                                    >
                                      {sign}
                                    </span>
                                    <span className="flex-1 px-3 py-1 whitespace-pre">
                                      {indent}
                                      {line.key}
                                      {line.isOpening
                                        ? line.key.startsWith("[")
                                          ? ""
                                          : ""
                                        : ""}
                                    </span>
                                  </div>
                                );
                              }
                              return null;
                            }

                            // Get indentation based on depth
                            const indent = "  ".repeat(
                              Math.max(0, line.depth - 1),
                            );
                            const displayKey = line.key.replace(/^\[|\]$/g, ""); // Clean up array index brackets

                            // Render based on diff type
                            if (line.type === "changed") {
                              // Show both old and new values
                              return (
                                <div key={idx}>
                                  {/* Old value (removed) */}
                                  <div className="flex bg-red-50 text-red-900">
                                    <span className="w-8 flex-shrink-0 text-center text-red-400 bg-red-100 select-none py-1">
                                      -
                                    </span>
                                    <span className="flex-1 px-3 py-1 whitespace-pre-wrap break-words">
                                      {indent}
                                      <span className="text-red-700 font-medium">
                                        {displayKey}
                                      </span>
                                      : {formatPrimitiveValue(line.oldValue)}
                                    </span>
                                  </div>
                                  {/* New value (added) */}
                                  <div className="flex bg-green-50 text-green-900">
                                    <span className="w-8 flex-shrink-0 text-center text-green-400 bg-green-100 select-none py-1">
                                      +
                                    </span>
                                    <span className="flex-1 px-3 py-1 whitespace-pre-wrap break-words">
                                      {indent}
                                      <span className="text-green-700 font-medium">
                                        {displayKey}
                                      </span>
                                      : {formatPrimitiveValue(line.newValue)}
                                    </span>
                                  </div>
                                </div>
                              );
                            }

                            if (line.type === "added") {
                              return (
                                <div
                                  key={idx}
                                  className="flex bg-green-50 text-green-900"
                                >
                                  <span className="w-8 flex-shrink-0 text-center text-green-400 bg-green-100 select-none py-1">
                                    +
                                  </span>
                                  <span className="flex-1 px-3 py-1 whitespace-pre-wrap break-words">
                                    {indent}
                                    <span className="text-green-700 font-medium">
                                      {displayKey}
                                    </span>
                                    : {formatPrimitiveValue(line.newValue)}
                                  </span>
                                </div>
                              );
                            }

                            if (line.type === "removed") {
                              return (
                                <div
                                  key={idx}
                                  className="flex bg-red-50 text-red-900"
                                >
                                  <span className="w-8 flex-shrink-0 text-center text-red-400 bg-red-100 select-none py-1">
                                    -
                                  </span>
                                  <span className="flex-1 px-3 py-1 whitespace-pre-wrap break-words">
                                    {indent}
                                    <span className="text-red-700 font-medium">
                                      {displayKey}
                                    </span>
                                    : {formatPrimitiveValue(line.oldValue)}
                                  </span>
                                </div>
                              );
                            }

                            return null;
                          })}
                        </div>
                      </div>
                    ),
                  );
                })()}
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

      {/* Side Panel Sheet for Object Editing */}
      {panelState.isOpen && panelState.rootField && (
        <PanelContent
          panelState={panelState}
          getFieldPlugin={getFieldPlugin}
          updatePanelValue={updatePanelValue}
          panelNavigateInto={panelNavigateInto}
          panelNavigateBack={panelNavigateBack}
          panelNavigateToIndex={panelNavigateToIndex}
          getPanelCurrentView={getPanelCurrentView}
          closePanel={closePanel}
          panelRootFieldName={panelState.rootField.name}
          flatErrors={flattenErrors(errors)}
        />
      )}
    </div>
  );
}

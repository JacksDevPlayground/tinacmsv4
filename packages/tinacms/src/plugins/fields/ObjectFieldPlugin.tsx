import { defineFieldPlugin } from "@tinacms/core";
import type { Field, ObjectField, ObjectDisplayType } from "@tinacms/core";
import React, { useCallback, useMemo } from "react";
import { useTinaStore } from "../../store";
import { usePanelNavigation } from "../../hooks/usePanelContext";
import { ChevronRight, PanelRightOpen } from "lucide-react";

/**
 * ObjectFieldPlugin - Brutalist Design
 *
 * Features:
 * - Three display modes: window (navigate in), flat (inline), panel (side sheet)
 * - Renders nested fields based on object field definition
 * - Uses registered field plugins for each nested field
 * - Maintains proper data structure
 * - Uses navigation store for drill-down editing
 * - Panel-aware: uses panel navigation when inside a panel
 */
export const ObjectFieldPlugin = defineFieldPlugin<Record<string, unknown>>({
  name: "object",
  Component: ({ field, value, onChange, error, fieldErrors, disabled }) => {
    const getFieldPlugin = useTinaStore((state) => state.getFieldPlugin);

    // Use panel-aware navigation - automatically uses panel navigation when inside a panel
    const { navigateInto, openPanel } = usePanelNavigation();

    // Get the object field definition with nested fields
    const objectField = field as ObjectField;
    const nestedFields = objectField.fields || [];
    const displayType: ObjectDisplayType = objectField.displayType || "window";

    // Parse value if it's a JSON string (from GraphQL)
    const objectValue = useMemo(() => {
      if (!value) return {};
      if (typeof value === "string") {
        try {
          return JSON.parse(value);
        } catch {
          return {};
        }
      }
      return value as Record<string, unknown>;
    }, [value]);

    // Handle nested field changes
    const handleFieldChange = useCallback(
      (fieldName: string, fieldValue: unknown) => {
        const newValue = {
          ...objectValue,
          [fieldName]: fieldValue,
        };
        onChange(newValue);
      },
      [objectValue, onChange],
    );

    // Get a preview string of the object value
    const getPreviewText = (): string | undefined => {
      // Try to find a title-like field
      const titleField = nestedFields.find(
        (f) => (f as any).isTitle || f.name === "title" || f.name === "name",
      );
      if (titleField && objectValue[titleField.name]) {
        return String(objectValue[titleField.name]);
      }
      // Fallback to first non-empty string value
      for (const nestedField of nestedFields) {
        const val = objectValue[nestedField.name];
        if (typeof val === "string" && val.trim()) {
          return val.length > 40 ? val.slice(0, 40) + "..." : val;
        }
      }
      // No meaningful preview available
      return undefined;
    };

    // Handle navigation into object (for window display type)
    const handleNavigateInto = () => {
      if (disabled) return;
      navigateInto({
        name: field.name,
        label: field.label || field.name,
        field: field,
        preview: getPreviewText(),
      });
    };

    // Handle opening the side panel (for panel display type)
    const handleOpenPanel = useCallback(() => {
      if (disabled) return;
      openPanel(objectField, field.name, objectValue, onChange);
    }, [disabled, openPanel, objectField, field.name, objectValue, onChange]);

    // Render the nested fields (for flat display)
    const renderNestedFields = () => {
      return nestedFields.map((nestedField: Field) => {
        const plugin = getFieldPlugin(
          nestedField.component || nestedField.type,
        );
        const fieldValue = objectValue[nestedField.name];

        // Get error for this nested field from fieldErrors
        // fieldErrors has paths like "title" or "nested.field"
        const nestedFieldError = fieldErrors?.[nestedField.name];

        // For container fields, extract their nested errors
        const isContainerField =
          nestedField.type === "object" || nestedField.type === "array";
        let nestedFieldErrors: Record<string, string> | undefined;
        if (isContainerField && fieldErrors) {
          nestedFieldErrors = {};
          const prefix = nestedField.name + ".";
          const arrayPrefix = nestedField.name + "[";
          for (const [path, errorMsg] of Object.entries(fieldErrors)) {
            if (path.startsWith(prefix)) {
              nestedFieldErrors[path.slice(prefix.length)] = errorMsg;
            } else if (path.startsWith(arrayPrefix)) {
              nestedFieldErrors[path.slice(nestedField.name.length)] = errorMsg;
            }
          }
          if (Object.keys(nestedFieldErrors).length === 0) {
            nestedFieldErrors = undefined;
          }
        }

        if (!plugin) {
          // Fallback for unknown field types
          return (
            <div
              key={nestedField.name}
              data-field-name={nestedField.name}
              style={styles.nestedField}
            >
              <label style={styles.nestedLabel}>
                {nestedField.label || nestedField.name}
                {nestedField.required && <span style={styles.required}>*</span>}
              </label>
              <input
                type="text"
                value={String(fieldValue ?? "")}
                onChange={(e) =>
                  handleFieldChange(nestedField.name, e.target.value)
                }
                disabled={disabled}
                style={{
                  ...styles.fallbackInput,
                  ...(nestedFieldError ? styles.fallbackInputError : {}),
                }}
                placeholder={`Enter ${(nestedField.label || nestedField.name).toLowerCase()}`}
              />
              {nestedFieldError && (
                <p style={styles.error}>{nestedFieldError}</p>
              )}
            </div>
          );
        }

        // Use the registered plugin component
        const FieldComponent = plugin.Component;
        return (
          <div
            key={nestedField.name}
            data-field-name={nestedField.name}
            style={styles.nestedField}
          >
            <FieldComponent
              field={nestedField}
              value={fieldValue}
              onChange={(newValue: unknown) =>
                handleFieldChange(nestedField.name, newValue)
              }
              error={nestedFieldError}
              fieldErrors={nestedFieldErrors}
              disabled={disabled}
            />
          </div>
        );
      });
    };

    // FLAT display: inline fields
    if (displayType === "flat") {
      return (
        <div style={styles.flatWrapper}>
          {/* Unified card container */}
          <div
            style={{
              ...styles.flatCard,
              ...(error ? styles.flatCardError : {}),
            }}
          >
            <div style={styles.flatHeader}>
              <div style={styles.flatHeaderContent}>
                <span style={styles.label}>
                  {field.label || field.name}
                  {field.required && <span style={styles.required}>*</span>}
                </span>
                {field.description && (
                  <span style={styles.flatDescription}>
                    {field.description}
                  </span>
                )}
              </div>
            </div>

            <div style={styles.flatFieldsContainer}>{renderNestedFields()}</div>
          </div>

          {error && <p style={styles.error}>{error}</p>}
        </div>
      );
    }

    // PANEL display: side sheet trigger (panel renders at DocumentEditor level)
    if (displayType === "panel") {
      return (
        <div style={styles.fieldWrapper}>
          {/* Trigger button */}
          <button
            type="button"
            style={{
              ...styles.triggerButton,
              ...styles.panelTriggerButton,
              ...(disabled ? styles.triggerButtonDisabled : {}),
              ...(error ? styles.triggerButtonError : {}),
            }}
            onClick={handleOpenPanel}
            disabled={disabled}
          >
            <div style={styles.triggerContent}>
              <PanelRightOpen size={14} style={{ opacity: 0.6 }} />
              <span style={styles.label}>
                {field.label || field.name}
                {field.required && <span style={styles.required}>*</span>}
              </span>
            </div>
            {getPreviewText() && (
              <div style={styles.triggerRight}>
                <span style={styles.triggerPreview}>{getPreviewText()}</span>
              </div>
            )}
          </button>

          {field.description && (
            <p style={styles.description}>{field.description}</p>
          )}

          {error && <p style={styles.error}>{error}</p>}
        </div>
      );
    }

    // WINDOW display (default): navigate into object
    return (
      <div style={styles.fieldWrapper}>
        {/* Trigger button - clicking navigates into the object */}
        <button
          type="button"
          style={{
            ...styles.windowTriggerButton,
            ...(disabled ? styles.triggerButtonDisabled : {}),
            ...(error ? styles.triggerButtonError : {}),
          }}
          onClick={handleNavigateInto}
          disabled={disabled}
        >
          <div style={styles.windowTriggerContent}>
            <div style={styles.windowTriggerHeader}>
              <span style={styles.label}>
                {field.label || field.name}
                {field.required && <span style={styles.required}>*</span>}
              </span>
              <ChevronRight size={14} style={{ opacity: 0.4 }} />
            </div>
            {getPreviewText() && (
              <span style={styles.windowTriggerPreview}>
                {getPreviewText()}
              </span>
            )}
            {field.description && (
              <span style={styles.windowTriggerDescription}>
                {field.description}
              </span>
            )}
          </div>
        </button>

        {error && <p style={styles.error}>{error}</p>}
      </div>
    );
  },
  validate: (value, field) => {
    if (field.required && (!value || Object.keys(value).length === 0)) {
      return `${field.label || field.name} is required`;
    }
    return null;
  },
  defaultValue: {},
});

const styles: Record<string, React.CSSProperties> = {
  fieldWrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  // Flat display styles - no gap so header and content connect
  flatWrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "8px", // Gap only for error message below the card
  },
  flatCard: {
    // Container that wraps header + content as one unified card
    display: "flex",
    flexDirection: "column",
  },
  flatCardError: {
    // Red border when there's an error on the object
    borderRadius: "4px",
    boxShadow: "0 0 0 2px #dc2626",
  },
  flatHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    padding: "10px 12px",
    backgroundColor: "#f5f5f5",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderRadius: "4px 4px 0 0",
  },
  flatHeaderContent: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  flatDescription: {
    fontSize: "11px",
    color: "#737373",
    fontStyle: "italic",
    margin: 0,
    lineHeight: 1.3,
  },
  flatFieldsContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    padding: "16px",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderTopWidth: 0,
    borderRadius: "0 0 4px 4px",
    backgroundColor: "#ffffff",
  },
  // Trigger button styles (for window/panel modes)
  triggerButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    padding: "12px 16px",
    backgroundColor: "#ffffff",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderRadius: "4px",
    cursor: "pointer",
    transition: "background-color 0.15s ease, border-color 0.15s ease",
    textAlign: "left",
  },
  triggerButtonDisabled: {
    opacity: 0.6,
    cursor: "not-allowed",
    backgroundColor: "#f5f5f5",
  },
  triggerButtonError: {
    borderColor: "#dc2626",
    boxShadow: "0 0 0 2px rgba(220, 38, 38, 0.2)",
  },
  panelTriggerButton: {
    borderColor: "#3b82f6",
    borderLeftWidth: "4px",
  },
  // Window trigger button styles (vertical layout)
  windowTriggerButton: {
    display: "flex",
    flexDirection: "column",
    width: "100%",
    padding: "12px 16px",
    backgroundColor: "#ffffff",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderRadius: "4px",
    cursor: "pointer",
    transition: "background-color 0.15s ease, border-color 0.15s ease",
    textAlign: "left",
  },
  windowTriggerContent: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    width: "100%",
  },
  windowTriggerHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  windowTriggerPreview: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#171717",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  windowTriggerDescription: {
    fontSize: "11px",
    color: "#737373",
    fontStyle: "italic",
    lineHeight: 1.3,
    marginTop: "2px",
  },
  triggerContent: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  triggerRight: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  triggerPreview: {
    fontSize: "12px",
    color: "#737373",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "200px",
  },
  label: {
    fontSize: "10px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: "#525252",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  required: {
    color: "#dc2626",
    marginLeft: "4px",
  },
  summary: {
    fontSize: "10px",
    color: "#a3a3a3",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  description: {
    fontSize: "12px",
    color: "#737373",
    margin: 0,
    lineHeight: 1.4,
  },
  // Common styles
  nestedField: {
    // Each nested field manages its own styling
  },
  nestedLabel: {
    display: "block",
    fontSize: "10px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: "#525252",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
    marginBottom: "6px",
  },
  fallbackInput: {
    width: "100%",
    padding: "10px 12px",
    fontSize: "13px",
    fontFamily: "inherit",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#d4d4d4",
    borderRadius: "4px",
    backgroundColor: "#ffffff",
    color: "#0a0a0a",
    outline: "none",
    transition: "border-color 0.15s ease",
    boxSizing: "border-box",
  },
  fallbackInputError: {
    borderColor: "#dc2626",
  },
  error: {
    fontSize: "11px",
    color: "#dc2626",
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
};

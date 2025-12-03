import { defineFieldPlugin } from "@tinacms/core";
import type {
  Field,
  ArrayField,
  ArrayDisplayType,
  ObjectField,
} from "@tinacms/core";
import React, {
  useCallback,
  useState,
  useRef,
  useEffect,
  useMemo,
} from "react";
import {
  Plus,
  X,
  GripVertical,
  ChevronDown,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  PanelRightOpen,
} from "lucide-react";
import {
  draggable,
  dropTargetForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";
import { useTinaStore } from "../../store";
import { usePanelNavigation } from "../../hooks/usePanelContext";

type DragState = "idle" | "dragging" | "over";

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Check if a value looks like an image path
 */
function isImagePath(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const imageExtensions = /\.(jpg|jpeg|png|gif|webp|avif|svg|ico|bmp|tiff?)$/i;
  return imageExtensions.test(value) || value.startsWith("data:image/");
}

/**
 * Get a smart display title for an object item
 * Returns a user-friendly label, avoiding raw image paths
 */
function getSmartDisplayTitle(
  objectValue: Record<string, unknown>,
  nestedFields: Field[],
  itemLabel: string,
  index: number,
): string {
  // Priority 1: Look for title/name fields
  const titleField = nestedFields.find(
    (f) => (f as any).isTitle || f.name === "title" || f.name === "name",
  );
  if (titleField && objectValue[titleField.name]) {
    const val = objectValue[titleField.name];
    if (typeof val === "string" && val.trim() && !isImagePath(val)) {
      return val.length > 40 ? val.slice(0, 40) + "..." : val;
    }
  }

  // Priority 2: Look for label/heading/text fields
  const labelFields = ["label", "heading", "text", "description", "alt"];
  for (const fieldName of labelFields) {
    const val = objectValue[fieldName];
    if (typeof val === "string" && val.trim() && !isImagePath(val)) {
      return val.length > 40 ? val.slice(0, 40) + "..." : val;
    }
  }

  // Priority 3: First non-empty, non-image string value
  for (const field of nestedFields) {
    const val = objectValue[field.name];
    if (typeof val === "string" && val.trim() && !isImagePath(val)) {
      return val.length > 40 ? val.slice(0, 40) + "..." : val;
    }
  }

  // Priority 4: Check if there's an image field and label it
  for (const field of nestedFields) {
    if (field.type === "image" && objectValue[field.name]) {
      return `${field.label || "Image"} ${index + 1}`;
    }
  }

  // Fallback: generic label
  return `${itemLabel} ${index + 1}`;
}

// =============================================================================
// Insert Button Component (appears on hover between items)
// =============================================================================

interface InsertButtonProps {
  onInsert: () => void;
  disabled?: boolean;
}

function InsertButton({ onInsert, disabled }: InsertButtonProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      style={styles.insertButtonWrapper}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        style={{
          ...styles.insertButtonLine,
          opacity: isHovered ? 1 : 0,
        }}
      />
      <button
        type="button"
        onClick={onInsert}
        disabled={disabled}
        style={{
          ...styles.insertButton,
          opacity: isHovered ? 1 : 0,
          transform: isHovered ? "scale(1)" : "scale(0.8)",
        }}
        title="Insert item here"
      >
        <Plus size={12} />
      </button>
      <div
        style={{
          ...styles.insertButtonLine,
          opacity: isHovered ? 1 : 0,
        }}
      />
    </div>
  );
}

// =============================================================================
// Array Item Component
// =============================================================================

interface ArrayItemProps {
  item: unknown;
  index: number;
  arrayFieldName: string;
  itemField: Field;
  itemLabel: string;
  displayType: ArrayDisplayType;
  disabled?: boolean;
  /** Errors for this item's nested fields (relative paths like "text" or "nested.field") */
  itemErrors?: Record<string, string>;
  getFieldPlugin: (type: string) => any;
  navigateInto: (segment: any) => void;
  openPanel: (
    field: ObjectField,
    fieldPath: string,
    value: Record<string, unknown>,
    onChange: (value: Record<string, unknown>) => void,
  ) => void;
  onChange: (index: number, value: unknown) => void;
  onRemove: (index: number) => void;
  onDuplicate: (index: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

function ArrayItem({
  item,
  index,
  arrayFieldName,
  itemField,
  itemLabel,
  displayType,
  disabled,
  itemErrors,
  getFieldPlugin,
  navigateInto,
  openPanel,
  onChange,
  onRemove,
  onDuplicate,
  onReorder,
}: ArrayItemProps) {
  const itemRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState>("idle");
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isExpanded, setIsExpanded] = useState(displayType === "flat");

  const isObjectItem = itemField.type === "object";
  const objectField = itemField as ObjectField;
  const nestedFields = isObjectItem ? objectField.fields || [] : [];

  // Parse item value for object items
  const objectValue = useMemo(() => {
    if (!isObjectItem) return {};
    if (!item) return {};
    if (typeof item === "string") {
      try {
        return JSON.parse(item);
      } catch {
        return {};
      }
    }
    return item as Record<string, unknown>;
  }, [item, isObjectItem]);

  // Handle nested field change for object items
  const handleNestedFieldChange = useCallback(
    (fieldName: string, fieldValue: unknown) => {
      const newValue = {
        ...objectValue,
        [fieldName]: fieldValue,
      };
      onChange(index, newValue);
    },
    [objectValue, onChange, index],
  );

  useEffect(() => {
    const element = itemRef.current;
    const handle = handleRef.current;
    if (!element || !handle || disabled) return;

    return combine(
      draggable({
        element,
        dragHandle: handle,
        getInitialData: () => ({ index, type: "array-item" }),
        onDragStart: () => setDragState("dragging"),
        onDrop: () => setDragState("idle"),
      }),
      dropTargetForElements({
        element,
        getData: () => ({ index }),
        canDrop: ({ source }) => source.data.type === "array-item",
        onDragEnter: () => setDragState("over"),
        onDragLeave: () => setDragState("idle"),
        onDrop: ({ source }) => {
          setDragState("idle");
          const fromIndex = source.data.index as number;
          if (fromIndex !== index) {
            onReorder(fromIndex, index);
          }
        },
      }),
    );
  }, [index, disabled, onReorder]);

  // Get display title using smart logic
  const displayTitle = useMemo(() => {
    if (!isObjectItem) return null;
    return getSmartDisplayTitle(objectValue, nestedFields, itemLabel, index);
  }, [isObjectItem, objectValue, nestedFields, itemLabel, index]);

  // Check if this item has an image (for showing image icon)
  const hasImage = useMemo(() => {
    if (!isObjectItem) return false;
    for (const field of nestedFields) {
      if (field.type === "image" && objectValue[field.name]) {
        return true;
      }
    }
    return false;
  }, [isObjectItem, nestedFields, objectValue]);

  // Handle navigation into array item (for window display type)
  const handleNavigateIntoItem = () => {
    if (disabled) return;
    navigateInto({
      name: arrayFieldName,
      label: displayTitle || `${itemLabel} ${index + 1}`,
      field: itemField,
      index: index,
      preview: displayTitle || undefined,
    });
  };

  // Handle opening side panel for array item (for panel display type)
  const handleOpenPanel = useCallback(() => {
    if (disabled || !isObjectItem) return;
    const objectItemField = itemField as ObjectField;
    openPanel(
      objectItemField,
      `${arrayFieldName}[${index}]`,
      objectValue,
      (newValue: Record<string, unknown>) => {
        onChange(index, newValue);
      },
    );
  }, [
    disabled,
    isObjectItem,
    itemField,
    arrayFieldName,
    index,
    objectValue,
    openPanel,
    onChange,
  ]);

  // Render object item with nested fields (FLAT mode - inline editing)
  if (isObjectItem && displayType === "flat") {
    const hasErrors = itemErrors && Object.keys(itemErrors).length > 0;
    return (
      <div
        ref={itemRef}
        data-array-item={index}
        style={{
          ...styles.cardWrapper,
          ...(dragState === "dragging" ? styles.cardDragging : {}),
          ...(dragState === "over" ? styles.cardDragOver : {}),
          ...(hasErrors ? styles.cardWrapperError : {}),
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Card header */}
        <div style={styles.cardHeader}>
          <div
            ref={handleRef}
            style={{
              ...styles.dragHandle,
              ...(disabled ? styles.dragHandleDisabled : {}),
            }}
            title="Drag to reorder"
          >
            <GripVertical size={14} style={{ opacity: disabled ? 0.2 : 0.4 }} />
          </div>

          <button
            type="button"
            style={styles.expandButton}
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <ChevronDown size={14} style={{ opacity: 0.6 }} />
            ) : (
              <ChevronRight size={14} style={{ opacity: 0.6 }} />
            )}
          </button>

          <div style={styles.cardInfo}>
            <span style={styles.itemBadge}>{index + 1}</span>
            {hasImage && (
              <ImageIcon
                size={14}
                style={{ color: "#a3a3a3", flexShrink: 0 }}
              />
            )}
            <span style={styles.cardTitle}>{displayTitle}</span>
          </div>

          {/* Action buttons */}
          <div
            style={{
              ...styles.cardActions,
              opacity: isHovered ? 1 : 0,
            }}
          >
            <button
              type="button"
              onClick={() => onDuplicate(index)}
              disabled={disabled}
              style={{
                ...styles.actionButton,
                ...(disabled ? styles.actionButtonDisabled : {}),
              }}
              title="Duplicate item"
            >
              <Copy size={12} />
            </button>
            <button
              type="button"
              onClick={() => onRemove(index)}
              disabled={disabled}
              style={{
                ...styles.actionButton,
                ...styles.removeActionButton,
                ...(disabled ? styles.actionButtonDisabled : {}),
              }}
              title="Remove item"
            >
              <X size={12} />
            </button>
          </div>
        </div>

        {/* Nested fields (expanded) */}
        {isExpanded && (
          <div style={styles.cardFields}>
            {nestedFields.map((nestedField: Field) => {
              const plugin = getFieldPlugin(
                nestedField.component || nestedField.type,
              );
              const fieldValue = objectValue[nestedField.name];

              // Get error for this nested field from itemErrors
              const nestedFieldError = itemErrors?.[nestedField.name];

              // For container fields, extract their nested errors
              const isContainerField =
                nestedField.type === "object" || nestedField.type === "array";
              let nestedFieldErrors: Record<string, string> | undefined;
              if (isContainerField && itemErrors) {
                nestedFieldErrors = {};
                const prefix = nestedField.name + ".";
                const arrayPrefix = nestedField.name + "[";
                for (const [path, errorMsg] of Object.entries(itemErrors)) {
                  if (path.startsWith(prefix)) {
                    nestedFieldErrors[path.slice(prefix.length)] = errorMsg;
                  } else if (path.startsWith(arrayPrefix)) {
                    nestedFieldErrors[path.slice(nestedField.name.length)] =
                      errorMsg;
                  }
                }
                if (Object.keys(nestedFieldErrors).length === 0) {
                  nestedFieldErrors = undefined;
                }
              }

              if (!plugin) {
                return (
                  <div
                    key={nestedField.name}
                    data-field-name={nestedField.name}
                    style={styles.nestedField}
                  >
                    <label style={styles.nestedLabel}>
                      {nestedField.label || nestedField.name}
                      {nestedField.required && (
                        <span style={styles.required}>*</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={String(fieldValue ?? "")}
                      onChange={(e) =>
                        handleNestedFieldChange(
                          nestedField.name,
                          e.target.value,
                        )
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
                      handleNestedFieldChange(nestedField.name, newValue)
                    }
                    error={nestedFieldError}
                    fieldErrors={nestedFieldErrors}
                    disabled={disabled}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Render object item as clickable card (PANEL mode - opens side sheet)
  if (isObjectItem && displayType === "panel") {
    const hasErrors = itemErrors && Object.keys(itemErrors).length > 0;
    return (
      <div
        ref={itemRef}
        data-array-item={index}
        style={{
          ...styles.clickableCard,
          ...styles.panelCard,
          ...(dragState === "dragging" ? styles.cardDragging : {}),
          ...(dragState === "over" ? styles.cardDragOver : {}),
          ...(isHovered ? styles.clickableCardHover : {}),
          ...(hasErrors ? styles.clickableCardError : {}),
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          ref={handleRef}
          style={{
            ...styles.dragHandle,
            ...(disabled ? styles.dragHandleDisabled : {}),
          }}
          title="Drag to reorder"
        >
          <GripVertical size={14} style={{ opacity: disabled ? 0.2 : 0.4 }} />
        </div>

        <span style={styles.itemBadge}>{index + 1}</span>

        {/* Main clickable area - opens panel */}
        <button
          type="button"
          onClick={handleOpenPanel}
          disabled={disabled}
          style={{
            ...styles.clickableCardContent,
            ...(disabled ? styles.clickableCardDisabled : {}),
          }}
        >
          <PanelRightOpen
            size={14}
            style={{ color: "#3b82f6", flexShrink: 0 }}
          />
          {hasImage && (
            <ImageIcon size={16} style={{ color: "#737373", flexShrink: 0 }} />
          )}
          <span style={styles.clickableCardTitle}>{displayTitle}</span>
        </button>

        {/* Action buttons */}
        <div
          style={{
            ...styles.cardActions,
            opacity: isHovered ? 1 : 0,
          }}
        >
          <button
            type="button"
            onClick={() => onDuplicate(index)}
            disabled={disabled}
            style={{
              ...styles.actionButton,
              ...(disabled ? styles.actionButtonDisabled : {}),
            }}
            title="Duplicate item"
          >
            <Copy size={12} />
          </button>
          <button
            type="button"
            onClick={() => onRemove(index)}
            disabled={disabled}
            style={{
              ...styles.actionButton,
              ...styles.removeActionButton,
              ...(disabled ? styles.actionButtonDisabled : {}),
            }}
            title="Remove item"
          >
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  // Render object item as clickable card (WINDOW mode - navigates into nested view)
  if (isObjectItem && displayType === "window") {
    const hasErrors = itemErrors && Object.keys(itemErrors).length > 0;
    return (
      <div
        ref={itemRef}
        data-array-item={index}
        style={{
          ...styles.clickableCard,
          ...(dragState === "dragging" ? styles.cardDragging : {}),
          ...(dragState === "over" ? styles.cardDragOver : {}),
          ...(isHovered ? styles.clickableCardHover : {}),
          ...(hasErrors ? styles.clickableCardError : {}),
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          ref={handleRef}
          style={{
            ...styles.dragHandle,
            ...(disabled ? styles.dragHandleDisabled : {}),
          }}
          title="Drag to reorder"
        >
          <GripVertical size={14} style={{ opacity: disabled ? 0.2 : 0.4 }} />
        </div>

        <span style={styles.itemBadge}>{index + 1}</span>

        {/* Main clickable area */}
        <button
          type="button"
          onClick={handleNavigateIntoItem}
          disabled={disabled}
          style={{
            ...styles.clickableCardContent,
            ...(disabled ? styles.clickableCardDisabled : {}),
          }}
        >
          {hasImage && (
            <ImageIcon size={16} style={{ color: "#737373", flexShrink: 0 }} />
          )}
          <span style={styles.clickableCardTitle}>{displayTitle}</span>
          <ChevronRight
            size={16}
            style={{ color: "#a3a3a3", flexShrink: 0, marginLeft: "auto" }}
          />
        </button>

        {/* Action buttons */}
        <div
          style={{
            ...styles.cardActions,
            opacity: isHovered ? 1 : 0,
          }}
        >
          <button
            type="button"
            onClick={() => onDuplicate(index)}
            disabled={disabled}
            style={{
              ...styles.actionButton,
              ...(disabled ? styles.actionButtonDisabled : {}),
            }}
            title="Duplicate item"
          >
            <Copy size={12} />
          </button>
          <button
            type="button"
            onClick={() => onRemove(index)}
            disabled={disabled}
            style={{
              ...styles.actionButton,
              ...styles.removeActionButton,
              ...(disabled ? styles.actionButtonDisabled : {}),
            }}
            title="Remove item"
          >
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  // Render primitive item (string, number, etc.)
  const plugin = getFieldPlugin(itemField.component || itemField.type);

  if (plugin && itemField.type !== "string") {
    const FieldComponent = plugin.Component;
    return (
      <div
        ref={itemRef}
        data-array-item={index}
        style={{
          ...styles.primitiveCard,
          ...(dragState === "dragging" ? styles.cardDragging : {}),
          ...(dragState === "over" ? styles.cardDragOver : {}),
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          ref={handleRef}
          style={{
            ...styles.dragHandle,
            ...(disabled ? styles.dragHandleDisabled : {}),
          }}
          title="Drag to reorder"
        >
          <GripVertical size={14} style={{ opacity: disabled ? 0.2 : 0.4 }} />
        </div>
        <span style={styles.itemBadge}>{index + 1}</span>
        <div style={styles.pluginFieldWrapper}>
          <FieldComponent
            field={{ ...itemField, label: undefined, description: undefined }}
            value={item}
            onChange={(newValue: unknown) => onChange(index, newValue)}
            error={undefined}
            disabled={disabled}
          />
        </div>
        <div
          style={{
            ...styles.cardActions,
            opacity: isHovered ? 1 : 0,
          }}
        >
          <button
            type="button"
            onClick={() => onDuplicate(index)}
            disabled={disabled}
            style={{
              ...styles.actionButton,
              ...(disabled ? styles.actionButtonDisabled : {}),
            }}
            title="Duplicate item"
          >
            <Copy size={12} />
          </button>
          <button
            type="button"
            onClick={() => onRemove(index)}
            disabled={disabled}
            style={{
              ...styles.actionButton,
              ...styles.removeActionButton,
              ...(disabled ? styles.actionButtonDisabled : {}),
            }}
            title="Remove item"
          >
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  // Default: simple string input
  return (
    <div
      ref={itemRef}
      data-array-item={index}
      style={{
        ...styles.primitiveCard,
        ...(dragState === "dragging" ? styles.cardDragging : {}),
        ...(dragState === "over" ? styles.cardDragOver : {}),
        ...(isFocused ? styles.primitiveCardFocus : {}),
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        ref={handleRef}
        style={{
          ...styles.dragHandle,
          ...(disabled ? styles.dragHandleDisabled : {}),
        }}
        title="Drag to reorder"
      >
        <GripVertical size={14} style={{ opacity: disabled ? 0.2 : 0.4 }} />
      </div>
      <span style={styles.itemBadge}>{index + 1}</span>
      <input
        type="text"
        value={String(item ?? "")}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          onChange(index, e.target.value)
        }
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        disabled={disabled}
        placeholder={`Enter ${itemLabel.toLowerCase()}`}
        style={{
          ...styles.itemInput,
          ...(isFocused ? styles.itemInputFocus : {}),
          ...(disabled ? styles.inputDisabled : {}),
        }}
      />
      <div
        style={{
          ...styles.cardActions,
          opacity: isHovered ? 1 : 0,
        }}
      >
        <button
          type="button"
          onClick={() => onDuplicate(index)}
          disabled={disabled}
          style={{
            ...styles.actionButton,
            ...(disabled ? styles.actionButtonDisabled : {}),
          }}
          title="Duplicate item"
        >
          <Copy size={12} />
        </button>
        <button
          type="button"
          onClick={() => onRemove(index)}
          disabled={disabled}
          style={{
            ...styles.actionButton,
            ...styles.removeActionButton,
            ...(disabled ? styles.actionButtonDisabled : {}),
          }}
          title="Remove item"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// Array Field Plugin
// =============================================================================

export const ArrayFieldPlugin = defineFieldPlugin<unknown[]>({
  name: "array",
  Component: ({ field, value, onChange, error, fieldErrors, disabled }) => {
    const getFieldPlugin = useTinaStore((state) => state.getFieldPlugin);

    // Use panel-aware navigation - automatically uses panel navigation when inside a panel
    const { navigateInto, openPanel } = usePanelNavigation();
    const items = Array.isArray(value) ? value : [];

    const arrayField = field as ArrayField;
    const itemField = arrayField.itemField || { type: "string", name: "item" };
    const isObjectItem = itemField.type === "object";
    const displayType: ArrayDisplayType = arrayField.displayType || "flat";

    // Get default value for new items
    const getDefaultValue = useCallback(() => {
      if (isObjectItem) {
        return {};
      }
      const plugin = getFieldPlugin(itemField.type);
      return plugin?.defaultValue ?? "";
    }, [isObjectItem, itemField.type, getFieldPlugin]);

    const handleAdd = useCallback(() => {
      onChange([...items, getDefaultValue()]);
    }, [items, onChange, getDefaultValue]);

    const handleInsertAt = useCallback(
      (index: number) => {
        const newItems = [...items];
        newItems.splice(index, 0, getDefaultValue());
        onChange(newItems);
      },
      [items, onChange, getDefaultValue],
    );

    const handleRemove = useCallback(
      (index: number) => {
        const newItems = items.filter((_, i) => i !== index);
        onChange(newItems);
      },
      [items, onChange],
    );

    const handleDuplicate = useCallback(
      (index: number) => {
        const newItems = [...items];
        const itemToDuplicate = items[index];
        // Deep clone the item
        const clonedItem =
          typeof itemToDuplicate === "object" && itemToDuplicate !== null
            ? JSON.parse(JSON.stringify(itemToDuplicate))
            : itemToDuplicate;
        newItems.splice(index + 1, 0, clonedItem);
        onChange(newItems);
      },
      [items, onChange],
    );

    const handleChange = useCallback(
      (index: number, newValue: unknown) => {
        const newItems = [...items];
        newItems[index] = newValue;
        onChange(newItems);
      },
      [items, onChange],
    );

    const handleReorder = useCallback(
      (fromIndex: number, toIndex: number) => {
        const newItems = [...items];
        const [movedItem] = newItems.splice(fromIndex, 1);
        newItems.splice(toIndex, 0, movedItem);
        onChange(newItems);
      },
      [items, onChange],
    );

    const itemLabel =
      arrayField.addLabel || itemField.label || itemField.name || "Item";

    return (
      <div style={styles.fieldWrapper}>
        <div style={styles.header}>
          <label style={styles.label}>
            {field.label || field.name}
            {field.required && <span style={styles.required}>*</span>}
          </label>
          <span style={styles.count}>
            {items.length} item{items.length !== 1 ? "s" : ""}
          </span>
        </div>

        {field.description && (
          <p style={styles.description}>{field.description}</p>
        )}

        {/* Items list with insert buttons */}
        <div
          style={{
            ...styles.itemsContainer,
            ...(error ? styles.itemsContainerError : {}),
          }}
        >
          {items.length === 0 ? (
            <div style={styles.emptyState}>
              <p style={styles.emptyText}>No items yet</p>
              <button
                type="button"
                onClick={handleAdd}
                disabled={disabled}
                style={{
                  ...styles.emptyAddButton,
                  ...(disabled ? styles.addButtonDisabled : {}),
                }}
              >
                <Plus size={14} />
                <span>Add {itemLabel}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Insert at top */}
              <InsertButton
                onInsert={() => handleInsertAt(0)}
                disabled={disabled}
              />

              {items.map((item, index) => {
                // Extract errors for this item from fieldErrors
                // fieldErrors has paths like "[0].text", "[1].url"
                let itemErrors: Record<string, string> | undefined;
                if (fieldErrors) {
                  const indexPrefix = `[${index}].`;
                  const indexOnly = `[${index}]`;
                  itemErrors = {};
                  for (const [path, errorMsg] of Object.entries(fieldErrors)) {
                    if (path.startsWith(indexPrefix)) {
                      // Nested field error: "[0].text" -> "text"
                      itemErrors[path.slice(indexPrefix.length)] = errorMsg;
                    } else if (path === indexOnly) {
                      // Item-level error
                      itemErrors[""] = errorMsg;
                    }
                  }
                  if (Object.keys(itemErrors).length === 0) {
                    itemErrors = undefined;
                  }
                }
                const hasItemErrors =
                  itemErrors && Object.keys(itemErrors).length > 0;

                return (
                  <React.Fragment key={index}>
                    <ArrayItem
                      item={item}
                      index={index}
                      arrayFieldName={field.name}
                      itemField={itemField as Field}
                      itemLabel={itemLabel}
                      displayType={displayType}
                      disabled={disabled}
                      itemErrors={itemErrors}
                      getFieldPlugin={getFieldPlugin}
                      navigateInto={navigateInto}
                      openPanel={openPanel}
                      onChange={handleChange}
                      onRemove={handleRemove}
                      onDuplicate={handleDuplicate}
                      onReorder={handleReorder}
                    />
                    {/* Insert after each item */}
                    <InsertButton
                      onInsert={() => handleInsertAt(index + 1)}
                      disabled={disabled}
                    />
                  </React.Fragment>
                );
              })}
            </>
          )}
        </div>

        {/* Add button at bottom (only when there are items) */}
        {items.length > 0 && (
          <button
            type="button"
            onClick={handleAdd}
            disabled={disabled}
            style={{
              ...styles.addButton,
              ...(disabled ? styles.addButtonDisabled : {}),
            }}
          >
            <Plus size={14} />
            <span>Add {itemLabel}</span>
          </button>
        )}

        {error && <p style={styles.error}>{error}</p>}
      </div>
    );
  },
  validate: (value, field) => {
    if (field.required && (!value || value.length === 0)) {
      return `${field.label || field.name} requires at least one item`;
    }
    return null;
  },
  defaultValue: [],
});

// =============================================================================
// Styles
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
  fieldWrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  },
  label: {
    fontSize: "10px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: "#525252",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  count: {
    fontSize: "10px",
    color: "#a3a3a3",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  required: {
    color: "#dc2626",
    marginLeft: "4px",
  },
  description: {
    fontSize: "12px",
    color: "#737373",
    margin: 0,
    lineHeight: 1.4,
  },
  itemsContainer: {
    display: "flex",
    flexDirection: "column",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    backgroundColor: "#fafafa",
    padding: "4px 8px",
  },
  itemsContainerError: {
    borderColor: "#dc2626",
    boxShadow: "0 0 0 2px rgba(220, 38, 38, 0.2)",
  },
  emptyState: {
    padding: "24px 16px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
  },
  emptyText: {
    fontSize: "12px",
    color: "#a3a3a3",
    margin: 0,
    fontStyle: "italic",
  },
  emptyAddButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "8px 16px",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#EC4815",
    backgroundColor: "#ffffff",
    color: "#EC4815",
    cursor: "pointer",
    transition: "all 0.15s ease",
  },

  // Insert button styles
  insertButtonWrapper: {
    display: "flex",
    alignItems: "center",
    height: "20px",
    margin: "0 8px",
    position: "relative",
  },
  insertButtonLine: {
    flex: 1,
    height: "2px",
    backgroundColor: "#EC4815",
    transition: "opacity 0.15s ease",
  },
  insertButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    padding: 0,
    border: "2px solid #EC4815",
    borderRadius: "50%",
    backgroundColor: "#ffffff",
    color: "#EC4815",
    cursor: "pointer",
    transition: "all 0.15s ease",
    flexShrink: 0,
  },

  // Clickable card styles (window/panel mode)
  clickableCard: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    backgroundColor: "#ffffff",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderRadius: "6px",
    padding: "4px 8px",
    transition: "all 0.15s ease",
  },
  clickableCardError: {
    borderColor: "#dc2626",
    boxShadow: "0 0 0 2px rgba(220, 38, 38, 0.2)",
  },
  panelCard: {
    borderColor: "#3b82f6",
    borderLeftWidth: "4px",
  },
  clickableCardHover: {
    borderColor: "#d4d4d4",
    boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
  },
  clickableCardContent: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 12px",
    border: "none",
    backgroundColor: "transparent",
    cursor: "pointer",
    textAlign: "left",
    minWidth: 0,
  },
  clickableCardDisabled: {
    opacity: 0.6,
    cursor: "not-allowed",
  },
  clickableCardTitle: {
    flex: 1,
    fontSize: "14px",
    fontWeight: 500,
    color: "#171717",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  // Card wrapper styles (flat mode)
  cardWrapper: {
    backgroundColor: "#ffffff",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderRadius: "6px",
    overflow: "hidden",
    transition: "all 0.15s ease",
  },
  cardWrapperError: {
    borderColor: "#dc2626",
    boxShadow: "0 0 0 2px rgba(220, 38, 38, 0.2)",
  },
  cardDragging: {
    opacity: 0.5,
    borderStyle: "dashed",
    borderColor: "#a3a3a3",
  },
  cardDragOver: {
    borderColor: "#EC4815",
    boxShadow: "0 0 0 3px rgba(236, 72, 21, 0.2)",
  },
  cardHeader: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 12px",
    backgroundColor: "#f9fafb",
    borderBottom: "1px solid #e5e5e5",
  },
  cardInfo: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#171717",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  cardFields: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "12px",
    backgroundColor: "#ffffff",
  },
  cardActions: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    transition: "opacity 0.15s ease",
    flexShrink: 0,
  },

  // Primitive card styles
  primitiveCard: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    backgroundColor: "#ffffff",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e5e5e5",
    borderRadius: "6px",
    padding: "4px 8px",
    transition: "all 0.15s ease",
  },
  primitiveCardFocus: {
    borderColor: "#3b82f6",
    boxShadow: "0 0 0 3px rgba(59, 130, 246, 0.2)",
  },

  // Common elements
  dragHandle: {
    display: "flex",
    alignItems: "center",
    cursor: "grab",
    padding: "4px",
    userSelect: "none",
    flexShrink: 0,
  },
  dragHandleDisabled: {
    cursor: "not-allowed",
  },
  itemBadge: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: "22px",
    height: "22px",
    padding: "0 6px",
    fontSize: "10px",
    fontWeight: 700,
    color: "#525252",
    backgroundColor: "#e5e5e5",
    borderRadius: "4px",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
    flexShrink: 0,
  },
  expandButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "4px",
    border: "none",
    backgroundColor: "transparent",
    cursor: "pointer",
    borderRadius: "4px",
    flexShrink: 0,
  },
  actionButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "26px",
    height: "26px",
    padding: 0,
    border: "1px solid #e5e5e5",
    borderRadius: "4px",
    backgroundColor: "#ffffff",
    color: "#737373",
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  actionButtonDisabled: {
    opacity: 0.3,
    cursor: "not-allowed",
  },
  removeActionButton: {
    color: "#dc2626",
    borderColor: "#fecaca",
  },

  // Input styles
  itemInput: {
    flex: 1,
    padding: "10px 12px",
    fontSize: "13px",
    fontFamily: "inherit",
    border: "none",
    backgroundColor: "transparent",
    color: "#0a0a0a",
    outline: "none",
    minWidth: 0,
  },
  itemInputFocus: {
    // No focus styles needed since container shows selection
  },
  inputDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
    backgroundColor: "#f5f5f5",
  },
  pluginFieldWrapper: {
    flex: 1,
    minWidth: 0,
  },

  // Nested field styles
  nestedField: {},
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

  // Add button
  addButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "10px 16px",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
    borderWidth: "2px",
    borderStyle: "dashed",
    borderColor: "#d4d4d4",
    backgroundColor: "#ffffff",
    color: "#525252",
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  addButtonDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
  },

  // Error
  error: {
    fontSize: "11px",
    color: "#dc2626",
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
};

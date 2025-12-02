import { defineFieldPlugin } from "@tinacms/core";
import React, {
  useCallback,
  useState,
  useRef,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { Plus, X, GripVertical } from "lucide-react";
import {
  draggable,
  dropTargetForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";

type DragState = "idle" | "dragging" | "over";

interface ArrayItemProps {
  item: string;
  index: number;
  itemLabel: string;
  disabled?: boolean;
  onChange: (index: number, value: string) => void;
  onRemove: (index: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

function ArrayItem({
  item,
  index,
  itemLabel,
  disabled,
  onChange,
  onRemove,
  onReorder,
}: ArrayItemProps) {
  const itemRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState>("idle");
  const [isFocused, setIsFocused] = useState(false);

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

  return (
    <div
      ref={itemRef}
      style={{
        ...styles.itemRow,
        ...(dragState === "dragging" ? styles.itemRowDragging : {}),
        ...(dragState === "over" ? styles.itemRowDragOver : {}),
      }}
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
      <div style={styles.itemNumber}>{index + 1}</div>
      <input
        type="text"
        value={item || ""}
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
      <button
        type="button"
        onClick={() => onRemove(index)}
        disabled={disabled}
        style={{
          ...styles.iconButton,
          ...styles.removeButton,
          ...(disabled ? styles.iconButtonDisabled : {}),
        }}
        title="Remove item"
      >
        <X size={14} />
      </button>
    </div>
  );
}

/**
 * Array Field Plugin - Brutalist Design
 *
 * Features:
 * - Add/remove items
 * - Drag to reorder with Pragmatic DnD
 * - Support for string arrays (expandable to other types)
 * - Clean list UI
 */
export const ArrayFieldPlugin = defineFieldPlugin<string[]>({
  name: "array",
  Component: ({ field, value, onChange, error, disabled }) => {
    const items = Array.isArray(value) ? value : [];

    const handleAdd = useCallback(() => {
      onChange([...items, ""]);
    }, [items, onChange]);

    const handleRemove = useCallback(
      (index: number) => {
        const newItems = items.filter((_, i) => i !== index);
        onChange(newItems);
      },
      [items, onChange],
    );

    const handleChange = useCallback(
      (index: number, newValue: string) => {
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
        newItems.splice(toIndex, 0, movedItem ?? "");
        onChange(newItems);
      },
      [items, onChange],
    );

    // Get the item field type label if available
    const itemLabel =
      (field as any).itemField?.label ||
      (field as any).itemField?.name ||
      "Item";

    return (
      <div style={styles.fieldWrapper}>
        <div style={styles.header}>
          <label style={styles.label}>
            {field.label || field.name}
            {field.required && <span style={styles.required}>*</span>}
          </label>
          <span style={styles.count}>{items.length} items</span>
        </div>

        {field.description && (
          <p style={styles.description}>{field.description}</p>
        )}

        {/* Items list */}
        <div style={styles.itemsContainer}>
          {items.length === 0 ? (
            <div style={styles.emptyState}>
              <p style={styles.emptyText}>No items yet</p>
            </div>
          ) : (
            items.map((item, index) => (
              <ArrayItem
                key={index}
                item={item}
                index={index}
                itemLabel={itemLabel}
                disabled={disabled}
                onChange={handleChange}
                onRemove={handleRemove}
                onReorder={handleReorder}
              />
            ))
          )}
        </div>

        {/* Add button */}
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

// Styles for brutalist design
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
    gap: "4px",
    border: "2px solid #e5e5e5",
    backgroundColor: "#fafafa",
    padding: "8px",
  },
  emptyState: {
    padding: "16px",
    textAlign: "center",
  },
  emptyText: {
    fontSize: "12px",
    color: "#a3a3a3",
    margin: 0,
    fontStyle: "italic",
  },
  itemRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    backgroundColor: "#ffffff",
    border: "1px solid #e5e5e5",
    padding: "4px 8px",
    transition: "all 0.15s ease",
  },
  itemRowDragging: {
    opacity: 0.5,
    border: "1px dashed #a3a3a3",
  },
  itemRowDragOver: {
    borderColor: "#ec4815",
    borderWidth: "2px",
    backgroundColor: "#fff7ed",
  },
  dragHandle: {
    display: "flex",
    alignItems: "center",
    cursor: "grab",
    padding: "4px",
    userSelect: "none",
  },
  dragHandleDisabled: {
    cursor: "not-allowed",
  },
  itemNumber: {
    fontSize: "10px",
    fontWeight: 600,
    color: "#a3a3a3",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
    minWidth: "20px",
    textAlign: "center",
  },
  itemInput: {
    flex: 1,
    padding: "8px 12px",
    fontSize: "13px",
    fontFamily: "inherit",
    border: "1px solid #d4d4d4",
    borderRadius: 0,
    backgroundColor: "#ffffff",
    color: "#0a0a0a",
    outline: "none",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
  },
  itemInputFocus: {
    borderColor: "#3b82f6",
    boxShadow: "0 0 0 3px rgba(59, 130, 246, 0.2)",
  },
  inputDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
    backgroundColor: "#f5f5f5",
  },
  iconButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    padding: 0,
    border: "1px solid #e5e5e5",
    backgroundColor: "#ffffff",
    color: "#737373",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 600,
  },
  iconButtonDisabled: {
    opacity: 0.3,
    cursor: "not-allowed",
  },
  removeButton: {
    color: "#dc2626",
    borderColor: "#fecaca",
  },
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
    border: "2px dashed #d4d4d4",
    backgroundColor: "#ffffff",
    color: "#525252",
    cursor: "pointer",
    transition: "all 0.1s ease",
  },
  addButtonDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
  },
  error: {
    fontSize: "11px",
    color: "#dc2626",
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
};

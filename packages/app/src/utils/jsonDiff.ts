/**
 * JSON Diff Utility
 * Provides granular comparison of JSON values with path-based change tracking
 */

export type DiffType = "added" | "removed" | "changed" | "unchanged";

export interface DiffLine {
  /** The path to the value (e.g., "seo.metaTitle" or "team[0].name") */
  path: string;
  /** Display key for this line */
  key: string;
  /** Indentation level */
  depth: number;
  /** The type of change */
  type: DiffType;
  /** Old value (for removed/changed) */
  oldValue?: unknown;
  /** New value (for added/changed) */
  newValue?: unknown;
  /** Whether this is a structural line (object/array bracket) */
  isStructural?: boolean;
  /** For structural lines, whether it's opening or closing */
  isOpening?: boolean;
  /** For array items, the index */
  arrayIndex?: number;
}

/**
 * Compare two values and return granular diff lines
 */
export function computeJsonDiff(
  oldVal: unknown,
  newVal: unknown,
  path: string = "",
  depth: number = 0,
): DiffLine[] {
  const lines: DiffLine[] = [];
  const key = path.split(".").pop() || path;

  // Handle null/undefined
  if (oldVal === null || oldVal === undefined) {
    if (newVal === null || newVal === undefined) {
      return []; // Both empty, no diff
    }
    // Value was added
    return renderValue(newVal, path, key, depth, "added");
  }

  if (newVal === null || newVal === undefined) {
    // Value was removed
    return renderValue(oldVal, path, key, depth, "removed");
  }

  // Handle type mismatches
  const oldType = getValueType(oldVal);
  const newType = getValueType(newVal);

  if (oldType !== newType) {
    // Type changed completely - show removal and addition
    lines.push(...renderValue(oldVal, path, key, depth, "removed"));
    lines.push(...renderValue(newVal, path, key, depth, "added"));
    return lines;
  }

  // Handle primitives
  if (oldType === "primitive") {
    if (oldVal === newVal) {
      return []; // Unchanged
    }
    return [
      {
        path,
        key,
        depth,
        type: "changed",
        oldValue: oldVal,
        newValue: newVal,
      },
    ];
  }

  // Handle arrays
  if (oldType === "array") {
    return diffArrays(
      oldVal as unknown[],
      newVal as unknown[],
      path,
      key,
      depth,
    );
  }

  // Handle objects
  if (oldType === "object") {
    return diffObjects(
      oldVal as Record<string, unknown>,
      newVal as Record<string, unknown>,
      path,
      key,
      depth,
    );
  }

  return lines;
}

/**
 * Diff two objects and return granular changes
 */
function diffObjects(
  oldObj: Record<string, unknown>,
  newObj: Record<string, unknown>,
  path: string,
  key: string,
  depth: number,
): DiffLine[] {
  const lines: DiffLine[] = [];
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  let hasChanges = false;
  const childLines: DiffLine[] = [];

  for (const k of allKeys) {
    const oldVal = oldObj[k];
    const newVal = newObj[k];
    const childPath = path ? `${path}.${k}` : k;

    const childDiff = computeJsonDiff(oldVal, newVal, childPath, depth + 1);
    if (childDiff.length > 0) {
      hasChanges = true;
      childLines.push(...childDiff);
    }
  }

  if (!hasChanges) {
    return []; // No changes in this object
  }

  // Add object wrapper if at depth > 0 (not root level)
  if (depth > 0 && key) {
    lines.push({
      path,
      key,
      depth,
      type: "unchanged",
      isStructural: true,
      isOpening: true,
    });
  }

  lines.push(...childLines);

  if (depth > 0 && key) {
    lines.push({
      path,
      key: "}",
      depth,
      type: "unchanged",
      isStructural: true,
      isOpening: false,
    });
  }

  return lines;
}

/**
 * Diff two arrays with item-level comparison
 */
function diffArrays(
  oldArr: unknown[],
  newArr: unknown[],
  path: string,
  key: string,
  depth: number,
): DiffLine[] {
  const lines: DiffLine[] = [];
  const maxLen = Math.max(oldArr.length, newArr.length);

  let hasChanges = false;
  const childLines: DiffLine[] = [];

  for (let i = 0; i < maxLen; i++) {
    const oldItem = oldArr[i];
    const newItem = newArr[i];
    const itemPath = `${path}[${i}]`;

    if (i >= oldArr.length) {
      // Item was added
      const addedLines = renderValue(
        newItem,
        itemPath,
        `[${i}]`,
        depth + 1,
        "added",
      );
      if (addedLines.length > 0) {
        hasChanges = true;
        childLines.push(...addedLines);
      }
    } else if (i >= newArr.length) {
      // Item was removed
      const removedLines = renderValue(
        oldItem,
        itemPath,
        `[${i}]`,
        depth + 1,
        "removed",
      );
      if (removedLines.length > 0) {
        hasChanges = true;
        childLines.push(...removedLines);
      }
    } else {
      // Compare items
      const itemDiff = computeJsonDiff(oldItem, newItem, itemPath, depth + 1);
      if (itemDiff.length > 0) {
        hasChanges = true;
        // Wrap array item changes with index indicator
        childLines.push({
          path: itemPath,
          key: `[${i}]`,
          depth: depth + 1,
          type: "unchanged",
          isStructural: true,
          isOpening: true,
          arrayIndex: i,
        });
        childLines.push(...itemDiff);
        childLines.push({
          path: itemPath,
          key: `]`,
          depth: depth + 1,
          type: "unchanged",
          isStructural: true,
          isOpening: false,
        });
      }
    }
  }

  if (!hasChanges) {
    return [];
  }

  // Add array wrapper
  if (key) {
    lines.push({
      path,
      key,
      depth,
      type: "unchanged",
      isStructural: true,
      isOpening: true,
    });
  }

  lines.push(...childLines);

  if (key) {
    lines.push({
      path,
      key: "]",
      depth,
      type: "unchanged",
      isStructural: true,
      isOpening: false,
    });
  }

  return lines;
}

/**
 * Render a value as diff lines (for added/removed values)
 */
function renderValue(
  val: unknown,
  path: string,
  key: string,
  depth: number,
  type: "added" | "removed",
): DiffLine[] {
  const lines: DiffLine[] = [];
  const valueType = getValueType(val);

  if (valueType === "primitive") {
    lines.push({
      path,
      key,
      depth,
      type,
      oldValue: type === "removed" ? val : undefined,
      newValue: type === "added" ? val : undefined,
    });
  } else if (valueType === "array") {
    const arr = val as unknown[];
    lines.push({
      path,
      key,
      depth,
      type,
      isStructural: true,
      isOpening: true,
    });

    for (let i = 0; i < arr.length; i++) {
      const itemPath = `${path}[${i}]`;
      lines.push(...renderValue(arr[i], itemPath, `[${i}]`, depth + 1, type));
    }

    lines.push({
      path,
      key: "]",
      depth,
      type,
      isStructural: true,
      isOpening: false,
    });
  } else if (valueType === "object") {
    const obj = val as Record<string, unknown>;
    lines.push({
      path,
      key,
      depth,
      type,
      isStructural: true,
      isOpening: true,
    });

    for (const k of Object.keys(obj)) {
      const childPath = path ? `${path}.${k}` : k;
      lines.push(...renderValue(obj[k], childPath, k, depth + 1, type));
    }

    lines.push({
      path,
      key: "}",
      depth,
      type,
      isStructural: true,
      isOpening: false,
    });
  }

  return lines;
}

/**
 * Get the type category of a value
 */
function getValueType(val: unknown): "primitive" | "array" | "object" | "null" {
  if (val === null || val === undefined) return "null";
  if (Array.isArray(val)) return "array";
  if (typeof val === "object") return "object";
  return "primitive";
}

/**
 * Format a primitive value for display
 */
export function formatPrimitiveValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "undefined";
  if (typeof val === "string") {
    // Truncate long strings
    if (val.length > 100) {
      return `"${val.slice(0, 100)}..."`;
    }
    return `"${val}"`;
  }
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return String(val);
  return String(val);
}

/**
 * Get a summary of changes between two values
 */
export function getChangeSummary(oldVal: unknown, newVal: unknown): string {
  const oldType = getValueType(oldVal);
  const newType = getValueType(newVal);

  if (oldType === "null" && newType !== "null") {
    return "added";
  }
  if (oldType !== "null" && newType === "null") {
    return "removed";
  }
  if (oldType !== newType) {
    return "type changed";
  }
  if (oldType === "array") {
    const oldLen = (oldVal as unknown[]).length;
    const newLen = (newVal as unknown[]).length;
    if (oldLen !== newLen) {
      return `${oldLen} → ${newLen} items`;
    }
  }
  return "modified";
}

/**
 * Normalize a value by parsing JSON strings
 */
export function normalizeValue(val: unknown): unknown {
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed === "object" && parsed !== null) {
        return normalizeValue(parsed);
      }
    } catch {
      // Not JSON, return as-is
    }
  }
  if (Array.isArray(val)) {
    return val.map(normalizeValue);
  }
  if (typeof val === "object" && val !== null) {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      result[k] = normalizeValue(v);
    }
    return result;
  }
  return val;
}

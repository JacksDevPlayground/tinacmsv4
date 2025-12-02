import { defineFieldPlugin } from "@tinacms/core";
import React, { useState } from "react";

/**
 * Number Field Plugin - Brutalist Design
 */
export const NumberFieldPlugin = defineFieldPlugin<number>({
  name: "number",
  Component: ({ field, value, onChange, error, disabled }) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
      <div style={styles.fieldWrapper}>
        <label style={styles.label}>
          {field.label || field.name}
          {field.required && <span style={styles.required}>*</span>}
        </label>
        {field.description && (
          <p style={styles.description}>{field.description}</p>
        )}
        <input
          type="number"
          value={value ?? ""}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            const val = e.target.value;
            onChange(val === "" ? 0 : parseFloat(val));
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={disabled}
          placeholder="0"
          style={{
            ...styles.input,
            ...(isFocused ? styles.inputFocus : {}),
            ...(disabled ? styles.inputDisabled : {}),
            ...(error ? styles.inputError : {}),
            fontFamily: "ui-monospace, 'SF Mono', Monaco, monospace",
          }}
        />
        {error && <p style={styles.error}>{error}</p>}
      </div>
    );
  },
  validate: (value, field) => {
    if (field.required && (value === undefined || value === null)) {
      return `${field.label || field.name} is required`;
    }
    if (typeof value !== "number" || isNaN(value)) {
      return `${field.label || field.name} must be a valid number`;
    }
    return null;
  },
  defaultValue: 0,
});

const styles: Record<string, React.CSSProperties> = {
  fieldWrapper: {
    display: "flex",
    flexDirection: "column",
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
  input: {
    width: "100%",
    padding: "12px 16px",
    fontSize: "14px",
    fontFamily: "inherit",
    border: "2px solid #d4d4d4",
    borderRadius: "4px",
    backgroundColor: "#ffffff",
    color: "#0a0a0a",
    outline: "none",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
  },
  inputFocus: {
    borderColor: "#3b82f6",
    boxShadow: "0 0 0 3px rgba(59, 130, 246, 0.2)",
  },
  inputDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
    backgroundColor: "#f5f5f5",
  },
  inputError: {
    borderColor: "#dc2626",
  },
  error: {
    fontSize: "11px",
    color: "#dc2626",
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
};

import { defineFieldPlugin } from '@tinacms/core'
import type React from 'react'
import { useState } from 'react'

/**
 * String Field Plugin - Brutalist Design
 *
 * Features:
 * - Sharp rectangular input
 * - Uppercase monospace label
 * - Strong border focus state
 * - Clean error display
 */
export const StringFieldPlugin = defineFieldPlugin<string>({
  name: 'string',
  Component: ({ field, value, onChange, error, disabled }) => {
    const [isFocused, setIsFocused] = useState(false)
    const inputId = `field-${field.name}`

    return (
      <div style={styles.fieldWrapper}>
        <label htmlFor={inputId} style={styles.label}>
          {field.label || field.name}
          {field.required && <span style={styles.required}>*</span>}
        </label>
        {field.description && <p style={styles.description}>{field.description}</p>}
        <input
          id={inputId}
          type="text"
          value={value || ''}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={disabled}
          placeholder={`Enter ${(field.label || field.name).toLowerCase()}`}
          style={{
            ...styles.input,
            ...(isFocused ? styles.inputFocus : {}),
            ...(disabled ? styles.inputDisabled : {}),
            ...(error ? styles.inputError : {}),
          }}
        />
        {error && <p style={styles.error}>{error}</p>}
      </div>
    )
  },
  validate: (value, field) => {
    if (field.required && !value) {
      return `${field.label || field.name} is required`
    }
    return null
  },
  defaultValue: '',
})

// Shared styles for brutalist design
const styles: Record<string, React.CSSProperties> = {
  fieldWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  label: {
    fontSize: '10px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    color: '#525252',
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  required: {
    color: '#dc2626',
    marginLeft: '4px',
  },
  description: {
    fontSize: '12px',
    color: '#737373',
    margin: 0,
    lineHeight: 1.4,
  },
  input: {
    width: '100%',
    padding: '12px 16px',
    fontSize: '14px',
    fontFamily: 'inherit',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: '#d4d4d4',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: '#0a0a0a',
    outline: 'none',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
  },
  inputFocus: {
    borderColor: '#3b82f6',
    boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.2)',
  },
  inputDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
    backgroundColor: '#f5f5f5',
  },
  inputError: {
    borderColor: '#dc2626',
  },
  error: {
    fontSize: '11px',
    color: '#dc2626',
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
}

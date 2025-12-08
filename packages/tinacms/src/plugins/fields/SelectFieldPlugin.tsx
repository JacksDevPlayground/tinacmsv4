import { type SelectField, defineFieldPlugin } from '@tinacms/core'
import type React from 'react'
import { useState } from 'react'

interface SelectOption {
  label: string
  value: string
}

/**
 * Select Field Plugin - Brutalist Design
 */
export const SelectFieldPlugin = defineFieldPlugin<string>({
  name: 'select',
  Component: ({ field, value, onChange, error, disabled }) => {
    const [isFocused, setIsFocused] = useState(false)

    // Normalize options to { label, value } format
    const normalizedOptions: SelectOption[] = ((field as SelectField).options || []).map(
      (opt: string | SelectOption) => (typeof opt === 'string' ? { label: opt, value: opt } : opt),
    )

    // Check if label should be hidden (explicitly set to undefined in array context)
    const showLabel = field.label !== undefined
    const selectId = `field-${field.name}`

    return (
      <div style={styles.fieldWrapper}>
        {showLabel && (
          <label htmlFor={selectId} style={styles.label}>
            {field.label || field.name}
            {field.required && <span style={styles.required}>*</span>}
          </label>
        )}
        {showLabel && field.description && <p style={styles.description}>{field.description}</p>}
        <div style={styles.selectWrapper}>
          <select
            id={selectId}
            value={value || ''}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={disabled}
            style={{
              ...styles.select,
              ...(isFocused ? styles.selectFocus : {}),
              ...(disabled ? styles.selectDisabled : {}),
              ...(error ? styles.selectError : {}),
            }}
          >
            <option value="" disabled>
              Select {(field.label || field.name || 'option').toLowerCase()}...
            </option>
            {normalizedOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <span style={styles.selectArrow}>▼</span>
        </div>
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
  selectWrapper: {
    position: 'relative',
  },
  select: {
    width: '100%',
    padding: '12px 40px 12px 16px',
    fontSize: '14px',
    fontFamily: 'inherit',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: '#d4d4d4',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: '#0a0a0a',
    outline: 'none',
    appearance: 'none',
    cursor: 'pointer',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
  },
  selectFocus: {
    borderColor: '#3b82f6',
    boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.2)',
  },
  selectDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
    backgroundColor: '#f5f5f5',
  },
  selectError: {
    borderColor: '#dc2626',
  },
  selectArrow: {
    position: 'absolute',
    right: '16px',
    top: '50%',
    transform: 'translateY(-50%)',
    fontSize: '10px',
    color: '#525252',
    pointerEvents: 'none',
  },
  error: {
    fontSize: '11px',
    color: '#dc2626',
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
}

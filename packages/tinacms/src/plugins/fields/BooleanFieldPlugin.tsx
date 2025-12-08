import { defineFieldPlugin } from '@tinacms/core'
import type React from 'react'
import { useState } from 'react'

/**
 * Boolean Field Plugin - Brutalist Design
 * Uses a clean toggle switch instead of a checkbox
 */
export const BooleanFieldPlugin = defineFieldPlugin<boolean>({
  name: 'boolean',
  Component: ({ field, value, onChange, error, disabled }) => {
    const isChecked = Boolean(value)
    const [isFocused, setIsFocused] = useState(false)

    // Check if label should be hidden (explicitly set to undefined in array context)
    const showLabel = field.label !== undefined
    const labelId = `${field.name}-label`

    return (
      <div style={styles.fieldWrapper}>
        <div style={styles.toggleRow}>
          <button
            type="button"
            role="switch"
            aria-checked={isChecked}
            aria-labelledby={showLabel ? labelId : undefined}
            onClick={() => !disabled && onChange(!isChecked)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={disabled}
            style={{
              ...styles.toggle,
              ...(isChecked ? styles.toggleOn : styles.toggleOff),
              ...(isFocused ? styles.toggleFocus : {}),
              ...(disabled ? styles.toggleDisabled : {}),
              ...(error ? styles.toggleError : {}),
            }}
          >
            <span
              style={{
                ...styles.toggleHandle,
                ...(isChecked ? styles.toggleHandleOn : {}),
                transform: isChecked ? 'translateX(16px)' : 'translateX(0)',
              }}
            />
          </button>
          {showLabel && (
            <span id={labelId} style={styles.label}>
              {field.label || field.name}
              {field.required && <span style={styles.required}>*</span>}
            </span>
          )}
        </div>
        {showLabel && field.description && <p style={styles.description}>{field.description}</p>}
        {error && <p style={styles.error}>{error}</p>}
      </div>
    )
  },
  validate: () => null,
  defaultValue: false,
})

const styles: Record<string, React.CSSProperties> = {
  fieldWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  toggleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  toggle: {
    position: 'relative',
    width: '40px',
    height: '24px',
    padding: 0,
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: '#0a0a0a',
    borderRadius: 0,
    cursor: 'pointer',
    outline: 'none',
    transition: 'background-color 0.1s ease, border-color 0.15s ease, box-shadow 0.15s ease',
    flexShrink: 0,
  },
  toggleOff: {
    backgroundColor: '#ffffff',
  },
  toggleOn: {
    backgroundColor: '#0a0a0a',
  },
  toggleDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  toggleFocus: {
    borderColor: '#3b82f6',
    boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.2)',
  },
  toggleError: {
    borderColor: '#dc2626',
    boxShadow: '0 0 0 3px rgba(220, 38, 38, 0.2)',
  },
  toggleHandle: {
    position: 'absolute',
    top: '2px',
    left: '2px',
    width: '16px',
    height: '16px',
    backgroundColor: '#0a0a0a',
    transition: 'transform 0.1s ease, background-color 0.1s ease',
  },
  toggleHandleOn: {
    backgroundColor: '#ffffff',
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
    marginLeft: '52px',
    lineHeight: 1.4,
  },
  error: {
    fontSize: '11px',
    color: '#dc2626',
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
}

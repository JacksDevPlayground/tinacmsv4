import { type ImageField, defineFieldPlugin } from '@tinacms/core'
import { Folder, Image as ImageIcon, Loader2, X } from 'lucide-react'
import type React from 'react'
import { useCallback, useState } from 'react'
import { useTinaStore } from '../../store'
import { MediaPickerModal } from './MediaPickerModal'

// Image file extensions for validation
const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'avif',
  'svg',
  'ico',
  'bmp',
  'tiff',
  'tif',
])

function isImageFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase()
  return ext ? IMAGE_EXTENSIONS.has(ext) : false
}

/**
 * Get the media base URL from window config
 * Falls back to the preview URL (same origin as where Next.js is running)
 */

interface TinaWindowConfig {
  mediaBaseUrl?: string
  previewUrl?: string
  apiUrl?: string
  clientId?: string
  collections?: Array<{
    name: string
    ui?: {
      router?: unknown
      urlBuilder?: (doc: { document: string }) => string
    }
  }>
}

declare global {
  interface Window {
    __TINA_CONFIG__?: TinaWindowConfig
  }
}

function getMediaBaseUrl(): string {
  if (typeof window === 'undefined') return ''

  const config = window.__TINA_CONFIG__

  // If config has a mediaBaseUrl, use it
  if (config?.mediaBaseUrl) {
    return config.mediaBaseUrl
  }

  // Fall back to the preview URL (usually where the Next.js app is running)
  // The admin app runs on a different port (5173 for Vite), but media files
  // are served from the Next.js public folder
  if (config?.previewUrl) {
    return config.previewUrl
  }

  // Default: try to figure out from current location
  // If we're on /admin, the images are likely served from the same origin
  const host = window.location.host
  const protocol = window.location.protocol

  // If we're on the Vite dev server (port 5173), images are served from Next.js (port 3000)
  if (host.includes(':5173')) {
    return `${protocol}//localhost:3000`
  }

  // Otherwise, assume same origin
  return ''
}

/**
 * Resolve an image path to a full URL
 */
function resolveImageUrl(path: string | null | undefined): string {
  if (!path || path.trim() === '') return ''

  // If already a full URL, return as-is
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path
  }

  // Ensure path starts with /
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  // Prepend base URL if needed
  const baseUrl = getMediaBaseUrl()
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath
}

/**
 * Image Field Plugin - Brutalist Design
 *
 * Features:
 * - Image preview when value is set
 * - Click to open media manager modal
 * - Clear button to remove image
 * - Drag and drop support
 * - Upload directly from field
 * - Supports uploadDir option to specify where uploads should go
 */
export const ImageFieldPlugin = defineFieldPlugin<string>({
  name: 'image',
  Component: ({ field, value, onChange, error, disabled }) => {
    const [isFocused, setIsFocused] = useState(false)
    const [isHovered, setIsHovered] = useState(false)
    const [showMediaPicker, setShowMediaPicker] = useState(false)
    const [isDragging, setIsDragging] = useState(false)
    const [isUploading, setIsUploading] = useState(false)

    const mediaPlugin = useTinaStore((state) => state.mediaPlugin)

    // Get uploadDir from field options (if set) - this is where uploads go
    const uploadDir = (field as ImageField).uploadDir

    const handleClear = useCallback(() => {
      onChange('')
    }, [onChange])

    const handleUpload = useCallback(
      async (files: FileList | File[]) => {
        if (!mediaPlugin || disabled) return

        const file = files[0]
        if (!file) return

        // Validate it's an image
        if (!file.type.startsWith('image/') && !isImageFile(file.name)) {
          console.error('Not an image file')
          return
        }

        setIsUploading(true)
        try {
          // Upload to uploadDir if specified, otherwise root
          const uploaded = await mediaPlugin.upload(file, uploadDir || '/')
          onChange(uploaded.src)
        } catch (err) {
          console.error('Upload failed:', err)
        } finally {
          setIsUploading(false)
        }
      },
      [mediaPlugin, uploadDir, onChange, disabled],
    )

    // Drag and drop handlers
    const handleDragOver = useCallback(
      (e: React.DragEvent) => {
        e.preventDefault()
        if (!disabled) setIsDragging(true)
      },
      [disabled],
    )

    const handleDragLeave = useCallback((e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
    }, [])

    const handleDrop = useCallback(
      (e: React.DragEvent) => {
        e.preventDefault()
        setIsDragging(false)
        if (disabled) return

        const files = Array.from(e.dataTransfer.files).filter(
          (f) => f.type.startsWith('image/') || isImageFile(f.name),
        )
        if (files.length > 0) {
          handleUpload(files)
        }
      },
      [disabled, handleUpload],
    )

    const handleSelectImage = useCallback(
      (src: string) => {
        onChange(src)
      },
      [onChange],
    )

    const hasImage = value && value.trim() !== ''
    const labelId = `field-${field.name}-label`

    return (
      <div style={styles.fieldWrapper}>
        <span id={labelId} style={styles.label}>
          {field.label || field.name}
          {field.required && <span style={styles.required}>*</span>}
        </span>
        {field.description && <p style={styles.description}>{field.description}</p>}

        {/* Image preview / upload area */}
        <button
          type="button"
          aria-labelledby={labelId}
          style={{
            ...styles.imageContainer,
            ...(isFocused ? styles.imageContainerFocus : {}),
            ...(isDragging ? styles.imageContainerDrag : {}),
            ...(error ? styles.imageContainerError : {}),
            ...(disabled ? styles.imageContainerDisabled : {}),
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          disabled={disabled}
          onClick={() => !disabled && setShowMediaPicker(true)}
        >
          {hasImage ? (
            <>
              <img
                src={resolveImageUrl(value)}
                alt={field.label || field.name}
                style={styles.imagePreview}
                onError={(e) => {
                  // Show broken image placeholder instead of hiding
                  const img = e.target as HTMLImageElement
                  img.style.objectFit = 'none'
                  img.style.backgroundColor = '#f5f5f5'
                  // Set to a data URL placeholder instead of hiding
                  img.src =
                    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23999' stroke-width='1.5'%3E%3Crect x='3' y='3' width='18' height='18' rx='2'/%3E%3Cline x1='9' y1='15' x2='15' y2='9'/%3E%3Cline x1='9' y1='9' x2='15' y2='15'/%3E%3C/svg%3E"
                  img.style.padding = '40px'
                  img.style.width = '100%'
                  img.style.height = '160px'
                }}
              />
              {/* Hover overlay with actions */}
              {(isHovered || isFocused) && !disabled && (
                <div style={styles.imageOverlay}>
                  <button
                    type="button"
                    style={styles.overlayButton}
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowMediaPicker(true)
                    }}
                  >
                    <Folder size={16} />
                    <span>Change</span>
                  </button>
                  <button
                    type="button"
                    style={{ ...styles.overlayButton, ...styles.clearButton }}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleClear()
                    }}
                  >
                    <X size={16} />
                    <span>Remove</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <div style={styles.placeholder}>
              {isUploading ? (
                <>
                  <Loader2 size={32} style={{ animation: 'spin 1s linear infinite' }} />
                  <span style={styles.placeholderText}>Uploading...</span>
                </>
              ) : (
                <>
                  <ImageIcon size={32} style={{ opacity: 0.4 }} />
                  <span style={styles.placeholderText}>
                    {isDragging ? 'Drop image here' : 'Click to select or drag image'}
                  </span>
                </>
              )}
            </div>
          )}
        </button>

        {/* Current value display */}
        {hasImage && (
          <div style={styles.pathDisplay}>
            <span style={styles.pathLabel}>Path:</span>
            <span style={styles.pathValue}>{value}</span>
          </div>
        )}

        {error && <p style={styles.error}>{error}</p>}

        {/* Media Picker Modal */}
        <MediaPickerModal
          isOpen={showMediaPicker}
          onClose={() => setShowMediaPicker(false)}
          onSelect={handleSelectImage}
          initialPath="/"
          uploadDir={uploadDir}
          title="Select Image"
          imagesOnly={true}
        />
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

// Keyframe animation for spinner (inline style workaround)
const spinKeyframes = `
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
`

// Inject keyframes into document
if (typeof document !== 'undefined') {
  const existingStyle = document.getElementById('image-field-plugin-styles')
  if (!existingStyle) {
    const style = document.createElement('style')
    style.id = 'image-field-plugin-styles'
    style.textContent = spinKeyframes
    document.head.appendChild(style)
  }
}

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
  imageContainer: {
    position: 'relative',
    width: '100%',
    minHeight: '160px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: '#d4d4d4',
    borderRadius: '4px',
    backgroundColor: '#fafafa',
    cursor: 'pointer',
    overflow: 'hidden',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainerFocus: {
    borderColor: '#3b82f6',
    boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.2)',
  },
  imageContainerDrag: {
    borderColor: '#EC4815',
    backgroundColor: '#fff7ed',
  },
  imageContainerError: {
    borderColor: '#dc2626',
  },
  imageContainerDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  imagePreview: {
    width: '100%',
    height: '160px',
    objectFit: 'contain',
    backgroundColor: '#f5f5f5',
  },
  imageOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
  },
  overlayButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 12px',
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#ffffff',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: '4px',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  clearButton: {
    backgroundColor: 'rgba(220, 38, 38, 0.8)',
    borderColor: 'rgba(220, 38, 38, 0.9)',
  },
  placeholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '24px',
    color: '#a3a3a3',
  },
  placeholderText: {
    fontSize: '12px',
    textAlign: 'center',
  },
  pathDisplay: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    backgroundColor: '#f5f5f5',
    borderRadius: '4px',
    fontSize: '11px',
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  pathLabel: {
    color: '#737373',
    fontWeight: 600,
  },
  pathValue: {
    color: '#0a0a0a',
    wordBreak: 'break-all',
  },
  error: {
    fontSize: '11px',
    color: '#dc2626',
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
}

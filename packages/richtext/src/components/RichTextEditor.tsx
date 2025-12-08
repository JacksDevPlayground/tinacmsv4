// =============================================================================
// @tinacms/richtext - Plate.js Rich Text Editor (v49 - platejs)
// =============================================================================

import { Plate, PlateContent, usePlateEditor } from 'platejs/react'
import type { PlateEditor } from 'platejs/react'
import { useEffect } from 'react'

// Plate.js value is an array of nodes (elements with children)
// Using unknown for now since platejs types may vary by version
export type RichTextValue = unknown

export interface RichTextEditorProps {
  value?: RichTextValue
  onChange?: (value: RichTextValue) => void
  placeholder?: string
  readOnly?: boolean
}

/**
 * Rich text editor component powered by Plate.js v49 (platejs)
 *
 * @example
 * ```tsx
 * import { RichTextEditor } from "@tinacms/richtext";
 *
 * function MyEditor() {
 *   const [value, setValue] = useState([{ type: "p", children: [{ text: "" }] }]);
 *
 *   return (
 *     <RichTextEditor
 *       value={value}
 *       onChange={setValue}
 *       placeholder="Start writing..."
 *     />
 *   );
 * }
 * ```
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Start writing...',
  readOnly = false,
}: RichTextEditorProps) {
  const editor = usePlateEditor({
    value: value || [{ type: 'p', children: [{ text: '' }] }],
    // biome-ignore lint/suspicious/noExplicitAny: platejs usePlateEditor has complex generic types that vary by version
  } as any)

  // Listen for editor changes
  useEffect(() => {
    if (!onChange || !editor) return

    const handleChange = () => {
      onChange(editor.children)
    }

    // In Plate v49 (platejs), we need to listen to the editor's operations
    // This is a simplified approach - in production you'd use editor.operations
    const interval = setInterval(() => {
      if (JSON.stringify(editor.children) !== JSON.stringify(value)) {
        handleChange()
      }
    }, 100)

    return () => clearInterval(interval)
  }, [editor, onChange, value])

  return (
    <div className="tina-richtext-editor">
      <Plate editor={editor}>
        <PlateContent placeholder={placeholder} readOnly={readOnly} className="editor-container" />
      </Plate>
    </div>
  )
}

export { Plate, PlateContent, usePlateEditor, type PlateEditor }

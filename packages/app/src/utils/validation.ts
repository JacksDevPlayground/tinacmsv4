import type { ArrayField, Field, ObjectField, SelectField, SelectOption } from '@tinacms/core'
import { z } from 'zod'

/**
 * Generate a Zod schema for a single field
 */
function generateFieldSchema(field: Field): z.ZodTypeAny {
  const fieldLabel = field.label || field.name

  switch (field.type) {
    case 'string':
      if (field.required) {
        return z
          .string({ message: `${fieldLabel} is required` })
          .min(1, { message: `${fieldLabel} is required` })
      }
      return z.string().optional().nullable()

    case 'number':
      if (field.required) {
        return z.number({
          message: `${fieldLabel} is required and must be a number`,
        })
      }
      return z.number().optional().nullable()

    case 'boolean':
      // Booleans are always valid - they default to false if not set
      // A "required" boolean just means it must be a boolean value (true or false)
      // We use preprocess to convert undefined/null to false
      return z.preprocess((val) => (val === undefined || val === null ? false : val), z.boolean())

    case 'datetime':
      if (field.required) {
        return z.union([z.string().min(1, { message: `${fieldLabel} is required` }), z.date()], {
          message: `${fieldLabel} is required`,
        })
      }
      return z.union([z.string(), z.date()]).optional().nullable()

    case 'select': {
      const selectField = field as SelectField
      const validValues = (selectField.options || []).map((opt: SelectOption) =>
        typeof opt === 'string' ? opt : opt.value,
      )

      if (field.required) {
        if (validValues.length > 0) {
          return z.enum(validValues as [string, ...string[]], {
            message: `${fieldLabel} is required`,
          })
        }
        return z
          .string({ message: `${fieldLabel} is required` })
          .min(1, { message: `${fieldLabel} is required` })
      }
      if (validValues.length > 0) {
        return z
          .enum(validValues as [string, ...string[]])
          .optional()
          .nullable()
      }
      return z.string().optional().nullable()
    }

    case 'image':
      if (field.required) {
        return z
          .string({ message: `${fieldLabel} is required` })
          .min(1, { message: `${fieldLabel} is required` })
      }
      return z.string().optional().nullable()

    case 'reference':
      if (field.required) {
        return z
          .string({ message: `${fieldLabel} is required` })
          .min(1, { message: `${fieldLabel} is required` })
      }
      return z.string().optional().nullable()

    case 'object': {
      const objectField = field as ObjectField
      if (objectField.fields && objectField.fields.length > 0) {
        // Recursively generate schema for nested fields
        const nestedSchema = generateSchemaFromFields(objectField.fields)

        if (field.required) {
          // For required objects, preprocess to handle JSON strings
          return z.preprocess((val) => {
            // Parse JSON string if needed
            if (typeof val === 'string') {
              if (val.trim().startsWith('{')) {
                try {
                  return JSON.parse(val)
                } catch {
                  return null
                }
              }
              if (val.trim() === '') {
                return undefined
              }
            }
            return val
          }, nestedSchema)
        }

        // For optional objects, allow undefined, null, empty object, or valid object
        return z.preprocess((val) => {
          if (val === undefined || val === null) {
            return undefined
          }
          if (typeof val === 'string') {
            if (val.trim() === '') {
              return undefined
            }
            if (val.trim().startsWith('{')) {
              try {
                const parsed = JSON.parse(val)
                // Treat empty objects as undefined for optional fields
                if (
                  Object.keys(parsed).length === 0 ||
                  Object.values(parsed).every((v) => v === undefined || v === null || v === '')
                ) {
                  return undefined
                }
                return parsed
              } catch {
                return undefined
              }
            }
          }
          // Check if it's an empty object
          if (
            typeof val === 'object' &&
            val !== null &&
            (Object.keys(val).length === 0 ||
              Object.values(val).every((v) => v === undefined || v === null || v === ''))
          ) {
            return undefined
          }
          return val
        }, nestedSchema.optional().nullable())
      }
      // Object fields without nested field definitions cannot be validated - use permissive schema
      return z.unknown()
    }

    case 'array': {
      const arrayField = field as ArrayField
      if (arrayField.itemField) {
        // Generate schema for array items
        const itemSchema = generateFieldSchema(arrayField.itemField)

        // Create a preprocessing step to handle JSON strings in array items
        const preprocessArray = (val: unknown) => {
          if (!Array.isArray(val)) {
            return val
          }
          // Parse any JSON strings in the array
          return val.map((item: unknown) => {
            if (typeof item === 'string' && item.trim().startsWith('{')) {
              try {
                return JSON.parse(item)
              } catch {
                return item
              }
            }
            return item
          })
        }

        if (field.required) {
          // Required array must have at least one item
          return z.preprocess(
            preprocessArray,
            z.array(itemSchema).min(1, {
              message: `${fieldLabel} requires at least one item`,
            }),
          )
        }

        return z.preprocess(preprocessArray, z.array(itemSchema)).optional().nullable()
      }
      // Array fields without itemField definitions cannot be validated - use permissive schema
      return z.unknown()
    }

    case 'rich-text':
      // Rich text is complex, skip deep validation for now - use permissive schema
      return z.unknown()

    default:
      // Unknown field types cannot be validated - use permissive schema
      return z.unknown()
  }
}

/**
 * Generate a Zod schema from field definitions
 */
// biome-ignore lint/suspicious/noExplicitAny: Zod object shapes require dynamic any types
export function generateSchemaFromFields(fields: Field[]): z.ZodObject<any> {
  const shape: Record<string, z.ZodTypeAny> = {}

  for (const field of fields) {
    shape[field.name] = generateFieldSchema(field)
  }

  return z.object(shape)
}

/**
 * Format a field path for display
 * e.g., ["links", 0, "text"] -> "Links > Item 1 > Text"
 */
function formatFieldPath(path: (string | number)[], fields: Field[]): string {
  const parts: string[] = []
  let currentFields = fields

  for (let i = 0; i < path.length; i++) {
    const segment = path[i]

    if (typeof segment === 'number') {
      // Array index
      parts.push(`Item ${segment + 1}`)
    } else if (typeof segment === 'string') {
      // Field name - find the field definition
      const field = currentFields.find((f) => f.name === segment)
      if (field) {
        parts.push(field.label || field.name)

        // Update currentFields for nested navigation
        if (field.type === 'object' && (field as ObjectField).fields) {
          currentFields = (field as ObjectField).fields
        } else if (field.type === 'array' && (field as ArrayField).itemField?.type === 'object') {
          const itemField = (field as ArrayField).itemField as ObjectField
          if (itemField.fields) {
            currentFields = itemField.fields
          }
        }
      } else {
        parts.push(segment)
      }
    }
  }

  return parts.join(' > ')
}

/**
 * Validate form data against a schema
 */
export function validateFormData(
  schema: z.ZodObject<z.ZodRawShape>,
  data: Record<string, unknown>,
  fields?: Field[],
): {
  success: boolean
  errors: Record<string, string>
  data?: Record<string, unknown>
} {
  const result = schema.safeParse(data)

  if (result.success) {
    return {
      success: true,
      errors: {},
      data: result.data,
    }
  }

  // Format Zod errors into field-level error messages
  const errors: Record<string, string> = {}

  for (const issue of result.error.issues) {
    // Build the full field path
    // Zod paths can contain numbers for array indices, but also symbols potentially
    // We filter to only string | number
    const pathParts = issue.path.filter(
      (p): p is string | number => typeof p === 'string' || typeof p === 'number',
    )

    // Convert path to string format (e.g., "links[0].text" or "seo.metaTitle")
    const fieldPath = pathParts
      .map((p: string | number, i: number) => {
        if (typeof p === 'number') {
          return `[${p}]`
        }
        return i === 0 ? p : `.${p}`
      })
      .join('')

    if (fieldPath && !errors[fieldPath]) {
      // Create a more descriptive error message
      let message = issue.message

      // If we have field definitions, try to create a more helpful path
      if (fields && pathParts.length > 1) {
        const readablePath = formatFieldPath(pathParts, fields)
        if (readablePath) {
          // Append the readable path context if the message is generic
          if (
            message === 'Required' ||
            message.includes('Invalid') ||
            message.includes('expected')
          ) {
            message = `${readablePath}: ${message}`
          }
        }
      }

      errors[fieldPath] = message
    }
  }

  return {
    success: false,
    errors,
  }
}

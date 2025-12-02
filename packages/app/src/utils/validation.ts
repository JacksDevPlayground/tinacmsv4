import { z } from "zod";
import type { Field } from "@tinacms/core";

/**
 * Generate a Zod schema from field definitions
 */
export function generateSchemaFromFields(fields: Field[]): z.ZodObject<any> {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of fields) {
    let fieldSchema: z.ZodTypeAny;

    switch (field.type) {
      case "string":
        fieldSchema = z.string();
        break;

      case "number":
        fieldSchema = z.number({
          message: `${field.label || field.name} must be a number`,
        });
        break;

      case "boolean":
        fieldSchema = z.boolean();
        break;

      case "datetime":
        // Accept both string (ISO format) and Date objects
        fieldSchema = z.union([z.string(), z.date()]);
        break;

      case "select":
        // Get valid values from options
        const selectField = field as any;
        const validValues = (selectField.options || []).map((opt: any) =>
          typeof opt === "string" ? opt : opt.value,
        );

        if (validValues.length > 0) {
          fieldSchema = z.enum(validValues as [string, ...string[]]);
        } else {
          fieldSchema = z.string();
        }
        break;

      case "image":
        fieldSchema = z.string();
        break;

      case "reference":
        fieldSchema = z.string();
        break;

      // Complex types - skip validation for now
      case "rich-text":
      case "object":
      case "array":
        fieldSchema = z.any();
        break;

      default:
        fieldSchema = z.any();
    }

    // Make field optional if not required
    if (!field.required) {
      fieldSchema = fieldSchema.optional().nullable();
    }

    shape[field.name] = fieldSchema;
  }

  return z.object(shape);
}

/**
 * Validate form data against a schema
 */
export function validateFormData(
  schema: z.ZodObject<any>,
  data: Record<string, any>,
): {
  success: boolean;
  errors: Record<string, string>;
  data?: Record<string, any>;
} {
  const result = schema.safeParse(data);

  if (result.success) {
    return {
      success: true,
      errors: {},
      data: result.data,
    };
  }

  // Format Zod errors into field-level error messages
  const errors: Record<string, string> = {};

  for (const issue of result.error.issues) {
    const fieldName = issue.path[0] as string;
    if (fieldName) {
      errors[fieldName] = issue.message;
    }
  }

  return {
    success: false,
    errors,
  };
}

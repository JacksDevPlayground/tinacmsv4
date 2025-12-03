import { z } from "zod";

// =============================================================================
// Base Field Types
// =============================================================================

export const FieldTypeSchema = z.enum([
  "string",
  "number",
  "boolean",
  "datetime",
  "image",
  "rich-text",
  "reference",
  "object",
  "array",
  "select",
]);

export type FieldType = z.infer<typeof FieldTypeSchema>;

// =============================================================================
// Base Field Schema
// =============================================================================

export const BaseFieldSchema = z.object({
  type: FieldTypeSchema,
  name: z.string(),
  label: z.string().optional(),
  description: z.string().optional(),
  required: z.boolean().default(false),
  /** Custom field plugin component name (references defineFieldPlugin) */
  component: z.string().optional(),
  /**
   * Whether this field is searchable (default: true)
   * Set to false to exclude from search index
   */
  searchable: z.boolean().optional(),
  /**
   * Search boost multiplier (default: 1)
   * Higher values make matches in this field rank higher
   * Example: title field might use boost: 2
   */
  searchBoost: z.number().optional(),
});

export type BaseField = z.infer<typeof BaseFieldSchema>;

// =============================================================================
// String Field
// =============================================================================

export const StringFieldSchema = BaseFieldSchema.extend({
  type: z.literal("string"),
  /** Mark as the title field for this collection */
  isTitle: z.boolean().optional(),
});

export type StringField = z.infer<typeof StringFieldSchema>;

// =============================================================================
// Select Field (dropdown/radio options)
// =============================================================================

export const SelectOptionSchema = z.union([
  z.string(),
  z.object({
    label: z.string(),
    value: z.string(),
  }),
]);

export type SelectOption = z.infer<typeof SelectOptionSchema>;

export const SelectFieldSchema = BaseFieldSchema.extend({
  type: z.literal("select"),
  options: z.array(SelectOptionSchema),
});

export type SelectField = z.infer<typeof SelectFieldSchema>;

// =============================================================================
// Number Field
// =============================================================================

export const NumberFieldSchema = BaseFieldSchema.extend({
  type: z.literal("number"),
});

export type NumberField = z.infer<typeof NumberFieldSchema>;

// =============================================================================
// Boolean Field
// =============================================================================

export const BooleanFieldSchema = BaseFieldSchema.extend({
  type: z.literal("boolean"),
});

export type BooleanField = z.infer<typeof BooleanFieldSchema>;

// =============================================================================
// DateTime Field
// =============================================================================

export const DateTimeFieldSchema = BaseFieldSchema.extend({
  type: z.literal("datetime"),
  dateFormat: z.string().optional(),
  timeFormat: z.string().optional(),
});

export type DateTimeField = z.infer<typeof DateTimeFieldSchema>;

// =============================================================================
// Image Field
// =============================================================================

export const ImageFieldSchema = BaseFieldSchema.extend({
  type: z.literal("image"),
  /**
   * Default upload directory for images selected via this field.
   * When set, the media picker will open to this directory and uploads
   * will be placed here by default.
   * Example: "uploads/blog" or "images/products"
   */
  uploadDir: z.string().optional(),
});

export type ImageField = z.infer<typeof ImageFieldSchema>;

// =============================================================================
// Rich Text Field
// =============================================================================

export const RichTextFieldSchema = BaseFieldSchema.extend({
  type: z.literal("rich-text"),
  isBody: z.boolean().optional(),
  templates: z.array(z.any()).optional(), // Will be properly typed later
});

export type RichTextField = z.infer<typeof RichTextFieldSchema>;

// =============================================================================
// Reference Field
// =============================================================================

export const ReferenceFieldSchema = BaseFieldSchema.extend({
  type: z.literal("reference"),
  collections: z.array(z.string()),
});

export type ReferenceField = z.infer<typeof ReferenceFieldSchema>;

// =============================================================================
// Object Field (for nested objects)
// =============================================================================

export const ObjectDisplayTypeSchema = z.enum(["window", "flat", "panel"]);
export type ObjectDisplayType = z.infer<typeof ObjectDisplayTypeSchema>;

export const ObjectFieldSchema: z.ZodType<ObjectField> = BaseFieldSchema.extend(
  {
    type: z.literal("object"),
    /** Nested fields - must have at least one field */
    fields: z.lazy(() => z.array(FieldSchema).nonempty()),
    templates: z.array(z.any()).optional(),
    /** How to display the object in the UI */
    displayType: ObjectDisplayTypeSchema.default("window"),
  },
) as z.ZodType<ObjectField>;

export interface ObjectField extends BaseField {
  type: "object";
  /** Nested fields - must have at least one field */
  fields: [Field, ...Field[]];
  templates?: unknown[];
  /** How to display the object in the UI (default: window) */
  displayType?: ObjectDisplayType;
}

// =============================================================================
// Array Field (for lists of items)
// =============================================================================

export const ArrayDisplayTypeSchema = z.enum(["window", "flat", "panel"]);
export type ArrayDisplayType = z.infer<typeof ArrayDisplayTypeSchema>;

export const ArrayFieldSchema: z.ZodType<ArrayField> = BaseFieldSchema.extend({
  type: z.literal("array"),
  /** The field type for each item in the array */
  itemField: z.lazy(() => FieldSchema),
  /** How to display the array in the UI */
  displayType: ArrayDisplayTypeSchema.default("flat"),
  /** Label for add button */
  addLabel: z.string().optional(),
}) as z.ZodType<ArrayField>;

export interface ArrayField extends BaseField {
  type: "array";
  /** The field type for each item in the array */
  itemField: Field;
  /** How to display the array in the UI */
  displayType: ArrayDisplayType;
  /** Label for add button */
  addLabel?: string;
}

// =============================================================================
// Union Field Schema
// =============================================================================

export const FieldSchema = z.union([
  StringFieldSchema,
  SelectFieldSchema,
  NumberFieldSchema,
  BooleanFieldSchema,
  DateTimeFieldSchema,
  ImageFieldSchema,
  RichTextFieldSchema,
  ReferenceFieldSchema,
  ObjectFieldSchema,
  ArrayFieldSchema,
]);

export type Field =
  | StringField
  | SelectField
  | NumberField
  | BooleanField
  | DateTimeField
  | ImageField
  | RichTextField
  | ReferenceField
  | ObjectField
  | ArrayField;

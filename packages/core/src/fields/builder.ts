import type {
  StringField,
  SelectField,
  SelectOption,
  NumberField,
  BooleanField,
  DateTimeField,
  ImageField,
  RichTextField,
  ReferenceField,
  ObjectField,
  ArrayField,
  ArrayDisplayType,
  Field,
  BaseField,
} from "../types/fields";

// =============================================================================
// Field Builder Types
// =============================================================================

type OmitType<T> = Omit<T, "type">;

/**
 * Base options available on all fields
 */
interface BaseFieldOptions {
  name: string;
  label?: string;
  description?: string;
  required?: boolean;
  /** Custom field plugin component name */
  component?: string;
  /**
   * Whether this field is searchable (default: true)
   * Set to false to exclude from search index
   */
  searchable?: boolean;
  /**
   * Search boost multiplier (default: 1)
   * Higher values make matches in this field rank higher
   */
  searchBoost?: number;
}

type FieldOptions<T extends BaseField> = Omit<
  OmitType<T>,
  | "name"
  | "required"
  | "searchable"
  | "searchBoost"
  | "label"
  | "description"
  | "component"
> &
  BaseFieldOptions;

// =============================================================================
// String Field Options
// =============================================================================

interface StringFieldOptions extends FieldOptions<StringField> {
  /** Mark as the title field for this collection */
  isTitle?: boolean;
}

// =============================================================================
// Select Field Options
// =============================================================================

interface SelectFieldOptions extends Omit<
  FieldOptions<SelectField>,
  "options"
> {
  /** Predefined options for select/radio */
  options: Array<string | { label: string; value: string }>;
}

// =============================================================================
// Number Field Options
// =============================================================================

interface NumberFieldOptions extends FieldOptions<NumberField> {}

// =============================================================================
// Boolean Field Options
// =============================================================================

interface BooleanFieldOptions extends FieldOptions<BooleanField> {}

// =============================================================================
// DateTime Field Options
// =============================================================================

interface DateTimeFieldOptions extends FieldOptions<DateTimeField> {
  dateFormat?: string;
  timeFormat?: string;
}

// =============================================================================
// Image Field Options
// =============================================================================

interface ImageFieldOptions extends FieldOptions<ImageField> {}

// =============================================================================
// Rich Text Field Options
// =============================================================================

interface RichTextFieldOptions extends FieldOptions<RichTextField> {
  isBody?: boolean;
  templates?: unknown[];
}

// =============================================================================
// Reference Field Options
// =============================================================================

interface ReferenceFieldOptions extends FieldOptions<ReferenceField> {
  collections: string[];
}

// =============================================================================
// Object Field Options
// =============================================================================

interface ObjectFieldOptions extends Omit<FieldOptions<ObjectField>, "fields"> {
  fields: Field[];
  templates?: unknown[];
}

// =============================================================================
// Array Field Options
// =============================================================================

interface ArrayFieldOptions extends Omit<
  FieldOptions<ArrayField>,
  "itemField" | "displayType"
> {
  /** The field type for each item in the array */
  itemField: Field;
  /** How to display the array in the UI: 'window' | 'flat' | 'panel' */
  displayType?: ArrayDisplayType;
  /** Label for add button */
  addLabel?: string;
}

// =============================================================================
// Field Builder Helper - The `t` object
// =============================================================================

/**
 * Type-safe field builder for defining schema fields.
 *
 * @example
 * ```ts
 * import { t } from "@tinacms/core";
 *
 * const fields = [
 *   t.string({ name: "title", label: "Title", required: true }),
 *   t.select({ name: "status", options: ["draft", "published"] }),
 *   t.number({ name: "rating", label: "Rating" }),
 *   t.boolean({ name: "featured", label: "Featured" }),
 *   t.datetime({ name: "publishedAt", label: "Published At" }),
 *   t.image({ name: "hero", label: "Hero Image" }),
 *   t.richText({ name: "body", label: "Body", isBody: true }),
 *   t.reference({ name: "author", collections: ["authors"] }),
 *   t.object({
 *     name: "seo",
 *     label: "SEO",
 *     fields: [
 *       t.string({ name: "title" }),
 *       t.string({ name: "description" }),
 *     ],
 *   }),
 * ];
 * ```
 */
export const t = {
  /**
   * Create a string field
   */
  string(options: StringFieldOptions): StringField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "string",
      required,
    };
  },

  /**
   * Create a select field (dropdown/radio with predefined options)
   *
   * @example
   * ```ts
   * t.select({
   *   name: "status",
   *   label: "Status",
   *   options: ["draft", "published", "archived"],
   * })
   *
   * t.select({
   *   name: "category",
   *   label: "Category",
   *   options: [
   *     { label: "Technology", value: "tech" },
   *     { label: "Business", value: "biz" },
   *   ],
   * })
   * ```
   */
  select(options: SelectFieldOptions): SelectField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "select",
      required,
    };
  },

  /**
   * Create a number field
   */
  number(options: NumberFieldOptions): NumberField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "number",
      required,
    };
  },

  /**
   * Create a boolean field
   */
  boolean(options: BooleanFieldOptions): BooleanField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "boolean",
      required,
    };
  },

  /**
   * Create a datetime field
   */
  datetime(options: DateTimeFieldOptions): DateTimeField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "datetime",
      required,
    };
  },

  /**
   * Create an image field
   */
  image(options: ImageFieldOptions): ImageField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "image",
      required,
    };
  },

  /**
   * Create a rich text field (MDX/Markdown)
   */
  richText(options: RichTextFieldOptions): RichTextField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "rich-text",
      required,
    };
  },

  /**
   * Create a reference field (relation to another collection)
   */
  reference(options: ReferenceFieldOptions): ReferenceField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "reference",
      required,
    };
  },

  /**
   * Create an object field (nested fields)
   */
  object(options: ObjectFieldOptions): ObjectField {
    const { required = false, ...rest } = options;
    return {
      ...rest,
      type: "object",
      required,
    } as ObjectField;
  },

  /**
   * Create an array field (list of items)
   *
   * @example
   * ```ts
   * t.array({
   *   name: "tags",
   *   label: "Tags",
   *   itemField: t.string({ name: "tag" }),
   *   displayType: "flat",
   * })
   *
   * t.array({
   *   name: "authors",
   *   label: "Authors",
   *   itemField: t.object({
   *     name: "author",
   *     fields: [
   *       t.string({ name: "name" }),
   *       t.string({ name: "email" }),
   *     ],
   *   }),
   *   displayType: "panel",
   * })
   * ```
   */
  array(options: ArrayFieldOptions): ArrayField {
    const { required = false, displayType = "flat", ...rest } = options;
    return {
      ...rest,
      type: "array",
      required,
      displayType,
    } as ArrayField;
  },
} as const;

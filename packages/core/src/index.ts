// =============================================================================
// @tinacms/core - The Brain
// =============================================================================
// Pure TypeScript & Zod. No React dependencies.

// Config definitions
export { defineConfig, defineCollection } from "./config/define";

// Field builder
export { t } from "./fields/builder";

// Plugin definitions
export {
  defineFieldPlugin,
  defineScreenPlugin,
  defineAuthPlugin,
  defineMediaPlugin,
} from "./types/plugins";

// Validators (Zod-based)
export {
  min,
  max,
  pattern,
  email,
  url,
  slug,
  required,
  string,
  number,
  array,
  date,
  z,
} from "./validators/index";

// Types - Fields
export type {
  FieldType,
  BaseField,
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
} from "./types/fields";

// Types - Config
export type {
  CollectionFormat,
  CollectionUI,
  Collection,
  Permission,
  Role,
  FormHooks,
  LocalConfig,
  CloudConfig,
  TinaConfig,
} from "./types/config";

// Types - Plugins
export type {
  FieldPlugin,
  FieldPluginProps,
  ScreenPlugin,
  AuthPlugin,
  MediaPlugin,
  MediaItem,
  User,
  PluginRegistry,
} from "./types/plugins";

// Zod Schemas (for advanced use cases)
export {
  FieldTypeSchema,
  BaseFieldSchema,
  StringFieldSchema,
  SelectFieldSchema,
  SelectOptionSchema,
  NumberFieldSchema,
  BooleanFieldSchema,
  DateTimeFieldSchema,
  ImageFieldSchema,
  RichTextFieldSchema,
  ReferenceFieldSchema,
  ObjectFieldSchema,
  ArrayFieldSchema,
  ArrayDisplayTypeSchema,
  FieldSchema,
} from "./types/fields";

export {
  CollectionFormatSchema,
  CollectionUISchema,
  CollectionSchema,
  PermissionSchema,
  RoleSchema,
  UserSchema,
  LocalConfigSchema,
  CloudConfigSchema,
  TinaConfigSchema,
} from "./types/config";

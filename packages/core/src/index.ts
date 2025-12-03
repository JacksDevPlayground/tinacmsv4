// =============================================================================
// @tinacms/core - The Brain
// =============================================================================
// Pure TypeScript & Zod. No React dependencies.

// Config definitions
export { defineConfig, defineCollection } from "./config/define";

// Framework adapter
export {
  defineFrameworkAdapter,
  isFrameworkAdapter,
  getAdapterVersion,
} from "./config/define";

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
  ObjectDisplayType,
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
  // Router types for visual editing
  RouterContext,
  RouterResult,
  CollectionRouter,
  // URL builder types for visual editing
  UrlBuilderContext,
  CollectionUrlBuilder,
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

// Types - Framework Adapters
export type {
  UseTinaProps,
  UseTinaResult,
  VisualEditingOptions,
  VisualEditingResult,
  RouterInstance,
  LinkProps,
  RouterAdapter,
  DataFetchingAdapter,
  TinaMarkdownProps,
  FrameworkAdapterDefinition,
  FrameworkAdapter,
  // Iframe communication protocol
  TinaMessageType,
  TinaMessageBase,
  TinaSynMessage,
  TinaSynAckMessage,
  TinaAckMessage,
  TinaRouteChangeMessage,
  TinaDocumentRequestMessage,
  TinaDocumentInfoMessage,
  TinaFormChangeMessage,
  TinaFormSaveMessage,
  TinaFormResetMessage,
  TinaFieldSelectMessage,
  TinaFieldFocusMessage,
  TinaFieldBlurMessage,
  // Status and branch messages (v1.1.0)
  TinaStatusCode,
  TinaStatusMessage,
  TinaBranchSwitchMessage,
  TinaBranchSwitchedMessage,
  TinaErrorMessage,
  TinaMessage,
  TinaConnectionState,
  TinaConnectionInfo,
} from "./types/adapter";

// Iframe protocol helpers
export {
  TINA_PROTOCOL_VERSION,
  generateMessageId,
  createMessageBase,
  isTinaMessage,
} from "./types/adapter";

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
  ObjectDisplayTypeSchema,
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

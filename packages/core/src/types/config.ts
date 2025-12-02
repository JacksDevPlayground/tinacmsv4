import { z } from "zod";
import { FieldSchema } from "./fields";

// =============================================================================
// Collection Types
// =============================================================================

export const CollectionFormatSchema = z.enum([
  "json",
  "md",
  "mdx",
  "yaml",
  "toml",
]);
export type CollectionFormat = z.infer<typeof CollectionFormatSchema>;

export const CollectionUISchema = z.object({
  /** Group name for sidebar navigation (Payload-style grouping) */
  group: z.string().optional(),
  /** Display name in the sidebar */
  label: z.string().optional(),
  /** Icon name from lucide-react */
  icon: z.string().optional(),
  /** Sort order within group */
  order: z.number().optional(),
  /** Whether to show in sidebar */
  hidden: z.boolean().optional(),
  /** Global document (single file, not a list) */
  global: z.boolean().optional(),
  /** Filename field for list display */
  filename: z
    .object({
      readonly: z.boolean().optional(),
      slugify: z
        .function()
        .args(z.record(z.any()))
        .returns(z.string())
        .optional(),
    })
    .optional(),
});

export type CollectionUI = z.infer<typeof CollectionUISchema>;

export const CollectionSchema = z.object({
  /** Unique identifier for the collection */
  name: z.string().min(1, "Collection name cannot be empty"),
  /** Human-readable label */
  label: z.string().min(1, "Collection label cannot be empty"),
  /** Path to content files (relative to project root) */
  path: z.string().min(1, "Collection path cannot be empty"),
  /** File format */
  format: CollectionFormatSchema.default("md"),
  /** Schema fields */
  fields: z
    .array(FieldSchema)
    .min(1, "Collection must have at least one field"),
  /** UI configuration */
  ui: CollectionUISchema.optional(),
  /** Default values for new documents */
  defaultItem: z.record(z.any()).optional(),
  /** Match pattern for files (glob) */
  match: z
    .object({
      include: z.string().optional(),
      exclude: z.string().optional(),
    })
    .optional(),
});

export type Collection = z.infer<typeof CollectionSchema>;

// =============================================================================
// RBAC Types
// =============================================================================

export const PermissionSchema = z.object({
  collections: z.array(z.string()).optional(),
  actions: z.array(z.enum(["create", "read", "update", "delete"])),
});

export type Permission = z.infer<typeof PermissionSchema>;

export const RoleSchema = z.object({
  name: z.string(),
  permissions: z.array(PermissionSchema),
});

export type Role = z.infer<typeof RoleSchema>;

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().optional(),
  role: z.string(),
});

export type User = z.infer<typeof UserSchema>;

// =============================================================================
// Hook Types
// =============================================================================

export interface FormHooks<T = Record<string, unknown>> {
  /** Called before form data is fetched */
  beforeLoad?: () => Promise<void> | void;
  /** Transform data after loading */
  afterLoad?: (data: T) => Promise<T> | T;
  /** Called before form submission */
  beforeSubmit?: (data: T) => Promise<T> | T;
  /** Called after successful submission */
  afterSubmit?: (data: T) => Promise<void> | void;
  /** Called on submission error */
  onError?: (error: Error) => Promise<void> | void;
}

// =============================================================================
// Config Types
// =============================================================================

export const LocalConfigSchema = z.object({
  media: z
    .object({
      publicFolder: z.string().optional().default("public"),
      mediaRoot: z.string().optional().default(""),
    })
    .optional(),
});

export type LocalConfig = z.infer<typeof LocalConfigSchema>;

export const CloudConfigSchema = z.object({
  /** Tina Cloud client ID */
  clientId: z.string(),
  /** Tina Cloud branch */
  branch: z.string().optional(),
  /** Custom API URL */
  apiUrl: z.string().url().optional(),
  /** Token for authentication */
  token: z.string().optional(),
});

export type CloudConfig = z.infer<typeof CloudConfigSchema>;

export const TinaConfigSchema = z.object({
  /** Schema version */
  version: z.literal(1).default(1),
  /** Collections definition */
  collections: z
    .array(CollectionSchema)
    .min(1, "Config must have at least one collection"),
  /** Local development config */
  local: LocalConfigSchema.optional(),
  /** Tina Cloud config (optional) */
  cloud: CloudConfigSchema.optional(),
  /** Build configuration */
  build: z
    .object({
      /** Output directory for generated files */
      outputDir: z.string().default(".tina/__generated__"),
      /** Base path for admin UI */
      basePath: z.string().default("/admin"),
    })
    .optional(),
  /** Search configuration */
  search: z
    .object({
      enabled: z.boolean().default(false),
      indexFields: z.array(z.string()).optional(),
    })
    .optional(),
});

export type TinaConfig = z.infer<typeof TinaConfigSchema>;

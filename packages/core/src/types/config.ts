import { z } from "zod";
import { FieldSchema } from "./fields";
import type { FrameworkAdapter } from "./adapter";

// =============================================================================
// Search Plugin Types (defined here to avoid circular deps with @tinacms/search)
// =============================================================================

/**
 * Search plugin configuration type.
 * The actual SearchPlugin interface is defined in @tinacms/search,
 * but we need a compatible type here for config validation.
 */
export interface SearchPluginConfig {
  /** Plugin type marker */
  __type: "search-plugin";
  /** Plugin name (e.g., 'local', 'algolia') */
  name: string;
}

// =============================================================================
// Router Types for Visual Editing
// =============================================================================

/**
 * Context passed to the router function.
 *
 * The router serves two purposes:
 * 1. **URL → Document**: When `pathname` is provided, identify which document the URL represents
 * 2. **Document → URL**: When `document` is provided, build the preview URL for that document
 */
export interface RouterContext {
  /** The collection this router belongs to */
  collection: string;

  // --- URL → Document (when navigating in iframe) ---
  /** The current URL pathname (e.g., "/posts/hello-world") */
  pathname?: string;
  /** Parsed URL search params */
  searchParams?: Record<string, string>;

  // --- Document → URL (when selecting in admin) ---
  /** The document filename (e.g., "hello-world.mdx") */
  document?: string;
  /** Subfolder path within the collection */
  folder?: string;
}

/**
 * Result from the router function.
 *
 * - When mapping URL → Document: return `{ document, folder? }`
 * - When mapping Document → URL: return `{ path }` or just the path string
 */
export interface RouterResult {
  /** The document filename/slug (without path, may include extension) */
  document?: string;
  /** Subfolder path within the collection */
  folder?: string;
  /** The URL path for previewing this document */
  path?: string;
}

/**
 * Router function type for bidirectional URL ↔ Document mapping.
 *
 * This single function handles both directions:
 * 1. **URL → Document**: Given a `pathname`, return `{ document, folder? }`
 * 2. **Document → URL**: Given a `document`, return `{ path }` or a path string
 *
 * @example
 * ```ts
 * router: ({ pathname, document, folder }) => {
 *   // URL → Document
 *   if (pathname) {
 *     const match = pathname.match(/^\/posts\/(.+)$/);
 *     if (match) return { document: `${match[1]}.mdx` };
 *     return null;
 *   }
 *
 *   // Document → URL
 *   if (document) {
 *     const slug = document.replace(/\.mdx?$/, '');
 *     return { path: folder ? `/posts/${folder}/${slug}` : `/posts/${slug}` };
 *   }
 *
 *   return null;
 * }
 * ```
 */
export type CollectionRouter = (
  context: RouterContext,
) => RouterResult | string | null;

// Keep the old types for backwards compatibility but mark as deprecated
/** @deprecated Use RouterContext with document/folder instead */
export interface UrlBuilderContext {
  document: string;
  collection: string;
  folder?: string;
}

/** @deprecated Use CollectionRouter instead - it now handles both directions */
export type CollectionUrlBuilder = (
  context: UrlBuilderContext,
) => string | null;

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
  /**
   * Router function for visual editing - bidirectional URL ↔ Document mapping.
   * Validated at runtime since it's a function.
   */
  router: z.custom<CollectionRouter>().optional(),
  /**
   * @deprecated Use router instead - it now handles both directions
   */
  urlBuilder: z.custom<CollectionUrlBuilder>().optional(),
});

/** Zod-inferred base type */
type CollectionUIBase = z.infer<typeof CollectionUISchema>;

/**
 * Collection UI configuration with properly typed router function
 */
export interface CollectionUI extends Omit<
  CollectionUIBase,
  "router" | "urlBuilder"
> {
  /**
   * Router function for visual editing - bidirectional URL ↔ Document mapping.
   *
   * When defined, TinaCMS will:
   * 1. Show the site in an iframe preview
   * 2. Use the router to determine which document to edit based on the current URL
   * 3. Use the router to navigate the iframe when a document is selected
   * 4. Sync form changes to the preview in real-time
   *
   * @example Bidirectional blog post routing
   * ```ts
   * router: ({ pathname, document, folder }) => {
   *   // URL → Document (when navigating in iframe)
   *   if (pathname) {
   *     const match = pathname.match(/^\/posts\/(.+)$/);
   *     if (match) return { document: `${match[1]}.mdx` };
   *     return null;
   *   }
   *
   *   // Document → URL (when selecting in admin)
   *   if (document) {
   *     const slug = document.replace(/\.mdx?$/, '');
   *     return { path: folder ? `/posts/${folder}/${slug}` : `/posts/${slug}` };
   *   }
   *
   *   return null;
   * }
   * ```
   */
  router?: CollectionRouter;

  /**
   * @deprecated Use router instead - it now handles both directions
   */
  urlBuilder?: CollectionUrlBuilder;
}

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
    .union([
      z.literal(false), // Explicitly disable search
      z.custom<SearchPluginConfig>(), // Custom search plugin
    ])
    .optional(),
  /**
   * Framework adapter for visual editing
   * Validated at runtime, not by Zod (since it contains functions)
   */
  framework: z.custom<FrameworkAdapter>().optional(),
});

/** Base config type from Zod schema */
type TinaConfigBase = z.infer<typeof TinaConfigSchema>;

/**
 * Full TinaCMS configuration type
 * Includes the framework adapter which is validated at runtime
 */
export interface TinaConfig extends Omit<TinaConfigBase, "framework"> {
  /**
   * Framework adapter for visual editing (React, Vue, Svelte, etc.)
   * Default: React adapter (no config needed)
   *
   * @example
   * ```ts
   * import { vueAdapter } from '@tinacms/vue';
   *
   * export default defineConfig({
   *   framework: vueAdapter,
   *   collections: [...],
   * });
   * ```
   */
  framework?: FrameworkAdapter;
}

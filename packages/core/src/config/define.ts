import { z } from "zod";
import {
  TinaConfigSchema,
  CollectionSchema,
  type TinaConfig,
  type Collection,
} from "../types/config";

/**
 * Define a TinaCMS configuration with full type safety and validation.
 *
 * @example
 * ```ts
 * export default defineConfig({
 *   collections: [
 *     defineCollection({
 *       name: "posts",
 *       label: "Blog Posts",
 *       path: "content/posts",
 *       fields: [
 *         t.string({ name: "title", label: "Title", required: true }),
 *         t.richText({ name: "body", label: "Body", isBody: true }),
 *       ],
 *     }),
 *   ],
 * });
 * ```
 */
export function defineConfig(config: TinaConfig): TinaConfig {
  // Validate the config at runtime
  const result = TinaConfigSchema.safeParse(config);

  if (!result.success) {
    const errors = result.error.errors
      .map((e) => `  - ${e.path.join(".")}: ${e.message}`)
      .join("\n");
    throw new Error(`Invalid TinaCMS configuration:\n${errors}`);
  }

  return result.data;
}

/**
 * Define a collection with type safety.
 *
 * @example
 * ```ts
 * const posts = defineCollection({
 *   name: "posts",
 *   label: "Blog Posts",
 *   path: "content/posts",
 *   format: "mdx",
 *   ui: {
 *     group: "Content",
 *     icon: "FileText",
 *   },
 *   fields: [
 *     t.string({ name: "title", label: "Title", required: true, isTitle: true }),
 *     t.datetime({ name: "date", label: "Date" }),
 *     t.reference({ name: "author", label: "Author", collections: ["authors"] }),
 *     t.richText({ name: "body", label: "Body", isBody: true }),
 *   ],
 * });
 * ```
 */
export function defineCollection(collection: Collection): Collection {
  const result = CollectionSchema.safeParse(collection);

  if (!result.success) {
    const errors = result.error.errors
      .map((e) => `  - ${e.path.join(".")}: ${e.message}`)
      .join("\n");
    throw new Error(`Invalid collection "${collection.name}":\n${errors}`);
  }

  return result.data;
}

import {
  TinaConfigSchema,
  CollectionSchema,
  type TinaConfig,
  type Collection,
} from "../types/config";
import {
  type FrameworkAdapterDefinition,
  type FrameworkAdapter,
  AdapterNameSchema,
} from "../types/adapter";

// =============================================================================
// Adapter Version
// =============================================================================

/** Current framework adapter API version */
const ADAPTER_VERSION = "1.0.0";

// =============================================================================
// defineFrameworkAdapter
// =============================================================================

/**
 * Define a framework adapter for TinaCMS visual editing.
 *
 * Framework adapters provide the bridge between TinaCMS and frontend frameworks
 * like React, Vue, Svelte, etc. They implement framework-specific hooks and
 * components for reactive data binding and visual editing.
 *
 * @example React/Next.js Adapter
 * ```ts
 * import { defineFrameworkAdapter } from '@tinacms/core';
 * import { useState, useEffect } from 'react';
 *
 * export const reactAdapter = defineFrameworkAdapter({
 *   name: 'react',
 *
 *   useTina: ({ query, variables, data: initialData }) => {
 *     const [data, setData] = useState(initialData);
 *     const [isLoading, setIsLoading] = useState(false);
 *     const isEditing = useEditMode();
 *
 *     useEffect(() => {
 *       if (!isEditing) return;
 *       // Subscribe to form changes
 *       return subscribeToForm(query, variables, setData);
 *     }, [query, variables, isEditing]);
 *
 *     return { data, isLoading, isEditing };
 *   },
 *
 *   useVisualEditing: (options) => ({
 *     isEditing: useEditMode(),
 *     selectedField: useSelectedField(),
 *     onClick: (fieldName) => selectField(fieldName),
 *   }),
 * });
 * ```
 *
 * @example Vue/Nuxt Adapter
 * ```ts
 * import { defineFrameworkAdapter } from '@tinacms/core';
 * import { ref, watchEffect } from 'vue';
 *
 * export const vueAdapter = defineFrameworkAdapter({
 *   name: 'vue',
 *
 *   useTina: ({ query, variables, data: initialData }) => {
 *     const data = ref(initialData);
 *     const isLoading = ref(false);
 *     const isEditing = useEditMode();
 *
 *     watchEffect(() => {
 *       if (!isEditing.value) return;
 *       // Subscribe to form changes
 *     });
 *
 *     return { data, isLoading, isEditing };
 *   },
 * });
 * ```
 */
export function defineFrameworkAdapter(
  definition: FrameworkAdapterDefinition,
): FrameworkAdapter {
  // Validate the adapter name
  const nameResult = AdapterNameSchema.safeParse(definition.name);
  if (!nameResult.success) {
    const errors = nameResult.error.errors
      .map((e) => `  - ${e.path.join(".")}: ${e.message}`)
      .join("\n");
    throw new Error(`Invalid framework adapter name:\n${errors}`);
  }

  // Validate required useTina hook
  if (typeof definition.useTina !== "function") {
    throw new Error(
      `Framework adapter "${definition.name}" must provide a useTina hook function`,
    );
  }

  // Validate optional hooks and adapters
  if (
    definition.useVisualEditing !== undefined &&
    typeof definition.useVisualEditing !== "function"
  ) {
    throw new Error(
      `Framework adapter "${definition.name}": useVisualEditing must be a function`,
    );
  }

  if (definition.router !== undefined) {
    if (typeof definition.router.useRouter !== "function") {
      throw new Error(
        `Framework adapter "${definition.name}": router.useRouter must be a function`,
      );
    }
    if (typeof definition.router.navigate !== "function") {
      throw new Error(
        `Framework adapter "${definition.name}": router.navigate must be a function`,
      );
    }
    if (definition.router.Link === undefined) {
      throw new Error(
        `Framework adapter "${definition.name}": router.Link must be provided`,
      );
    }
  }

  if (definition.dataFetching !== undefined) {
    if (
      definition.dataFetching.getStaticProps !== undefined &&
      typeof definition.dataFetching.getStaticProps !== "function"
    ) {
      throw new Error(
        `Framework adapter "${definition.name}": dataFetching.getStaticProps must be a function`,
      );
    }
    if (
      definition.dataFetching.getServerSideProps !== undefined &&
      typeof definition.dataFetching.getServerSideProps !== "function"
    ) {
      throw new Error(
        `Framework adapter "${definition.name}": dataFetching.getServerSideProps must be a function`,
      );
    }
  }

  // Create the finalized adapter
  const adapter: FrameworkAdapter = {
    ...definition,
    __version: ADAPTER_VERSION,
    __type: "framework-adapter" as const,
  };

  // Freeze to prevent modifications
  return Object.freeze(adapter);
}

/**
 * Type guard to check if a value is a FrameworkAdapter
 */
export function isFrameworkAdapter(value: unknown): value is FrameworkAdapter {
  return (
    typeof value === "object" &&
    value !== null &&
    "__type" in value &&
    (value as FrameworkAdapter).__type === "framework-adapter"
  );
}

/**
 * Get the version of a framework adapter
 */
export function getAdapterVersion(adapter: FrameworkAdapter): string {
  return adapter.__version;
}

// =============================================================================
// defineConfig
// =============================================================================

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

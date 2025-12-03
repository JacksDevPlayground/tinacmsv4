import { createYoga } from "graphql-yoga";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { resolve, join, basename, extname } from "node:path";
import {
  readdir,
  readFile,
  stat,
  mkdir,
  copyFile,
  unlink,
  watch,
} from "node:fs/promises";
import { spawn, type Subprocess } from "bun";
import matter from "gray-matter";
import type { TinaConfig, Collection } from "@tinacms/core";
import { generateClient } from "../codegen/client";
import { logger, formatTime } from "../utils/logger";
import { findAvailablePort } from "../utils/ports";
import {
  localSearchPlugin,
  type SearchPlugin,
  type SearchDocument,
  type SearchQueryOptions,
  type SearchCollectionInfo,
} from "@tinacms/search";

const DEFAULT_PORT = 4001;
const DEFAULT_HOST = "localhost";
const DEFAULT_ADMIN_DEV_PORT = 5173;
const CONFIG_EXTENSIONS = ["ts", "tsx", "js", "jsx"];

/**
 * Convert a field definition to the GraphQL CollectionField format
 * Recursively handles nested fields for object types and itemField for arrays
 */
function convertFieldToGraphQL(field: any): any {
  const result: any = {
    name: field.name,
    type: field.type,
    label: field.label ?? field.name,
    description: field.description ?? null,
    required: field.required ?? false,
    component: field.component ?? null,
  };

  // Handle select/radio options
  if (field.type === "select" || field.type === "radio") {
    if (field.options) {
      result.options = field.options.map((opt: any) => {
        if (typeof opt === "string") {
          return { label: opt, value: opt };
        }
        return { label: opt.label ?? opt.value, value: opt.value };
      });
    }
  }

  // Handle object fields - include nested fields
  if (field.type === "object" && field.fields) {
    result.fields = field.fields.map((f: any) => convertFieldToGraphQL(f));
    result.displayType = field.displayType ?? null;
  }

  // Handle reference fields - include collections
  if (field.type === "reference" && field.collections) {
    result.collections = field.collections;
  }

  // Handle array fields - include itemField
  if (field.type === "array") {
    result.displayType = field.displayType ?? null;
    result.addLabel = field.addLabel ?? null;

    if (field.itemField) {
      result.itemField = convertFieldToGraphQL(field.itemField);
    } else if (field.fields) {
      // Array of objects - create a synthetic object itemField
      result.itemField = {
        name: "_item",
        type: "object",
        label: "Item",
        fields: field.fields.map((f: any) => convertFieldToGraphQL(f)),
      };
    }
  }

  return result;
}

export interface DevOptions {
  port?: number;
  host?: string;
  configPath?: string;
  /** Command to start user's dev server */
  command?: string;
  /** Use Vite dev server for admin (HMR) instead of built files */
  adminDev?: boolean;
}

/**
 * Find the tina config file automatically
 */
async function findConfigFile(): Promise<string | null> {
  for (const ext of CONFIG_EXTENSIONS) {
    const configPath = `tina/config.${ext}`;
    const fullPath = resolve(process.cwd(), configPath);
    try {
      await stat(fullPath);
      return configPath;
    } catch {
      // File doesn't exist, try next
    }
  }
  return null;
}

/**
 * Load the TinaCMS config from the project
 */
async function loadConfig(configPath: string): Promise<TinaConfig> {
  const fullPath = resolve(process.cwd(), configPath);

  try {
    // Use dynamic import - Bun handles TypeScript natively
    const module = await import(fullPath);
    return module.default ?? module;
  } catch (error) {
    throw new Error(
      `Failed to load config from ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Create file system resolvers for GraphQL
 */
function createResolvers(config: TinaConfig) {
  return {
    Query: {
      // Collections query - returns all collections
      collections: () => {
        return config.collections.map((col) => ({
          name: col.name,
          label: col.label ?? col.name,
          path: col.path,
          format: col.format ?? "md",
          fields: col.fields.map((f) => convertFieldToGraphQL(f)),
        }));
      },
      // Single collection query
      collection: (_: unknown, args: { name: string }) => {
        const col = config.collections.find((c) => c.name === args.name);
        if (!col) return null;
        return {
          name: col.name,
          label: col.label ?? col.name,
          path: col.path,
          format: col.format ?? "md",
          fields: col.fields.map((f) => convertFieldToGraphQL(f)),
        };
      },
      // Documents query - returns documents in a collection (optionally in a folder)
      // If recursive=true, returns all documents recursively (no folders)
      documents: async (
        _: unknown,
        args: { collection: string; folder?: string; recursive?: boolean },
      ) => {
        const collection = config.collections.find(
          (c) => c.name === args.collection,
        );
        if (!collection) {
          return {
            edges: [],
            totalCount: 0,
            pageInfo: { hasNextPage: false, hasPreviousPage: false },
          };
        }
        if (args.recursive) {
          return listDocumentsRecursively(collection);
        }
        return listDocumentsWithFolders(collection, args.folder);
      },
      // Dynamic resolver for get{Collection}
      ...Object.fromEntries(
        config.collections.map((collection) => [
          `get${pascalCase(collection.name)}`,
          async (_: unknown, args: { relativePath: string }) => {
            return readDocument(collection, args.relativePath);
          },
        ]),
      ),
      // Dynamic resolver for get{Collection}Connection
      ...Object.fromEntries(
        config.collections.map((collection) => [
          `get${pascalCase(collection.name)}Connection`,
          async () => {
            return listDocuments(collection);
          },
        ]),
      ),
    },
    Mutation: {
      // Generic createDocument mutation
      createDocument: async (
        _: unknown,
        args: { collection: string; relativePath: string; data: string },
      ) => {
        const collection = config.collections.find(
          (c) => c.name === args.collection,
        );
        if (!collection) {
          throw new Error(`Collection not found: ${args.collection}`);
        }
        const params = JSON.parse(args.data);
        const doc = await createDocument(collection, args.relativePath, params);
        return {
          id: `${args.collection}/${args.relativePath}`,
          filename: args.relativePath,
          basename: args.relativePath.replace(/\.(md|mdx)$/, ""),
          relativePath: args.relativePath,
          extension: args.relativePath.split(".").pop() || "md",
          isFolder: false,
          title: params.title || args.relativePath,
        };
      },
      // Create folder mutation
      createFolder: async (
        _: unknown,
        args: { collection: string; folderPath: string },
      ) => {
        const collection = config.collections.find(
          (c) => c.name === args.collection,
        );
        if (!collection) {
          throw new Error(`Collection not found: ${args.collection}`);
        }
        const collectionPath = resolve(process.cwd(), collection.path);
        const fullPath = join(collectionPath, args.folderPath);
        await mkdir(fullPath, { recursive: true });
        return {
          name: args.folderPath.split("/").pop() || args.folderPath,
          path: args.folderPath,
        };
      },
      // Delete folder mutation
      deleteFolder: async (
        _: unknown,
        args: { collection: string; folderPath: string },
      ) => {
        const collection = config.collections.find(
          (c) => c.name === args.collection,
        );
        if (!collection) {
          throw new Error(`Collection not found: ${args.collection}`);
        }
        const collectionPath = resolve(process.cwd(), collection.path);
        const fullPath = join(collectionPath, args.folderPath);
        const fs = await import("node:fs/promises");
        await fs.rm(fullPath, { recursive: true });
        return true;
      },
      // Dynamic resolver for create{Collection}
      ...Object.fromEntries(
        config.collections.map((collection) => [
          `create${pascalCase(collection.name)}`,
          async (_: unknown, args: { relativePath: string; data: string }) => {
            const params = JSON.parse(args.data);
            return createDocument(collection, args.relativePath, params);
          },
        ]),
      ),
      // Dynamic resolver for update{Collection}
      ...Object.fromEntries(
        config.collections.map((collection) => [
          `update${pascalCase(collection.name)}`,
          async (_: unknown, args: { relativePath: string; data: string }) => {
            const params = JSON.parse(args.data);
            return updateDocument(collection, args.relativePath, params);
          },
        ]),
      ),
      // Dynamic resolver for delete{Collection}
      ...Object.fromEntries(
        config.collections.map((collection) => [
          `delete${pascalCase(collection.name)}`,
          async (_: unknown, args: { relativePath: string }) => {
            return deleteDocument(collection, args.relativePath);
          },
        ]),
      ),
    },
  };
}

/**
 * Pascal case helper
 */
function pascalCase(str: string): string {
  return str
    .split(/[-_\s]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join("");
}

/**
 * Build GraphQL type definitions from config
 */
function buildTypeDefs(config: TinaConfig): string {
  const collections = config.collections;

  // Build common types
  let typeDefs = `
    type Sys {
      filename: String!
      basename: String!
      path: String!
      relativePath: String!
      extension: String!
    }

    type PageInfo {
      hasNextPage: Boolean!
      hasPreviousPage: Boolean!
      startCursor: String
      endCursor: String
    }

    type SelectOption {
      label: String!
      value: String!
    }

    type CollectionField {
      name: String!
      type: String!
      label: String
      description: String
      required: Boolean
      component: String
      options: [SelectOption]
      # For object fields - nested fields
      fields: [CollectionField]
      # For reference fields - referenced collection names
      collections: [String]
      # For array fields - the item field definition
      itemField: CollectionField
      # Display mode for object/array fields
      displayType: String
      # For array fields - add button label
      addLabel: String
    }

    type Collection {
      name: String!
      label: String!
      path: String
      format: String
      fields: [CollectionField!]!
    }

    type DocumentNode {
      id: String!
      filename: String!
      basename: String!
      relativePath: String!
      extension: String!
      isFolder: Boolean!
      title: String
    }

    type DocumentEdge {
      cursor: String!
      node: DocumentNode!
    }

    type DocumentConnection {
      totalCount: Int!
      edges: [DocumentEdge!]!
      pageInfo: PageInfo!
    }

    type Folder {
      name: String!
      path: String!
    }
  `;

  // Build types for each collection
  for (const collection of collections) {
    const typeName = pascalCase(collection.name);
    const fields = collection.fields
      .map((field) => {
        const gqlType = fieldToGraphQLTypeName(field);
        return `  ${field.name}: ${gqlType}`;
      })
      .join("\n");

    typeDefs += `
    type ${typeName} {
      _sys: Sys!
${fields}
    }

    type ${typeName}Edge {
      cursor: String!
      node: ${typeName}
    }

    type ${typeName}Connection {
      totalCount: Int!
      edges: [${typeName}Edge]
      pageInfo: PageInfo!
    }
    `;
  }

  // Build Query type
  const queryFields = collections
    .map((collection) => {
      const typeName = pascalCase(collection.name);
      return `
    get${typeName}(relativePath: String!): ${typeName}
    get${typeName}Connection(first: Int, after: String): ${typeName}Connection`;
    })
    .join("\n");

  typeDefs += `
    type Query {
      collections: [Collection!]!
      collection(name: String!): Collection
      documents(collection: String!, folder: String, recursive: Boolean): DocumentConnection!
${queryFields}
    }
  `;

  // Build Mutation type
  const mutationFields = collections
    .map((collection) => {
      const typeName = pascalCase(collection.name);
      return `
    create${typeName}(relativePath: String!, data: String!): ${typeName}
    update${typeName}(relativePath: String!, data: String!): ${typeName}
    delete${typeName}(relativePath: String!): Boolean`;
    })
    .join("\n");

  typeDefs += `
    type Mutation {
      createDocument(collection: String!, relativePath: String!, data: String!): DocumentNode!
      createFolder(collection: String!, folderPath: String!): Folder!
      deleteFolder(collection: String!, folderPath: String!): Boolean!
${mutationFields}
    }
  `;

  return typeDefs;
}

/**
 * Convert field type to GraphQL type name
 * Note: We make all fields nullable in GraphQL to handle existing content
 * that may not have all required fields. Validation happens on writes.
 */
function fieldToGraphQLTypeName(field: {
  type: string;
  required?: boolean;
  itemField?: any;
}): string {
  let baseType: string;

  switch (field.type) {
    case "string":
    case "select":
    case "datetime":
    case "image":
    case "reference":
    case "rich-text":
      baseType = "String";
      break;
    case "number":
      baseType = "Float";
      break;
    case "boolean":
      baseType = "Boolean";
      break;
    case "array":
      if (field.itemField) {
        const itemType = fieldToGraphQLTypeName(field.itemField);
        baseType = `[${itemType}]`;
      } else {
        baseType = "[String]";
      }
      break;
    case "object":
      baseType = "String"; // JSON string for now
      break;
    default:
      baseType = "String";
  }

  // Always return nullable types for reads to handle existing content
  // Validation happens on mutations
  return baseType;
}

/**
 * Normalize field values based on field definitions
 * - Ensures array fields always return arrays (converts scalars to single-element arrays)
 * - Converts object fields to JSON strings for GraphQL
 * - Returns undefined/null for missing optional fields
 */
function normalizeFieldValue(
  value: unknown,
  field: { type: string; itemField?: any },
): unknown {
  if (field.type === "array") {
    if (value === undefined || value === null) {
      return []; // Return empty array for missing array fields
    }
    if (Array.isArray(value)) {
      // If array items are objects, convert each to JSON string
      if (field.itemField?.type === "object") {
        return value.map((item) =>
          typeof item === "object" && item !== null
            ? JSON.stringify(item)
            : item,
        );
      }
      return value;
    }
    // Convert scalar to single-element array
    return [value];
  }

  if (field.type === "object") {
    // Convert objects to JSON strings for GraphQL
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value === "object") {
      return JSON.stringify(value);
    }
    return value;
  }

  return value;
}

/**
 * Normalize document data based on collection field definitions
 * Recursively handles nested objects and arrays
 */
function normalizeDocumentData(
  data: Record<string, unknown>,
  collection: Collection,
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};

  for (const field of collection.fields) {
    const value = data[field.name];
    normalized[field.name] = normalizeFieldValue(
      value,
      field as { type: string; itemField?: any },
    );
  }

  return normalized;
}

/**
 * Read a single document from the file system
 */
async function readDocument(
  collection: Collection,
  relativePath: string,
): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const filePath = join(collectionPath, relativePath);

  try {
    const content = await readFile(filePath, "utf-8");
    const { data, content: body } = matter(content);

    // Normalize data based on field definitions (ensures arrays are arrays, etc.)
    const normalizedData = normalizeDocumentData(data, collection);

    return {
      ...normalizedData,
      _body: body,
      _sys: {
        filename: relativePath,
        basename: relativePath.replace(/\.(md|mdx)$/, ""),
        breadcrumbs: relativePath.split("/"),
        path: `/${collection.name}/${relativePath}`,
        relativePath,
        extension: relativePath.split(".").pop(),
      },
    };
  } catch (error) {
    throw new Error(`Failed to read document: ${relativePath}`);
  }
}

/**
 * List all documents in a collection
 */
async function listDocuments(collection: Collection): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);

  try {
    const files = await readdir(collectionPath, { recursive: true });
    const docs = await Promise.all(
      files
        .filter((f) => f.endsWith(".md") || f.endsWith(".mdx"))
        .map((f) => readDocument(collection, f)),
    );

    return {
      edges: docs.map((doc, i) => ({
        node: doc,
        cursor: Buffer.from(i.toString()).toString("base64"),
      })),
      pageInfo: {
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: Buffer.from("0").toString("base64"),
        endCursor: Buffer.from(String(docs.length - 1)).toString("base64"),
      },
      totalCount: docs.length,
    };
  } catch (error) {
    return {
      edges: [],
      pageInfo: {
        hasNextPage: false,
        hasPreviousPage: false,
      },
      totalCount: 0,
    };
  }
}

/**
 * List all documents recursively in a collection (no folders, just documents)
 * Used by ReferenceFieldPlugin to get all referenceable documents
 */
async function listDocumentsRecursively(collection: Collection): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const items: Array<{
    id: string;
    filename: string;
    basename: string;
    relativePath: string;
    extension: string;
    isFolder: boolean;
    title: string | null;
  }> = [];

  async function traverse(currentPath: string, relativeTo: string = "") {
    try {
      const entries = await readdir(currentPath, { withFileTypes: true });

      for (const entry of entries) {
        const relativePath = relativeTo
          ? join(relativeTo, entry.name)
          : entry.name;

        if (entry.isDirectory()) {
          // Recurse into subdirectory
          await traverse(join(currentPath, entry.name), relativePath);
        } else if (entry.name.endsWith(".md") || entry.name.endsWith(".mdx")) {
          // It's a markdown file
          const filePath = join(currentPath, entry.name);
          let title: string | null = null;

          try {
            const content = await readFile(filePath, "utf-8");
            const { data } = matter(content);
            title = data.title || null;
          } catch {
            // Ignore read errors
          }

          items.push({
            id: `${collection.name}:${relativePath}`,
            filename: entry.name,
            basename: entry.name.replace(/\.(md|mdx)$/, ""),
            relativePath,
            extension: entry.name.split(".").pop() || "md",
            isFolder: false,
            title,
          });
        }
      }
    } catch {
      // Ignore directory read errors
    }
  }

  await traverse(collectionPath);

  // Sort alphabetically by relativePath
  items.sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  return {
    edges: items.map((item, i) => ({
      node: item,
      cursor: Buffer.from(i.toString()).toString("base64"),
    })),
    pageInfo: {
      hasNextPage: false,
      hasPreviousPage: false,
      startCursor:
        items.length > 0 ? Buffer.from("0").toString("base64") : null,
      endCursor:
        items.length > 0
          ? Buffer.from(String(items.length - 1)).toString("base64")
          : null,
    },
    totalCount: items.length,
  };
}

/**
 * List documents and folders in a collection (with optional folder filter)
 */
async function listDocumentsWithFolders(
  collection: Collection,
  folder?: string | null,
): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const targetPath = folder ? join(collectionPath, folder) : collectionPath;

  try {
    const entries = await readdir(targetPath, { withFileTypes: true });
    const items: Array<{
      id: string;
      filename: string;
      basename: string;
      relativePath: string;
      extension: string;
      isFolder: boolean;
      title: string | null;
    }> = [];

    for (const entry of entries) {
      const relativePath = folder ? join(folder, entry.name) : entry.name;

      if (entry.isDirectory()) {
        // It's a folder
        items.push({
          id: `folder:${relativePath}`,
          filename: entry.name,
          basename: entry.name,
          relativePath,
          extension: "",
          isFolder: true,
          title: entry.name,
        });
      } else if (entry.name.endsWith(".md") || entry.name.endsWith(".mdx")) {
        // It's a markdown file
        const filePath = join(targetPath, entry.name);
        let title: string | null = null;

        try {
          const content = await readFile(filePath, "utf-8");
          const { data } = matter(content);
          title = data.title || null;
        } catch {
          // Ignore read errors
        }

        items.push({
          id: `${collection.name}:${relativePath}`,
          filename: entry.name,
          basename: entry.name.replace(/\.(md|mdx)$/, ""),
          relativePath,
          extension: entry.name.split(".").pop() || "md",
          isFolder: false,
          title,
        });
      }
    }

    // Sort: folders first, then files alphabetically
    items.sort((a, b) => {
      if (a.isFolder && !b.isFolder) return -1;
      if (!a.isFolder && b.isFolder) return 1;
      return a.filename.localeCompare(b.filename);
    });

    return {
      edges: items.map((item, i) => ({
        node: item,
        cursor: Buffer.from(i.toString()).toString("base64"),
      })),
      pageInfo: {
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor:
          items.length > 0 ? Buffer.from("0").toString("base64") : null,
        endCursor:
          items.length > 0
            ? Buffer.from(String(items.length - 1)).toString("base64")
            : null,
      },
      totalCount: items.length,
    };
  } catch (error) {
    return {
      edges: [],
      pageInfo: {
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
      },
      totalCount: 0,
    };
  }
}

/**
 * Update a document
 */
async function updateDocument(
  collection: Collection,
  relativePath: string,
  params: any,
): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const filePath = join(collectionPath, relativePath);

  try {
    const { _body, ...frontmatter } = params;
    const content = matter.stringify(_body || "", frontmatter);
    await Bun.write(filePath, content);

    return readDocument(collection, relativePath);
  } catch (error) {
    throw new Error(`Failed to update document: ${relativePath}`);
  }
}

/**
 * Create a document
 */
async function createDocument(
  collection: Collection,
  relativePath: string,
  params: any,
): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const filePath = join(collectionPath, relativePath);

  try {
    const { _body, ...frontmatter } = params;
    const content = matter.stringify(_body || "", frontmatter);
    await Bun.write(filePath, content);

    return readDocument(collection, relativePath);
  } catch (error) {
    throw new Error(`Failed to create document: ${relativePath}`);
  }
}

/**
 * Delete a document
 */
async function deleteDocument(
  collection: Collection,
  relativePath: string,
): Promise<any> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const filePath = join(collectionPath, relativePath);

  try {
    const doc = await readDocument(collection, relativePath);
    const fs = await import("node:fs/promises");
    await fs.unlink(filePath);
    return doc;
  } catch (error) {
    throw new Error(`Failed to delete document: ${relativePath}`);
  }
}

// =============================================================================
// Media API Functions
// =============================================================================

interface MediaFile {
  id: string;
  filename: string;
  src: string;
  type: string;
  size: number;
  directory: string;
  createdAt: string;
}

/**
 * Get the media directory based on config
 */
function getMediaDir(config: TinaConfig): string {
  const publicFolder = config.local?.media?.publicFolder ?? "public";
  const mediaRoot = config.local?.media?.mediaRoot ?? "";
  return mediaRoot
    ? resolve(process.cwd(), publicFolder, mediaRoot)
    : resolve(process.cwd(), publicFolder);
}

/**
 * Get the public URL path for media files
 */
function getMediaUrlPath(config: TinaConfig): string {
  const mediaRoot = config.local?.media?.mediaRoot ?? "";
  return mediaRoot ? `/${mediaRoot}` : "";
}

/**
 * Get MIME type from file extension
 */
function getMimeType(filename: string): string {
  const ext = extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".json": "application/json",
  };
  return mimeTypes[ext] ?? "application/octet-stream";
}

/**
 * Media item with type that includes folders
 */
interface MediaListItem extends MediaFile {
  isFolder: boolean;
  isProtected: boolean;
}

/**
 * List of protected folder names that cannot be deleted
 * These are typically system folders required for TinaCMS to function
 */
const PROTECTED_FOLDERS = ["admin"];

/**
 * Check if a path is inside a protected folder
 * @param path The path to check (can be a file or folder path)
 * @returns true if the path is in a protected folder
 */
function isPathProtected(path: string): boolean {
  if (!path) return false;
  const parts = path.split("/").filter(Boolean);
  // Check if the first part of the path is a protected folder
  if (parts.length > 0 && PROTECTED_FOLDERS.includes(parts[0]!.toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * List all media files and folders in the media directory (or subdirectory)
 */
async function listMediaFiles(
  config: TinaConfig,
  subPath?: string,
): Promise<MediaListItem[]> {
  const mediaDir = getMediaDir(config);
  const urlPath = getMediaUrlPath(config);
  const items: MediaListItem[] = [];

  // Sanitize subPath to prevent path traversal
  const sanitizedSubPath = subPath
    ? subPath
        .replace(/^\/+|\/+$/g, "")
        .split("/")
        .filter((part) => part !== ".." && part !== ".")
        .join("/")
    : "";

  const targetDir = sanitizedSubPath
    ? join(mediaDir, sanitizedSubPath)
    : mediaDir;
  const urlPrefix = sanitizedSubPath
    ? `${urlPath}/${sanitizedSubPath}`
    : urlPath;

  try {
    await mkdir(targetDir, { recursive: true });
    const entries = await readdir(targetDir, { withFileTypes: true });

    for (const entry of entries) {
      const relativePath = sanitizedSubPath
        ? `${sanitizedSubPath}/${entry.name}`
        : entry.name;

      if (entry.isDirectory()) {
        // It's a folder - check if it's protected
        const isProtected = isPathProtected(relativePath);
        items.push({
          id: `folder:${relativePath}`,
          filename: entry.name,
          src: "",
          type: "folder",
          size: 0,
          directory: sanitizedSubPath || "/",
          createdAt: new Date().toISOString(),
          isFolder: true,
          isProtected,
        });
      } else if (entry.isFile()) {
        // It's a file - check if it's inside a protected folder
        const filePath = join(targetDir, entry.name);
        const fileStat = await stat(filePath);
        const mimeType = getMimeType(entry.name);
        const isProtected = isPathProtected(relativePath);

        items.push({
          id: Buffer.from(relativePath).toString("base64url"),
          filename: entry.name,
          src: `${urlPrefix}/${entry.name}`,
          type: mimeType,
          size: fileStat.size,
          directory: sanitizedSubPath || "/",
          createdAt: fileStat.mtime.toISOString(),
          isFolder: false,
          isProtected,
        });
      }
    }

    // Sort: folders first, then files by creation date (newest first)
    items.sort((a, b) => {
      if (a.isFolder && !b.isFolder) return -1;
      if (!a.isFolder && b.isFolder) return 1;
      if (a.isFolder && b.isFolder) {
        return a.filename.localeCompare(b.filename);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return items;
  } catch (error) {
    logger.warn(`Failed to list media files: ${error}`);
    return [];
  }
}

/**
 * Upload a file to the media directory
 */
async function uploadMediaFile(
  config: TinaConfig,
  file: File,
  directory?: string,
): Promise<MediaFile> {
  const mediaDir = getMediaDir(config);
  const urlPath = getMediaUrlPath(config);

  // Determine target directory (sanitize the path)
  const sanitizedDir = directory
    ? directory.split("/").filter(Boolean).join("/")
    : "";
  const targetDir = sanitizedDir ? join(mediaDir, sanitizedDir) : mediaDir;
  const urlDir = sanitizedDir ? `${urlPath}/${sanitizedDir}` : urlPath;

  // Ensure target directory exists
  await mkdir(targetDir, { recursive: true });

  // Generate unique filename if file already exists
  let filename = file.name;
  let filePath = join(targetDir, filename);

  try {
    await stat(filePath);
    // File exists, add timestamp
    const ext = extname(filename);
    const name = basename(filename, ext);
    filename = `${name}-${Date.now()}${ext}`;
    filePath = join(targetDir, filename);
  } catch {
    // File doesn't exist, use original name
  }

  // Write file to disk
  const arrayBuffer = await file.arrayBuffer();
  await Bun.write(filePath, arrayBuffer);

  const fileStat = await stat(filePath);

  // Build the relative path for ID (includes subdirectory if present)
  const relativePath = sanitizedDir ? `${sanitizedDir}/${filename}` : filename;

  return {
    id: Buffer.from(relativePath).toString("base64url"),
    filename,
    src: `${urlDir}/${filename}`,
    type: file.type || getMimeType(filename),
    size: fileStat.size,
    directory: sanitizedDir || "/",
    createdAt: fileStat.mtime.toISOString(),
  };
}

/**
 * Delete a media file or folder
 * Note: Protected folders and files inside protected folders cannot be deleted
 */
async function deleteMediaFile(
  config: TinaConfig,
  filename: string,
): Promise<{ success: boolean; error?: string }> {
  const mediaDir = getMediaDir(config);
  const filePath = join(mediaDir, filename);

  // Check if this path is protected (either a protected folder or inside one)
  if (isPathProtected(filename)) {
    logger.warn(`Cannot delete protected path: ${filename}`);
    return {
      success: false,
      error: "Cannot delete protected system folder or files within it",
    };
  }

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) {
      const fs = await import("node:fs/promises");
      await fs.rm(filePath, { recursive: true });
    } else {
      await unlink(filePath);
    }
    return { success: true };
  } catch (error) {
    logger.warn(`Failed to delete media file ${filename}: ${error}`);
    return { success: false, error: "Failed to delete file" };
  }
}

/**
 * Create a folder in the media directory
 */
async function createMediaFolder(
  config: TinaConfig,
  folderPath: string,
): Promise<{ name: string; path: string }> {
  const mediaDir = getMediaDir(config);

  // Sanitize folder path - remove leading/trailing slashes and prevent path traversal
  const sanitizedPath = folderPath
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter((part) => part !== ".." && part !== ".")
    .join("/");

  if (!sanitizedPath) {
    throw new Error("Invalid folder path");
  }

  const fullPath = join(mediaDir, sanitizedPath);
  await mkdir(fullPath, { recursive: true });

  return {
    name: sanitizedPath.split("/").pop() || sanitizedPath,
    path: sanitizedPath,
  };
}

// =============================================================================
// Search Indexing Functions
// =============================================================================

/** Global search plugin instance (initialized on server start) */
let searchPlugin: SearchPlugin | null = null;

/**
 * Initialize the search index with the local search plugin
 */
function initSearchIndex(): SearchPlugin {
  searchPlugin = localSearchPlugin();
  return searchPlugin;
}

/**
 * Index all documents from all collections
 */
async function indexAllDocuments(config: TinaConfig): Promise<number> {
  if (!searchPlugin) {
    searchPlugin = initSearchIndex();
  }

  // Notify start of indexing
  await searchPlugin.indexer.onStartIndexing?.();

  let totalDocs = 0;

  for (const collection of config.collections) {
    // Register collection field configuration for search
    // This tells the indexer which fields are searchable and their boost values
    if (searchPlugin.indexer.registerCollection) {
      const collectionInfo: SearchCollectionInfo = {
        name: collection.name,
        label: collection.label,
        path: collection.path,
        fields: collection.fields.map((field) => ({
          name: field.name,
          type: field.type,
          searchable: (field as any).searchable,
          searchBoost: (field as any).searchBoost,
        })),
      };
      searchPlugin.indexer.registerCollection(collectionInfo);
    }

    const docs = await getAllDocumentsForSearch(collection);
    if (docs.length > 0) {
      await searchPlugin.indexer.put(docs);
      totalDocs += docs.length;
    }
  }

  // Notify indexing complete
  await searchPlugin.indexer.onFinishIndexing?.();

  return totalDocs;
}

/**
 * Get all documents in a collection recursively for search indexing
 */
async function getAllDocumentsForSearch(
  collection: Collection,
): Promise<SearchDocument[]> {
  const collectionPath = resolve(process.cwd(), collection.path);
  const docs: SearchDocument[] = [];

  try {
    const files = await readdir(collectionPath, { recursive: true });

    for (const file of files) {
      if (!file.endsWith(".md") && !file.endsWith(".mdx")) continue;

      const filePath = join(collectionPath, file);
      try {
        const content = await readFile(filePath, "utf-8");
        const { data, content: body } = matter(content);

        // Create search document with system fields
        const searchDoc: SearchDocument = {
          _id: `${collection.name}/${file}`,
          _collection: collection.name,
          _relativePath: file,
          _filename: basename(file),
          ...data,
          // Include body excerpt for search (first 500 chars)
          _bodyExcerpt: body.slice(0, 500),
        };

        docs.push(searchDoc);
      } catch (err) {
        // Skip files that can't be read
        logger.warn(`Failed to index ${file}: ${err}`);
      }
    }
  } catch (err) {
    // Collection directory doesn't exist
    logger.warn(`Failed to read collection ${collection.name}: ${err}`);
  }

  return docs;
}

/**
 * Re-index a single document (called on file change)
 */
async function reindexDocument(
  config: TinaConfig,
  collectionName: string,
  relativePath: string,
): Promise<void> {
  if (!searchPlugin) return;

  const collection = config.collections.find((c) => c.name === collectionName);
  if (!collection) return;

  const collectionPath = resolve(process.cwd(), collection.path);
  const filePath = join(collectionPath, relativePath);

  try {
    const content = await readFile(filePath, "utf-8");
    const { data, content: body } = matter(content);

    const searchDoc: SearchDocument = {
      _id: `${collectionName}/${relativePath}`,
      _collection: collectionName,
      _relativePath: relativePath,
      _filename: basename(relativePath),
      ...data,
      _bodyExcerpt: body.slice(0, 500),
    };

    await searchPlugin.indexer.put([searchDoc]);
  } catch (err) {
    // File was probably deleted, remove from index
    await searchPlugin.indexer.del([`${collectionName}/${relativePath}`]);
  }
}

/**
 * Execute a search query
 */
async function executeSearch(
  query: string,
  options?: SearchQueryOptions,
): Promise<any> {
  if (!searchPlugin) {
    throw new Error("Search not initialized");
  }

  return searchPlugin.client.query(query, options);
}

// =============================================================================
// Admin App Functions
// =============================================================================

/**
 * Get the admin app dist directory from the @tinacms/app package
 */
async function getAdminAppDir(): Promise<string | null> {
  const possiblePaths = [
    // When running from monorepo
    resolve(process.cwd(), "node_modules/@tinacms/app/dist/app"),
    // When running from within packages/cli
    resolve(import.meta.dir, "../../../app/dist/app"),
  ];

  for (const path of possiblePaths) {
    try {
      const stats = await stat(path);
      if (stats.isDirectory()) {
        return path;
      }
    } catch {
      // Path doesn't exist, try next
    }
  }

  return null;
}

/**
 * Get the admin app package directory (for running Vite dev server)
 */
async function getAdminAppPackageDir(): Promise<string | null> {
  const possiblePaths = [
    // When running from monorepo
    resolve(process.cwd(), "node_modules/@tinacms/app"),
    // When running from within packages/cli (monorepo dev)
    resolve(import.meta.dir, "../../../app"),
  ];

  for (const path of possiblePaths) {
    try {
      // Check for vite.config.ts to confirm it's the package root
      const viteConfigPath = join(path, "vite.config.ts");
      await stat(viteConfigPath);
      return path;
    } catch {
      // Path doesn't exist, try next
    }
  }

  return null;
}

/**
 * Inject config into admin HTML
 */
function injectConfigIntoHtml(
  html: string,
  config: TinaConfig,
  host: string,
  port: number,
): string {
  const configScript = `<script>
    window.__TINA_CONFIG__ = ${JSON.stringify({
      clientId: config.cloud?.clientId || "local",
      apiUrl: `http://${host}:${port}/graphql`,
      branch: config.cloud?.branch || "main",
      media: {
        publicFolder: config.local?.media?.publicFolder ?? "public",
        mediaRoot: config.local?.media?.mediaRoot ?? "",
      },
    })};
  </script>`;

  return html.replace("</head>", `${configScript}</head>`);
}

/**
 * Generate the window config script for admin HTML
 * Note: Collections with router/urlBuilder functions are imported directly
 * by the admin app via the virtual:tina-config module in Vite
 */
function generateWindowConfig(
  config: TinaConfig,
  host: string,
  port: number,
): string {
  const baseConfig = {
    clientId: config.cloud?.clientId || "local",
    apiUrl: `http://${host}:${port}/graphql`,
    branch: config.cloud?.branch || "main",
    media: {
      publicFolder: config.local?.media?.publicFolder ?? "public",
      mediaRoot: config.local?.media?.mediaRoot ?? "",
    },
  };

  return `window.__TINA_CONFIG__ = ${JSON.stringify(baseConfig)};`;
}

/**
 * Extract asset paths from built HTML
 */
function extractAssetPaths(html: string): {
  js: string | null;
  css: string | null;
} {
  const jsMatch = html.match(/src="([^"]*\.js)"/);
  const cssMatch = html.match(/href="([^"]*\.css)"/);
  return {
    js: jsMatch?.[1] ?? null,
    css: cssMatch?.[1] ?? null,
  };
}

/**
 * Generate admin HTML that loads the production build
 * For HMR development, run the Vite dev server separately: cd packages/app && bun run dev:admin
 */
function generateSmartAdminHtml(
  builtHtml: string,
  config: TinaConfig,
  host: string,
  port: number,
  adminDevPort: number,
): string {
  const assets = extractAssetPaths(builtHtml);
  const jsPath = assets.js || "/admin/assets/index.js";
  const cssPath = assets.css || "/admin/assets/index.css";

  const windowConfigScript = generateWindowConfig(config, host, port);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>TinaCMS Admin</title>
    <link rel="stylesheet" href="${cssPath}" />
    <script>${windowConfigScript}</script>
    <style>
      .loading-fallback {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100vh;
        font-family: system-ui, -apple-system, sans-serif;
        background: #fafafa;
        color: #333;
      }
      .loading-spinner {
        width: 40px;
        height: 40px;
        border: 3px solid #e5e5e5;
        border-top-color: #ec4815;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      .loading-text { margin-top: 16px; color: #888; font-size: 14px; }
    </style>
  </head>
  <body class="tina-tailwind">
    <div id="root">
      <div class="loading-fallback">
        <div class="loading-spinner"></div>
        <div class="loading-text">Loading TinaCMS...</div>
      </div>
    </div>
    <script type="module" src="${jsPath}"></script>
  </body>
</html>`;
}

/**
 * Generate dev HTML that loads from Vite dev server
 */
function generateDevHtml(
  config: TinaConfig,
  host: string,
  port: number,
  adminDevPort: number,
): string {
  const viteUrl = `http://${host}:${adminDevPort}`;
  const windowConfigScript = generateWindowConfig(config, host, port);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>TinaCMS Admin</title>
    <script>${windowConfigScript}</script>
  </head>

  <!-- Vite HMR preamble - must be before body for React Fast Refresh -->
  <script type="module">
    import RefreshRuntime from '${viteUrl}/@react-refresh'
    RefreshRuntime.injectIntoGlobalHook(window)
    window.$RefreshReg$ = () => {}
    window.$RefreshSig$ = () => (type) => type
    window.__vite_plugin_react_preamble_installed__ = true
  </script>
  <script type="module" src="${viteUrl}/@vite/client"></script>
  <script type="module" src="${viteUrl}/src/main.tsx"></script>

  <body class="tina-tailwind">
    <div id="root"></div>
  </body>
</html>`;
}

/**
 * Start Vite dev server for admin app with HMR
 * Port is pre-determined by caller (found via findAvailablePort)
 */
async function startAdminDevServer(
  adminAppPackageDir: string,
  port: number,
  graphqlPort: number,
): Promise<Subprocess | null> {
  try {
    // Start Vite dev server on the specified port
    // Bind to 127.0.0.1 so it properly conflicts with other localhost servers
    // Use the local vite binary from the app's node_modules
    const viteBin = join(adminAppPackageDir, "node_modules", ".bin", "vite");
    const viteProcess = spawn({
      cmd: [
        viteBin,
        "--port",
        port.toString(),
        "--host",
        "127.0.0.1",
        "--strictPort",
      ],
      cwd: adminAppPackageDir,
      // Pass environment variables for the admin app
      env: {
        ...process.env,
        // Project root for virtual:tina-config to find tina/config.ts
        TINA_PROJECT_ROOT: process.cwd(),
        // GraphQL and API URLs injected into the app via Vite's define
        TINA_GRAPHQL_URL: `http://localhost:${graphqlPort}/graphql`,
        TINA_API_URL: `http://localhost:${graphqlPort}`,
      },
      stdout: "inherit",
      stderr: "inherit",
    });

    // Wait for Vite to be ready
    const maxAttempts = 30;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      try {
        const response = await fetch(`http://localhost:${port}/`, {
          method: "HEAD",
          signal: AbortSignal.timeout(200),
        });
        if (response.ok) {
          return viteProcess;
        }
      } catch {
        // Not ready yet, keep waiting
      }
    }

    // Return process even if health check failed - it might still be starting
    return viteProcess;
  } catch (error) {
    logger.warn(`Failed to start admin dev server: ${error}`);
    return null;
  }
}

/**
 * Copy admin app files to public/admin directory
 */
async function generateAdminFiles(
  adminAppDir: string,
  config: TinaConfig,
  host: string,
  port: number,
): Promise<void> {
  const publicAdminDir = resolve(process.cwd(), "public/admin");

  // Create public/admin directory
  await mkdir(publicAdminDir, { recursive: true });

  // Read all files from admin app directory
  const files = await readdir(adminAppDir, { recursive: true });

  // First, find the built index.html to extract asset paths
  let builtHtml = "";
  const indexPath = join(adminAppDir, "index.html");
  try {
    builtHtml = await readFile(indexPath, "utf-8");
  } catch {
    // If no built HTML, we'll use defaults
  }

  for (const file of files) {
    const srcPath = join(adminAppDir, file);
    const destPath = join(publicAdminDir, file);

    // Check if it's a file (not directory)
    const fileStat = await stat(srcPath);
    if (!fileStat.isFile()) {
      await mkdir(destPath, { recursive: true });
      continue;
    }

    // Ensure parent directory exists
    const parentDir = join(
      publicAdminDir,
      file.split("/").slice(0, -1).join("/"),
    );
    if (parentDir !== publicAdminDir) {
      await mkdir(parentDir, { recursive: true });
    }

    // For index.html, generate smart dev/prod loading HTML
    if (basename(file) === "index.html") {
      const smartHtml = generateSmartAdminHtml(
        builtHtml,
        config,
        host,
        port,
        DEFAULT_ADMIN_DEV_PORT,
      );
      await Bun.write(destPath, smartHtml);
    } else {
      await copyFile(srcPath, destPath);
    }
  }
}

/**
 * Start the TinaCMS development server
 */
export async function dev(options: DevOptions = {}): Promise<void> {
  const startTime = Date.now();
  const host = options.host ?? DEFAULT_HOST;
  const preferredPort = options.port ?? DEFAULT_PORT;
  const userCommand = options.command;

  // Find config file if not specified
  const configPath = options.configPath ?? (await findConfigFile());
  if (!configPath) {
    throw new Error(
      `No config file found. Create tina/config.ts or specify --config`,
    );
  }

  logger.info(`Starting TinaCMS development server...`);
  logger.info(`Config: ${configPath}`);

  // Find available port for TinaCMS server
  const port = await findAvailablePort(preferredPort);
  if (port !== preferredPort) {
    logger.info(`Port ${preferredPort} is in use, using port ${port} instead`);
  }

  // Load TinaCMS config
  let config: TinaConfig;
  try {
    config = await loadConfig(configPath);
    logger.success(`✓ Config loaded`);
  } catch (error) {
    logger.error(`Failed to load config: ${error}`);
    throw error;
  }

  // Build GraphQL schema with resolvers
  const typeDefs = buildTypeDefs(config);
  const resolvers = createResolvers(config);
  const schema = makeExecutableSchema({ typeDefs, resolvers });
  logger.success(`✓ GraphQL schema built`);

  // Generate client
  const clientOutputDir = resolve(process.cwd(), "tina/__generated__");
  try {
    await generateClient(config, clientOutputDir, host, port);
    logger.success(`✓ Client generated at tina/__generated__/`);
  } catch (error) {
    logger.warn(`⚠ Failed to generate client: ${error}`);
  }

  // Initialize search index and index all documents
  try {
    initSearchIndex();
    const docCount = await indexAllDocuments(config);
    logger.success(`✓ Search index built (${docCount} documents)`);
  } catch (error) {
    logger.warn(`⚠ Failed to build search index: ${error}`);
  }

  // Start Vite dev server for admin app (HMR support)
  let adminDevProcess: Subprocess | null = null;
  let adminDevPort = DEFAULT_ADMIN_DEV_PORT;
  const adminAppPackageDir = await getAdminAppPackageDir();

  if (adminAppPackageDir) {
    // Find an available port for Vite FIRST
    const foundPort = await findAvailablePort(DEFAULT_ADMIN_DEV_PORT);
    logger.info(
      `   Found available port: ${foundPort} (checked from ${DEFAULT_ADMIN_DEV_PORT})`,
    );
    adminDevPort = foundPort;

    try {
      adminDevProcess = await startAdminDevServer(
        adminAppPackageDir,
        adminDevPort,
        port,
      );
      if (adminDevProcess) {
        logger.success(`✓ Admin dev server started on port ${adminDevPort}`);
      }
    } catch (error) {
      logger.warn(`⚠ Failed to start admin dev server: ${error}`);
    }
  }

  // Generate admin files to public/admin
  const adminAppDir = await getAdminAppDir();
  const publicAdminDir = resolve(process.cwd(), "public/admin");
  await mkdir(publicAdminDir, { recursive: true });

  if (adminDevProcess && adminAppPackageDir) {
    // Vite dev server is running - generate dev HTML that loads from Vite
    const devHtml = generateDevHtml(config, host, port, adminDevPort);
    await Bun.write(join(publicAdminDir, "index.html"), devHtml);
    logger.success(`✓ Admin generated at public/admin/ (dev mode with HMR)`);
  } else if (adminAppDir) {
    // Fallback to production build
    try {
      await generateAdminFiles(adminAppDir, config, host, port);
      logger.success(`✓ Admin generated at public/admin/`);
    } catch (error) {
      logger.warn(`⚠ Failed to generate admin: ${error}`);
    }
  } else {
    logger.warn(
      `⚠ Admin app not found. Run 'bun run build:app' in @tinacms/app`,
    );
  }

  // Create GraphQL Yoga instance
  const yoga = createYoga({
    schema,
    graphqlEndpoint: "/graphql",
    landingPage: true,
    context: { config },
  });

  // Start GraphQL server
  try {
    Bun.serve({
      port,
      hostname: host,

      async fetch(req) {
        const url = new URL(req.url);
        const pathname = url.pathname;

        // GraphQL endpoint
        if (pathname === "/graphql" || pathname === "/graphql/") {
          return yoga.fetch(req);
        }

        // Health check
        if (pathname === "/health") {
          return Response.json({
            status: "ok",
            uptime: Date.now() - startTime,
          });
        }

        // Media API endpoints
        if (pathname === "/api/media" || pathname === "/api/media/") {
          // Add CORS headers for all media requests
          const corsHeaders = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          };

          // Handle OPTIONS preflight
          if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
          }

          // GET - List media files
          if (req.method === "GET") {
            const path = url.searchParams.get("path") || undefined;
            const files = await listMediaFiles(config, path);
            return Response.json(
              { files, currentPath: path || "/" },
              { headers: corsHeaders },
            );
          }

          // POST - Upload media file
          if (req.method === "POST") {
            try {
              const formData = await req.formData();
              const file = formData.get("file") as File | null;
              const directory = formData.get("directory") as string | null;

              if (!file) {
                return Response.json(
                  { error: "No file provided" },
                  { status: 400, headers: corsHeaders },
                );
              }

              const mediaFile = await uploadMediaFile(
                config,
                file,
                directory || undefined,
              );
              return Response.json(
                { file: mediaFile },
                { headers: corsHeaders },
              );
            } catch (error) {
              logger.error(`Upload failed: ${error}`);
              return Response.json(
                { error: "Upload failed" },
                { status: 500, headers: corsHeaders },
              );
            }
          }

          // DELETE - Delete media file
          if (req.method === "DELETE") {
            try {
              const body = await req.json();
              const filename = body.filename as string;

              if (!filename) {
                return Response.json(
                  { error: "No filename provided" },
                  { status: 400, headers: corsHeaders },
                );
              }

              const result = await deleteMediaFile(config, filename);
              if (result.success) {
                return Response.json(
                  { success: true },
                  { headers: corsHeaders },
                );
              } else {
                return Response.json(
                  { error: result.error || "Failed to delete file" },
                  { status: 403, headers: corsHeaders },
                );
              }
            } catch (error) {
              logger.error(`Delete failed: ${error}`);
              return Response.json(
                { error: "Delete failed" },
                { status: 500, headers: corsHeaders },
              );
            }
          }
        }

        // Media folder API endpoint
        if (
          pathname === "/api/media/folder" ||
          pathname === "/api/media/folder/"
        ) {
          const corsHeaders = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          };

          if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
          }

          // POST - Create folder
          if (req.method === "POST") {
            try {
              const body = await req.json();
              const folderPath = body.path as string;

              if (!folderPath) {
                return Response.json(
                  { error: "No folder path provided" },
                  { status: 400, headers: corsHeaders },
                );
              }

              const folder = await createMediaFolder(config, folderPath);
              return Response.json({ folder }, { headers: corsHeaders });
            } catch (error) {
              logger.error(`Folder creation failed: ${error}`);
              return Response.json(
                {
                  error:
                    error instanceof Error
                      ? error.message
                      : "Folder creation failed",
                },
                { status: 500, headers: corsHeaders },
              );
            }
          }
        }

        // Search API endpoint
        if (pathname === "/api/search" || pathname === "/api/search/") {
          const corsHeaders = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          };

          if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
          }

          // GET - Search documents
          if (req.method === "GET") {
            try {
              const query = url.searchParams.get("q") || "";
              const collectionsParam = url.searchParams.get("collections");
              const cursor = url.searchParams.get("cursor") || undefined;
              const limitParam = url.searchParams.get("limit");

              if (!query.trim()) {
                return Response.json(
                  {
                    results: [],
                    total: 0,
                    nextCursor: null,
                    prevCursor: null,
                  },
                  { headers: corsHeaders },
                );
              }

              const options: SearchQueryOptions = {
                collections: collectionsParam
                  ? collectionsParam.split(",")
                  : undefined,
                cursor,
                limit: limitParam ? parseInt(limitParam, 10) : undefined,
              };

              const results = await executeSearch(query, options);
              return Response.json(results, { headers: corsHeaders });
            } catch (error) {
              logger.error(`Search failed: ${error}`);
              return Response.json(
                { error: "Search failed" },
                { status: 500, headers: corsHeaders },
              );
            }
          }
        }

        // 404 for everything else - GraphQL server only
        return new Response("Not Found", { status: 404 });
      },

      error(error) {
        logger.error(`Server error: ${error.message}`);
        return new Response("Internal Server Error", { status: 500 });
      },
    });
  } catch (error) {
    // If port was taken between check and serve, find another port
    const newPort = await findAvailablePort(port + 1);
    logger.info(`Port ${port} became unavailable, using port ${newPort}`);

    Bun.serve({
      port: newPort,
      hostname: host,

      async fetch(req) {
        const url = new URL(req.url);
        const pathname = url.pathname;

        if (pathname === "/graphql" || pathname === "/graphql/") {
          return yoga.fetch(req);
        }

        if (pathname === "/health") {
          return Response.json({
            status: "ok",
            uptime: Date.now() - startTime,
          });
        }

        // Media API endpoints
        if (pathname === "/api/media" || pathname === "/api/media/") {
          const corsHeaders = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          };

          if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
          }

          if (req.method === "GET") {
            const path = url.searchParams.get("path") || undefined;
            const files = await listMediaFiles(config, path);
            return Response.json(
              { files, currentPath: path || "/" },
              { headers: corsHeaders },
            );
          }

          if (req.method === "POST") {
            try {
              const formData = await req.formData();
              const file = formData.get("file") as File | null;
              const directory = formData.get("directory") as string | null;
              if (!file) {
                return Response.json(
                  { error: "No file provided" },
                  { status: 400, headers: corsHeaders },
                );
              }
              const mediaFile = await uploadMediaFile(
                config,
                file,
                directory || undefined,
              );
              return Response.json(
                { file: mediaFile },
                { headers: corsHeaders },
              );
            } catch (error) {
              return Response.json(
                { error: "Upload failed" },
                { status: 500, headers: corsHeaders },
              );
            }
          }

          if (req.method === "DELETE") {
            try {
              const body = await req.json();
              const filename = body.filename as string;
              if (!filename) {
                return Response.json(
                  { error: "No filename provided" },
                  { status: 400, headers: corsHeaders },
                );
              }
              const result = await deleteMediaFile(config, filename);
              return Response.json(
                result.success ? { success: true } : { error: result.error },
                { status: result.success ? 200 : 403, headers: corsHeaders },
              );
            } catch (error) {
              return Response.json(
                { error: "Delete failed" },
                { status: 500, headers: corsHeaders },
              );
            }
          }
        }

        // Media folder API endpoint
        if (
          pathname === "/api/media/folder" ||
          pathname === "/api/media/folder/"
        ) {
          const corsHeaders = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          };

          if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
          }

          if (req.method === "POST") {
            try {
              const body = await req.json();
              const folderPath = body.path as string;
              if (!folderPath) {
                return Response.json(
                  { error: "No folder path provided" },
                  { status: 400, headers: corsHeaders },
                );
              }
              const folder = await createMediaFolder(config, folderPath);
              return Response.json({ folder }, { headers: corsHeaders });
            } catch (error) {
              return Response.json(
                {
                  error:
                    error instanceof Error
                      ? error.message
                      : "Folder creation failed",
                },
                { status: 500, headers: corsHeaders },
              );
            }
          }
        }

        // Search API endpoint (fallback server)
        if (pathname === "/api/search" || pathname === "/api/search/") {
          const corsHeaders = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          };

          if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
          }

          if (req.method === "GET") {
            try {
              const query = url.searchParams.get("q") || "";
              const collectionsParam = url.searchParams.get("collections");
              const cursor = url.searchParams.get("cursor") || undefined;
              const limitParam = url.searchParams.get("limit");

              if (!query.trim()) {
                return Response.json(
                  {
                    results: [],
                    total: 0,
                    nextCursor: null,
                    prevCursor: null,
                  },
                  { headers: corsHeaders },
                );
              }

              const options: SearchQueryOptions = {
                collections: collectionsParam
                  ? collectionsParam.split(",")
                  : undefined,
                cursor,
                limit: limitParam ? parseInt(limitParam, 10) : undefined,
              };

              const results = await executeSearch(query, options);
              return Response.json(results, { headers: corsHeaders });
            } catch (error) {
              return Response.json(
                { error: "Search failed" },
                { status: 500, headers: corsHeaders },
              );
            }
          }
        }

        return new Response("Not Found", { status: 404 });
      },

      error(error) {
        logger.error(`Server error: ${error.message}`);
        return new Response("Internal Server Error", { status: 500 });
      },
    });
  }

  const elapsed = formatTime(Date.now() - startTime);
  logger.success(`\n✨ TinaCMS ready in ${elapsed}`);
  logger.info(`\n   ➜ GraphQL: http://${host}:${port}/graphql`);
  if (adminDevProcess) {
    logger.info(`   ➜ Admin Dev: http://${host}:${adminDevPort}/`);
  }

  // Start user's dev server as child process if command provided
  let userProcess: Subprocess | null = null;

  if (userCommand) {
    logger.info(`\n   Starting: ${userCommand}\n`);

    const parts = userCommand.split(" ");
    const cmd = parts[0];
    const args = parts.slice(1);

    if (cmd) {
      userProcess = spawn({
        cmd: [cmd, ...args],
        cwd: process.cwd(),
        stdout: "inherit",
        stderr: "inherit",
        stdin: "inherit",
      });
    }
  }

  // Handle cleanup on exit
  const cleanup = () => {
    if (userProcess) {
      userProcess.kill();
    }
    if (adminDevProcess) {
      adminDevProcess.kill();
    }
    process.exit(0);
  };

  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
}

/**
 * @tinacms/search - Search plugin system for TinaCMS
 *
 * Provides a pluggable search architecture with:
 * - defineSearchPlugin() for creating custom search providers
 * - localSearchPlugin for in-memory/local search
 * - tinaCloudSearchPlugin for cloud-hosted search (future)
 */

// =============================================================================
// Core Types
// =============================================================================

/**
 * A document that can be indexed for search
 */
export interface SearchDocument {
  /** Unique identifier (usually the file path) */
  _id: string;
  /** Collection this document belongs to */
  _collection: string;
  /** Relative path within the collection */
  _relativePath: string;
  /** File name */
  _filename: string;
  /** All other document fields */
  [key: string]: unknown;
}

/**
 * A search result returned from a query
 */
export interface SearchResult {
  /** Unique identifier */
  _id: string;
  /** Collection name */
  _collection: string;
  /** Relative path */
  _relativePath: string;
  /** File name */
  _filename: string;
  /** Document title (if available) */
  _title?: string;
  /** Search relevance score (0-1, higher is better) */
  _score: number;
  /** Matched field names */
  _matchedFields?: string[];
  /** Snippet/excerpt with highlighted matches */
  _snippet?: string;
}

/**
 * Options for search queries
 */
export interface SearchQueryOptions {
  /** Filter by collection(s) */
  collections?: string[];
  /** Pagination cursor */
  cursor?: string;
  /** Maximum results to return */
  limit?: number;
  /** Fields to search in (default: all indexed fields) */
  fields?: string[];
}

/**
 * Result of a search query
 */
export interface SearchQueryResult {
  /** Matching documents */
  results: SearchResult[];
  /** Total number of matches */
  total: number;
  /** Cursor for next page (null if no more results) */
  nextCursor: string | null;
  /** Cursor for previous page (null if on first page) */
  prevCursor: string | null;
}

/**
 * Field configuration for search indexing
 */
export interface SearchFieldConfig {
  name: string;
  type: string;
  /** Whether this field is searchable (default: true) */
  searchable?: boolean;
  /** Search boost multiplier (default: 1) */
  searchBoost?: number;
}

/**
 * Collection metadata for indexing
 */
export interface SearchCollectionInfo {
  name: string;
  label?: string;
  path?: string;
  fields?: SearchFieldConfig[];
}

// =============================================================================
// Search Plugin Definition
// =============================================================================

/**
 * Indexer interface - handles document indexing
 */
export interface SearchIndexer {
  /**
   * Index one or more documents
   * Called when documents are created or updated
   */
  put: (docs: SearchDocument[]) => Promise<void>;

  /**
   * Remove documents from the index
   * Called when documents are deleted
   */
  del: (ids: string[]) => Promise<void>;

  /**
   * Register field configuration for a collection
   * Called before indexing documents from that collection
   * Allows per-field searchable/boost configuration
   */
  registerCollection?: (collection: SearchCollectionInfo) => void;

  /**
   * Called before a full reindex starts
   * Use this to clear existing index if needed
   */
  onStartIndexing?: () => Promise<void>;

  /**
   * Called after a full reindex completes
   * Use this to commit/flush changes
   */
  onFinishIndexing?: () => Promise<void>;
}

/**
 * Client interface - handles search queries
 */
export interface SearchClient {
  /**
   * Execute a search query
   */
  query: (
    query: string,
    options?: SearchQueryOptions,
  ) => Promise<SearchQueryResult>;

  /**
   * Initialize the client (called once on startup)
   */
  init?: () => Promise<void>;

  /**
   * Clean up resources
   */
  dispose?: () => Promise<void>;
}

/**
 * Search plugin definition
 */
export interface SearchPluginDefinition {
  /** Plugin name (e.g., 'local', 'algolia', 'typesense') */
  name: string;

  /** Indexer for document indexing */
  indexer: SearchIndexer;

  /** Client for search queries */
  client: SearchClient;

  /**
   * Transform a document before indexing
   * Use this to customize what fields are indexed
   */
  transformDocument?: (
    doc: Record<string, unknown>,
    collection: SearchCollectionInfo,
  ) => SearchDocument;

  /**
   * Whether this plugin supports client-side indexing
   * If true, the admin UI can index documents directly
   */
  supportsClientSideIndexing?: boolean;
}

/**
 * A configured search plugin instance
 */
export interface SearchPlugin extends SearchPluginDefinition {
  /** Plugin type marker */
  __type: "search-plugin";
}

// =============================================================================
// defineSearchPlugin
// =============================================================================

/**
 * Create a search plugin from a definition
 *
 * @example
 * ```typescript
 * export const mySearchPlugin = defineSearchPlugin({
 *   name: 'my-search',
 *   indexer: {
 *     put: async (docs) => { ... },
 *     del: async (ids) => { ... },
 *   },
 *   client: {
 *     query: async (query, options) => { ... },
 *   },
 * })
 * ```
 */
export function defineSearchPlugin(
  definition: SearchPluginDefinition,
): SearchPlugin {
  return {
    __type: "search-plugin",
    ...definition,
    // Default transformDocument if not provided
    transformDocument:
      definition.transformDocument ??
      ((doc, collection) => {
        const sys = doc._sys as Record<string, unknown> | undefined;
        return {
          _id: String(sys?.path ?? doc.id ?? ""),
          _collection: collection.name,
          _relativePath: String(sys?.relativePath ?? ""),
          _filename: String(sys?.filename ?? ""),
          ...doc,
        };
      }),
  };
}

/**
 * Check if a value is a SearchPlugin
 */
export function isSearchPlugin(value: unknown): value is SearchPlugin {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as SearchPlugin).__type === "search-plugin"
  );
}

// =============================================================================
// Search Config Type (for TinaConfig)
// =============================================================================

/**
 * Search configuration options
 * - `false` to disable search
 * - `SearchPlugin` for custom search provider
 * - `undefined` for automatic (localSearchPlugin in dev, tinaCloudSearchPlugin in prod)
 */
export type SearchConfig = false | SearchPlugin | undefined;

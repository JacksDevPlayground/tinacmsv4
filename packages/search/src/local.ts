/**
 * Local Search Plugin
 *
 * In-memory search using a simple but effective text matching algorithm.
 * Suitable for small to medium collections (< 10,000 documents).
 *
 * Features:
 * - Full-text search across all indexed fields
 * - Fuzzy matching support
 * - Field boosting (configurable per field via searchBoost)
 * - Field exclusion (configurable per field via searchable: false)
 * - No external dependencies
 */

import {
  defineSearchPlugin,
  type SearchDocument,
  type SearchResult,
  type SearchQueryOptions,
  type SearchQueryResult,
  type SearchPlugin,
  type SearchCollectionInfo,
  type SearchFieldConfig,
} from "./types";

// =============================================================================
// Simple Text Search Engine
// =============================================================================

interface IndexedDocument {
  doc: SearchDocument;
  /** Lowercase searchable text by field */
  searchableFields: Map<string, string>;
  /** Boost multiplier for each field */
  fieldBoosts: Map<string, number>;
  /** All searchable text combined */
  allText: string;
}

/**
 * Simple in-memory search index
 */
class LocalSearchIndex {
  private documents: Map<string, IndexedDocument> = new Map();

  /** Field configuration by collection name */
  private collectionFields: Map<string, Map<string, SearchFieldConfig>> =
    new Map();

  /** System fields to always exclude from indexing */
  private readonly systemFields = new Set([
    "_id",
    "_collection",
    "_relativePath",
    "_filename",
    "_sys",
  ]);

  /**
   * Register field configuration for a collection
   * Call this before indexing documents from that collection
   */
  registerCollection(collection: SearchCollectionInfo): void {
    const fieldMap = new Map<string, SearchFieldConfig>();
    if (collection.fields) {
      for (const field of collection.fields) {
        fieldMap.set(field.name, field);
      }
    }
    this.collectionFields.set(collection.name, fieldMap);
  }

  /**
   * Add or update documents in the index
   */
  put(docs: SearchDocument[]): void {
    for (const doc of docs) {
      const indexed = this.indexDocument(doc);
      if (indexed) {
        this.documents.set(doc._id, indexed);
      }
    }
  }

  /**
   * Remove documents from the index
   */
  del(ids: string[]): void {
    for (const id of ids) {
      this.documents.delete(id);
    }
  }

  /**
   * Clear all documents from the index
   */
  clear(): void {
    this.documents.clear();
    this.collectionFields.clear();
  }

  /**
   * Search the index
   */
  query(queryText: string, options?: SearchQueryOptions): SearchQueryResult {
    const query = queryText.toLowerCase().trim();

    if (!query) {
      return {
        results: [],
        total: 0,
        nextCursor: null,
        prevCursor: null,
      };
    }

    const queryTerms = this.tokenize(query);
    const results: Array<SearchResult & { _rawScore: number }> = [];

    for (const [_id, indexed] of this.documents) {
      // Filter by collection if specified
      if (
        options?.collections?.length &&
        !options.collections.includes(indexed.doc._collection)
      ) {
        continue;
      }

      const score = this.scoreDocument(indexed, queryTerms, options?.fields);

      if (score > 0) {
        const matchedFields = this.findMatchedFields(indexed, queryTerms);
        results.push({
          _id: indexed.doc._id,
          _collection: indexed.doc._collection,
          _relativePath: indexed.doc._relativePath,
          _filename: indexed.doc._filename,
          _title: this.getTitle(indexed.doc),
          _score: score,
          _matchedFields: matchedFields,
          _snippet: this.generateSnippet(indexed, queryTerms),
          _rawScore: score,
        });
      }
    }

    // Sort by score (descending)
    results.sort((a, b) => b._rawScore - a._rawScore);

    // Normalize scores to 0-1 range
    const maxScore = results[0]?._rawScore ?? 1;
    for (const result of results) {
      result._score = result._rawScore / maxScore;
    }

    // Apply pagination
    const limit = options?.limit ?? 20;
    const cursor = options?.cursor ? parseInt(options.cursor, 10) : 0;
    const startIndex = cursor;
    const endIndex = startIndex + limit;
    const paginatedResults = results.slice(startIndex, endIndex);

    return {
      results: paginatedResults.map(({ _rawScore, ...rest }) => rest),
      total: results.length,
      nextCursor: endIndex < results.length ? String(endIndex) : null,
      prevCursor:
        startIndex > 0 ? String(Math.max(0, startIndex - limit)) : null,
    };
  }

  /**
   * Get the number of indexed documents
   */
  get size(): number {
    return this.documents.size;
  }

  // ---------------------------------------------------------------------------
  // Private Methods
  // ---------------------------------------------------------------------------

  private indexDocument(doc: SearchDocument): IndexedDocument | null {
    const searchableFields = new Map<string, string>();
    const fieldBoosts = new Map<string, number>();
    const textParts: string[] = [];

    // Get field config for this document's collection
    const collectionFieldConfig = this.collectionFields.get(doc._collection);

    // Index each field
    for (const [key, value] of Object.entries(doc)) {
      // Always skip system fields
      if (this.systemFields.has(key)) continue;

      // Check field configuration
      const fieldConfig = collectionFieldConfig?.get(key);

      // Determine if field is searchable (default: true)
      const isSearchable = fieldConfig?.searchable !== false;
      if (!isSearchable) continue;

      // Get boost multiplier (default: 1)
      const boost = fieldConfig?.searchBoost ?? 1;

      const text = this.extractText(value);
      if (text) {
        const lowerText = text.toLowerCase();
        searchableFields.set(key, lowerText);
        fieldBoosts.set(key, boost);
        textParts.push(lowerText);
      }
    }

    // Don't index documents with no searchable content
    if (searchableFields.size === 0) {
      return null;
    }

    return {
      doc,
      searchableFields,
      fieldBoosts,
      allText: textParts.join(" "),
    };
  }

  private extractText(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    if (Array.isArray(value)) {
      return value
        .map((v) => this.extractText(v))
        .filter(Boolean)
        .join(" ");
    }
    if (typeof value === "object") {
      // For rich text or nested objects, try to extract text
      const obj = value as Record<string, unknown>;
      if (obj.text) return this.extractText(obj.text);
      if (obj.children) return this.extractText(obj.children);
      return Object.values(obj)
        .map((v: unknown) => this.extractText(v))
        .filter(Boolean)
        .join(" ");
    }
    return "";
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 0);
  }

  private scoreDocument(
    indexed: IndexedDocument,
    queryTerms: string[],
    searchFields?: string[],
  ): number {
    let totalScore = 0;

    for (const term of queryTerms) {
      let termScore = 0;

      // Check specific fields or all fields
      const fieldsToSearch = searchFields
        ? searchFields.filter((f) => indexed.searchableFields.has(f))
        : Array.from(indexed.searchableFields.keys());

      for (const field of fieldsToSearch) {
        const fieldText = indexed.searchableFields.get(field) ?? "";

        if (fieldText.includes(term)) {
          // Base score for a match
          let fieldScore = 1;

          // Boost for exact word match (not just substring)
          const words = fieldText.split(/\s+/);
          if (words.includes(term)) {
            fieldScore *= 1.5;
          }

          // Boost for word start match
          if (words.some((w: string) => w.startsWith(term))) {
            fieldScore *= 1.2;
          }

          // Apply field-specific boost from configuration
          const fieldBoost = indexed.fieldBoosts.get(field) ?? 1;
          fieldScore *= fieldBoost;

          termScore += fieldScore;
        }
      }

      // Fuzzy matching fallback (simple Levenshtein-like)
      if (termScore === 0 && term.length > 3) {
        const fuzzyScore = this.fuzzyMatch(indexed.allText, term);
        termScore = fuzzyScore * 0.5; // Fuzzy matches get lower weight
      }

      totalScore += termScore;
    }

    // Normalize by number of query terms
    return totalScore / queryTerms.length;
  }

  private fuzzyMatch(text: string, term: string): number {
    // Simple fuzzy matching: check if characters appear in order
    let termIndex = 0;
    let matches = 0;

    for (const char of text) {
      if (termIndex < term.length && char === term[termIndex]) {
        matches++;
        termIndex++;
      }
    }

    // Return score based on how many characters matched
    return matches >= term.length * 0.7 ? matches / term.length : 0;
  }

  private findMatchedFields(
    indexed: IndexedDocument,
    queryTerms: string[],
  ): string[] {
    const matched: string[] = [];

    for (const [field, text] of indexed.searchableFields) {
      if (queryTerms.some((term) => text.includes(term))) {
        matched.push(field);
      }
    }

    return matched;
  }

  private generateSnippet(
    indexed: IndexedDocument,
    queryTerms: string[],
  ): string {
    // Find the best field to generate snippet from
    // Prefer fields with higher boost values
    let bestText = "";
    let bestBoost = 0;

    for (const [field, text] of indexed.searchableFields) {
      if (queryTerms.some((term) => text.includes(term))) {
        const boost = indexed.fieldBoosts.get(field) ?? 1;
        if (boost > bestBoost || !bestText) {
          bestText = text;
          bestBoost = boost;
        }
      }
    }

    if (!bestText) return "";

    // Generate a snippet around the first match
    const firstTerm = queryTerms.find((t: string) => bestText.includes(t));
    if (!firstTerm) return bestText.slice(0, 100);

    const matchIndex = bestText.indexOf(firstTerm);
    const snippetStart = Math.max(0, matchIndex - 30);
    const snippetEnd = Math.min(
      bestText.length,
      matchIndex + firstTerm.length + 70,
    );

    let snippet = bestText.slice(snippetStart, snippetEnd);
    if (snippetStart > 0) snippet = "..." + snippet;
    if (snippetEnd < bestText.length) snippet = snippet + "...";

    return snippet;
  }

  private getTitle(doc: SearchDocument): string | undefined {
    return (
      (doc.title as string) ??
      (doc.name as string) ??
      (doc.heading as string) ??
      doc._filename
    );
  }
}

// =============================================================================
// Local Search Plugin
// =============================================================================

/**
 * Create a local search plugin instance
 *
 * @example
 * ```typescript
 * import { localSearchPlugin } from '@tinacms/search'
 *
 * export default defineConfig({
 *   search: localSearchPlugin(),
 *   // ... rest of config
 * })
 * ```
 */
export function localSearchPlugin(): SearchPlugin {
  const index = new LocalSearchIndex();

  return defineSearchPlugin({
    name: "local",

    indexer: {
      put: async (docs) => {
        index.put(docs);
      },

      del: async (ids) => {
        index.del(ids);
      },

      registerCollection: (collection) => {
        index.registerCollection(collection);
      },

      onStartIndexing: async () => {
        index.clear();
      },

      onFinishIndexing: async () => {
        // No-op for in-memory index
        console.log(`[LocalSearch] Indexed ${index.size} documents`);
      },
    },

    client: {
      query: async (query, options) => {
        return index.query(query, options);
      },

      init: async () => {
        // No-op for local index
      },

      dispose: async () => {
        index.clear();
      },
    },

    supportsClientSideIndexing: true,
  });
}

/**
 * Create a local search plugin that uses an HTTP API for queries
 * Used when the index lives on the server (CLI) and the client (admin) queries it
 */
export function createLocalSearchClient(apiUrl: string): SearchPlugin {
  return defineSearchPlugin({
    name: "local-client",

    indexer: {
      // Client-side doesn't index directly
      put: async () => {},
      del: async () => {},
    },

    client: {
      query: async (query, options) => {
        const params = new URLSearchParams();
        params.set("q", query);
        if (options?.collections?.length) {
          params.set("collections", options.collections.join(","));
        }
        if (options?.cursor) {
          params.set("cursor", options.cursor);
        }
        if (options?.limit) {
          params.set("limit", String(options.limit));
        }

        const response = await fetch(`${apiUrl}/api/search?${params}`);
        if (!response.ok) {
          throw new Error(`Search failed: ${response.statusText}`);
        }

        return response.json();
      },
    },

    supportsClientSideIndexing: false,
  });
}

/**
 * useSearch hook - Search documents using the TinaCMS search API
 *
 * This hook provides a simple interface to search documents across collections.
 * It uses the /api/search endpoint provided by the CLI dev server.
 */

import { useState, useCallback, useRef, useEffect } from "react";

// =============================================================================
// Types
// =============================================================================

export interface SearchResult {
  /** Unique identifier */
  _id: string;
  /** Collection name */
  _collection: string;
  /** Relative path within collection */
  _relativePath: string;
  /** File name */
  _filename: string;
  /** Document title (if available) */
  _title?: string;
  /** Search relevance score (0-1) */
  _score: number;
  /** Matched field names */
  _matchedFields?: string[];
  /** Snippet with match context */
  _snippet?: string;
}

export interface SearchQueryResult {
  results: SearchResult[];
  total: number;
  nextCursor: string | null;
  prevCursor: string | null;
}

export interface UseSearchOptions {
  /** Filter by collection(s) */
  collections?: string[];
  /** Debounce delay in ms (default: 300) */
  debounce?: number;
  /** Maximum results to return */
  limit?: number;
  /** API base URL (default: from window.__TINA_CONFIG__) */
  apiUrl?: string;
}

export interface UseSearchResult {
  /** Current search results */
  results: SearchResult[];
  /** Total number of matching documents */
  total: number;
  /** Whether a search is currently in progress */
  isSearching: boolean;
  /** Error message if search failed */
  error: string | null;
  /** Execute a search query */
  search: (query: string) => void;
  /** Clear search results */
  clear: () => void;
  /** Load next page of results */
  loadMore: () => void;
  /** Whether there are more results to load */
  hasMore: boolean;
}

// =============================================================================
// Hook Implementation
// =============================================================================

/**
 * Get the API URL from window config or default
 */
function getApiUrl(): string {
  if (typeof window !== "undefined" && (window as any).__TINA_CONFIG__) {
    const config = (window as any).__TINA_CONFIG__;
    // Extract the base URL from apiUrl (remove /graphql)
    const apiUrl = config.apiUrl || "http://localhost:4001/graphql";
    return apiUrl.replace(/\/graphql\/?$/, "");
  }
  return "http://localhost:4001";
}

/**
 * Hook to search TinaCMS documents
 *
 * @example
 * ```tsx
 * const { results, isSearching, search, clear } = useSearch({
 *   collections: ['posts'],
 *   debounce: 300,
 * });
 *
 * // In your component
 * <input
 *   type="text"
 *   onChange={(e) => search(e.target.value)}
 *   placeholder="Search documents..."
 * />
 *
 * {results.map(result => (
 *   <div key={result._id}>
 *     <h3>{result._title || result._filename}</h3>
 *     <p>{result._snippet}</p>
 *   </div>
 * ))}
 * ```
 */
export function useSearch(options: UseSearchOptions = {}): UseSearchResult {
  const {
    collections,
    debounce = 300,
    limit = 20,
    apiUrl: customApiUrl,
  } = options;

  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [currentQuery, setCurrentQuery] = useState("");

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const apiUrl = customApiUrl || getApiUrl();

  /**
   * Execute a search request
   */
  const executeSearch = useCallback(
    async (query: string, cursor?: string, append = false) => {
      if (!query.trim()) {
        if (!append) {
          setResults([]);
          setTotal(0);
          setNextCursor(null);
        }
        return;
      }

      // Cancel any in-flight request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setIsSearching(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set("q", query);
        if (collections?.length) {
          params.set("collections", collections.join(","));
        }
        if (cursor) {
          params.set("cursor", cursor);
        }
        if (limit) {
          params.set("limit", String(limit));
        }

        const response = await fetch(`${apiUrl}/api/search?${params}`, {
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok) {
          throw new Error(`Search failed: ${response.statusText}`);
        }

        const data: SearchQueryResult = await response.json();

        if (append) {
          setResults((prev) => [...prev, ...data.results]);
        } else {
          setResults(data.results);
        }
        setTotal(data.total);
        setNextCursor(data.nextCursor);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          // Request was cancelled, ignore
          return;
        }
        setError(err instanceof Error ? err.message : "Search failed");
        if (!append) {
          setResults([]);
          setTotal(0);
        }
      } finally {
        setIsSearching(false);
      }
    },
    [apiUrl, collections, limit],
  );

  /**
   * Debounced search function
   */
  const search = useCallback(
    (query: string) => {
      setCurrentQuery(query);

      // Clear any pending debounce timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // If query is empty, clear immediately
      if (!query.trim()) {
        setResults([]);
        setTotal(0);
        setNextCursor(null);
        setError(null);
        return;
      }

      // Debounce the search
      debounceTimerRef.current = setTimeout(() => {
        executeSearch(query);
      }, debounce);
    },
    [debounce, executeSearch],
  );

  /**
   * Clear search results
   */
  const clear = useCallback(() => {
    setResults([]);
    setTotal(0);
    setNextCursor(null);
    setError(null);
    setCurrentQuery("");

    // Cancel any pending operations
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  /**
   * Load more results
   */
  const loadMore = useCallback(() => {
    if (nextCursor && currentQuery && !isSearching) {
      executeSearch(currentQuery, nextCursor, true);
    }
  }, [nextCursor, currentQuery, isSearching, executeSearch]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    results,
    total,
    isSearching,
    error,
    search,
    clear,
    loadMore,
    hasMore: nextCursor !== null,
  };
}

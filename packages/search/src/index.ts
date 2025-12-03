/**
 * @tinacms/search
 *
 * Search plugin system for TinaCMS
 */

// Core types and defineSearchPlugin
export {
  type SearchDocument,
  type SearchResult,
  type SearchQueryOptions,
  type SearchQueryResult,
  type SearchFieldConfig,
  type SearchCollectionInfo,
  type SearchIndexer,
  type SearchClient,
  type SearchPluginDefinition,
  type SearchPlugin,
  type SearchConfig,
  defineSearchPlugin,
  isSearchPlugin,
} from "./types";

// Built-in plugins
export { localSearchPlugin, createLocalSearchClient } from "./local";

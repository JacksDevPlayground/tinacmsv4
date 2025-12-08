import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { Collection, Field, TinaConfig } from '@tinacms/core'

/**
 * Generate TypeScript client for querying TinaCMS data
 */
export async function generateClient(
  config: TinaConfig,
  outputDir: string,
  host = 'localhost',
  port = 4001,
): Promise<void> {
  const queries = generateQueries(config)
  const clientCode = generateClientCode(config, queries, host, port)
  const typesCode = generateTypesCode(config)
  const queriesTS = generateQueriesTS(queries)
  const queriesGraphQL = generateQueriesGraphQL(config, queries)

  await mkdir(outputDir, { recursive: true })

  await Promise.all([
    Bun.write(join(outputDir, 'client.ts'), clientCode),
    Bun.write(join(outputDir, 'types.ts'), typesCode),
    Bun.write(join(outputDir, 'queries.ts'), queriesTS),
    Bun.write(join(outputDir, 'queries.graphql'), queriesGraphQL),
  ])
}

interface GeneratedQuery {
  name: string
  operationName: string
  query: string
  variablesType: string
  resultType: string
  collectionName: string
}

function pascalCase(str: string): string {
  return str
    .split(/[-_\s]/)
    .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('')
}

function generateQueries(config: TinaConfig): GeneratedQuery[] {
  const queries: GeneratedQuery[] = []

  for (const collection of config.collections) {
    const typeName = pascalCase(collection.name)
    const fieldNames = collection.fields.map((f: Field) => f.name).join('\n    ')

    // Single document query
    queries.push({
      name: `${typeName}Query`,
      operationName: `Get${typeName}`,
      collectionName: collection.name,
      variablesType: '{ relativePath: string }',
      resultType: `{ get${typeName}: ${typeName} }`,
      query: `query Get${typeName}($relativePath: String!) {
  get${typeName}(relativePath: $relativePath) {
    _sys {
      filename
      basename
      path
      relativePath
      extension
    }
    ${fieldNames}
  }
}`,
    })

    // Connection query - fields need deeper indentation inside node
    const connectionFieldNames = collection.fields.map((f: Field) => f.name).join('\n        ')

    queries.push({
      name: `${typeName}ConnectionQuery`,
      operationName: `Get${typeName}Connection`,
      collectionName: collection.name,
      variablesType: '{ first?: number; after?: string }',
      resultType: `{ get${typeName}Connection: ${typeName}Connection }`,
      query: `query Get${typeName}Connection($first: Int, $after: String) {
  get${typeName}Connection(first: $first, after: $after) {
    totalCount
    edges {
      cursor
      node {
        _sys {
          filename
          basename
          path
          relativePath
          extension
        }
        ${connectionFieldNames}
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      startCursor
      endCursor
    }
  }
}`,
    })
  }

  return queries
}

function generateQueriesGraphQL(config: TinaConfig, queries: GeneratedQuery[]): string {
  // Group queries by collection
  const collections = config.collections

  const sections = collections.map((collection: Collection) => {
    const typeName = pascalCase(collection.name)
    const collectionQueries = queries.filter(
      (q: GeneratedQuery) => q.collectionName === collection.name,
    )

    const queryStrings = collectionQueries.map((q: GeneratedQuery) => q.query).join('\n\n')

    return `# =============================================================================
# ${collection.label || typeName}
# =============================================================================

${queryStrings}`
  })

  return `# TinaCMS GraphQL Queries
# Auto-generated - do not edit

${sections.join('\n\n')}
`
}

function generateQueriesTS(queries: GeneratedQuery[]): string {
  const queryExports = queries.map((q) => `export const ${q.name} = \`${q.query}\`;`).join('\n\n')

  return `/**
 * TinaCMS GraphQL Queries
 * Auto-generated - do not edit
 *
 * Individual .graphql files are also generated for IDE tooling.
 */

${queryExports}
`
}

function getTypeScriptType(field: Field): string {
  switch (field.type) {
    case 'string':
      return 'string'
    case 'number':
      return 'number'
    case 'boolean':
      return 'boolean'
    case 'datetime':
      return 'string'
    case 'reference':
      return 'string'
    case 'image':
      return 'string'
    case 'rich-text':
      return 'any' // TODO: proper rich-text type
    case 'object':
      return 'Record<string, unknown>'
    case 'array': {
      if ('itemField' in field && field.itemField) {
        return `${getTypeScriptType(field.itemField)}[]`
      }
      return 'unknown[]'
    }
    default:
      return 'unknown'
  }
}

function generateTypesCode(config: TinaConfig): string {
  const collections = config.collections

  const types = collections.map((collection: Collection) => {
    const typeName = pascalCase(collection.name)
    const fields = collection.fields
      .map((field: Field) => {
        const optional = field.required ? '' : '?'
        const tsType = getTypeScriptType(field)
        return `  ${field.name}${optional}: ${tsType};`
      })
      .join('\n')

    return `
// =============================================================================
// ${typeName}
// =============================================================================

export interface ${typeName} {
  _sys: {
    filename: string;
    basename: string;
    path: string;
    relativePath: string;
    extension: string;
  };
${fields}
}

export interface ${typeName}Connection {
  totalCount: number;
  edges: Array<{
    cursor: string;
    node: ${typeName};
  }>;
  pageInfo: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    startCursor?: string;
    endCursor?: string;
  };
}

// Query variable types
export interface ${typeName}QueryVariables {
  relativePath: string;
}

export interface ${typeName}ConnectionQueryVariables {
  first?: number;
  after?: string;
}

// Query result types
export interface ${typeName}QueryResult {
  get${typeName}: ${typeName};
}

export interface ${typeName}ConnectionQueryResult {
  get${typeName}Connection: ${typeName}Connection;
}

// Client props types for useTina hook
export interface ${typeName}ClientProps {
  data: ${typeName}QueryResult;
  query: string;
  variables: ${typeName}QueryVariables;
}

export interface ${typeName}ConnectionClientProps {
  data: ${typeName}ConnectionQueryResult;
  query: string;
  variables: ${typeName}ConnectionQueryVariables;
}`
  })

  return `/**
 * TinaCMS Types
 * Auto-generated - do not edit
 */

${types.join('\n')}
`
}

function generateClientCode(
  config: TinaConfig,
  queries: GeneratedQuery[],
  host: string,
  port: number,
): string {
  const collections = config.collections

  // Generate query imports
  const queryImports = queries.map((q: GeneratedQuery) => q.name).join(', ')

  const queryMethods = collections.map((collection: Collection) => {
    const typeName = pascalCase(collection.name)
    const methodName = `get${typeName}`
    const connectionMethod = `get${typeName}Connection`

    return `
  /**
   * Get a single ${collection.name} document
   */
  async ${methodName}(relativePath: string): Promise<${typeName} | null> {
    const result = await this.request<${typeName}QueryResult>(${typeName}Query, { relativePath });
    return result.get${typeName};
  }

  /**
   * Get all ${collection.name} documents
   */
  async ${connectionMethod}(args?: { first?: number; after?: string }): Promise<${typeName}Connection> {
    const result = await this.request<${typeName}ConnectionQueryResult>(
      ${typeName}ConnectionQuery,
      { first: args?.first, after: args?.after }
    );
    return result.get${typeName}Connection;
  }`
  })

  const typeImports = collections
    .map((c: Collection) => {
      const name = pascalCase(c.name)
      return `${name}, ${name}Connection, ${name}QueryResult, ${name}ConnectionQueryResult`
    })
    .join(', ')

  return `/**
 * TinaCMS Client
 * Auto-generated - do not edit
 */

import type { ${typeImports} } from "./types";
import { ${queryImports} } from "./queries";

// Re-export queries and types for convenience
export * from "./queries";
export * from "./types";

// =============================================================================
// Client Configuration
// =============================================================================

export interface TinaClientConfig {
  /** The URL of the TinaCMS GraphQL API */
  url: string;
  /** Optional auth token for TinaCloud */
  token?: string;
  /** Optional custom fetch implementation */
  fetch?: typeof fetch;
}

// =============================================================================
// TinaCMS Client
// =============================================================================

export class TinaClient {
  private url: string;
  private token?: string;
  private fetchImpl: typeof fetch;

  constructor(config: TinaClientConfig) {
    this.url = config.url;
    this.token = config.token;
    this.fetchImpl = config.fetch ?? fetch;
  }

  /**
   * Execute a GraphQL request
   */
  async request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (this.token) {
      headers["Authorization"] = \`Bearer \${this.token}\`;
    }

    const res = await this.fetchImpl(this.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });

    const json = await res.json();
    if (json.errors) {
      throw new Error(
        json.errors
          .map((e: { message: string }) => e.message)
          .join("\\n")
      );
    }
    return json.data;
  }
${queryMethods.join('\n')}
}

// =============================================================================
// Default Client Factory
// =============================================================================

/**
 * Create a TinaCMS client for local development
 */
export function createLocalClient(): TinaClient {
  return new TinaClient({
    url: process.env.NEXT_PUBLIC_TINA_URL || "http://${host}:${port}/graphql",
  });
}

/**
 * Create a TinaCMS client for TinaCloud
 */
export function createCloudClient(config: {
  clientId: string;
  token: string;
  branch?: string;
}): TinaClient {
  const branch = config.branch || "main";
  return new TinaClient({
    url: \`https://content.tinajs.io/content/\${config.clientId}/github/\${branch}\`,
    token: config.token,
  });
}

/**
 * Create a TinaCMS client with custom configuration
 */
export function createClient(config: TinaClientConfig): TinaClient {
  return new TinaClient(config);
}

// Default client instance for convenience (uses local dev URL)
export const client = createLocalClient();
`
}

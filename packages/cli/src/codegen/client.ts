import type { TinaConfig, Field } from "@tinacms/core";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const DEFAULT_HOST = "localhost";
const DEFAULT_PORT = 4001;

/**
 * Generate TypeScript client for querying TinaCMS data
 */
export async function generateClient(
  config: TinaConfig,
  outputDir: string,
  host: string = "localhost",
  port: number = 4001,
): Promise<void> {
  const clientCode = generateClientCode(
    config,
    host,
    port,
  );
  const typesCode = generateTypesCode(config);

  await mkdir(outputDir, { recursive: true });

  await Promise.all([
    writeFile(join(outputDir, "client.ts"), clientCode, "utf-8"),
    writeFile(join(outputDir, "types.ts"), typesCode, "utf-8"),
  ]);
}

function pascalCase(str: string): string {
  return str
    .split(/[-_\s]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join("");
}

function getTypeScriptType(field: Field): string {
  switch (field.type) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "datetime":
      return "string";
    case "reference":
      return "string";
    case "image":
      return "string";
    case "rich-text":
      return "any"; // TODO: proper rich-text type
    case "object":
      return "Record<string, unknown>";
    case "array":
      const itemField = (field as any).itemField;
      if (itemField) {
        return `${getTypeScriptType(itemField)}[]`;
      }
      return "unknown[]";
    default:
      return "unknown";
  }
}

function generateTypesCode(config: TinaConfig): string {
  const collections = config.collections;

  const types = collections.map((collection) => {
    const typeName = pascalCase(collection.name);
    const fields = collection.fields
      .map((field) => {
        const optional = field.required ? "" : "?";
        const tsType = getTypeScriptType(field);
        return `  ${field.name}${optional}: ${tsType};`;
      })
      .join("\n");

    return `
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
}`;
  });

  return `/**
 * TinaCMS Types
 * Auto-generated - do not edit
 */

${types.join("\n")}
`;
}

function generateClientCode(
  config: TinaConfig,
  host: string,
  port: number,
): string {
  const collections = config.collections;

  const queryMethods = collections.map((collection) => {
    const typeName = pascalCase(collection.name);
    const methodName = `get${typeName}`;
    const connectionMethod = `get${typeName}Connection`;
    const fieldNames = collection.fields
      .map((f) => f.name)
      .join("\n            ");

    return `
  /**
   * Get a single ${collection.name} document
   */
  async ${methodName}(relativePath: string): Promise<${typeName} | null> {
    const query = \`
      query Get${typeName}($relativePath: String!) {
        ${methodName}(relativePath: $relativePath) {
          _sys {
            filename
            basename
            path
            relativePath
            extension
          }
          ${fieldNames}
        }
      }
    \`;
    const result = await request<{ ${methodName}: ${typeName} }>(query, { relativePath });
    return result.${methodName};
  },

  /**
   * Get all ${collection.name} documents
   */
  async ${connectionMethod}(args?: { first?: number; after?: string }): Promise<${typeName}Connection> {
    const query = \`
      query Get${typeName}Connection($first: Int, $after: String) {
        ${connectionMethod}(first: $first, after: $after) {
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
              ${fieldNames}
            }
          }
          pageInfo {
            hasNextPage
            hasPreviousPage
            startCursor
            endCursor
          }
        }
      }
    \`;
    const result = await request<{ ${connectionMethod}: ${typeName}Connection }>(
      query,
      { first: args?.first, after: args?.after }
    );
    return result.${connectionMethod};
  },`;
  });

  const typeImports = collections
    .map((c) => `${pascalCase(c.name)}, ${pascalCase(c.name)}Connection`)
    .join(", ");

  return `/**
 * TinaCMS Client
 * Auto-generated - do not edit
 */

import type { ${typeImports} } from "./types";

const API_URL = process.env.NEXT_PUBLIC_TINA_URL || "http://${host}:${port}/graphql";

async function request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  const json = await res.json();
  if (json.errors) {
    throw new Error(json.errors.map((e: any) => e.message).join("\\n"));
  }
  return json.data;
}

export const client = {
${queryMethods.join("\n")}
};
`;
}

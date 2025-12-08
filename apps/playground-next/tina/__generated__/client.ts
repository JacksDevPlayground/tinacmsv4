/**
 * TinaCMS Client
 * Auto-generated - do not edit
 */

import type { Posts, PostsConnection, PostsQueryResult, PostsConnectionQueryResult, Complex, ComplexConnection, ComplexQueryResult, ComplexConnectionQueryResult } from "./types";
import { PostsQuery, PostsConnectionQuery, ComplexQuery, ComplexConnectionQuery } from "./queries";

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
      headers["Authorization"] = `Bearer ${this.token}`;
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
          .join("\n")
      );
    }
    return json.data;
  }

  /**
   * Get a single posts document
   */
  async getPosts(relativePath: string): Promise<Posts | null> {
    const result = await this.request<PostsQueryResult>(PostsQuery, { relativePath });
    return result.getPosts;
  }

  /**
   * Get all posts documents
   */
  async getPostsConnection(args?: { first?: number; after?: string }): Promise<PostsConnection> {
    const result = await this.request<PostsConnectionQueryResult>(
      PostsConnectionQuery,
      { first: args?.first, after: args?.after }
    );
    return result.getPostsConnection;
  }

  /**
   * Get a single complex document
   */
  async getComplex(relativePath: string): Promise<Complex | null> {
    const result = await this.request<ComplexQueryResult>(ComplexQuery, { relativePath });
    return result.getComplex;
  }

  /**
   * Get all complex documents
   */
  async getComplexConnection(args?: { first?: number; after?: string }): Promise<ComplexConnection> {
    const result = await this.request<ComplexConnectionQueryResult>(
      ComplexConnectionQuery,
      { first: args?.first, after: args?.after }
    );
    return result.getComplexConnection;
  }
}

// =============================================================================
// Default Client Factory
// =============================================================================

/**
 * Create a TinaCMS client for local development
 */
export function createLocalClient(): TinaClient {
  return new TinaClient({
    url: process.env.NEXT_PUBLIC_TINA_URL || "http://localhost:4002/graphql",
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
    url: `https://content.tinajs.io/content/${config.clientId}/github/${branch}`,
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

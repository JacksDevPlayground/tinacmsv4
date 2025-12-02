/**
 * TinaCMS Client
 * Auto-generated - do not edit
 */

import type { Posts, PostsConnection } from "./types";

const API_URL = process.env.NEXT_PUBLIC_TINA_URL || "http://localhost:4001/graphql";

async function request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  const json = await res.json();
  if (json.errors) {
    throw new Error(json.errors.map((e: any) => e.message).join("\n"));
  }
  return json.data;
}

export const client = {

  /**
   * Get a single posts document
   */
  async getPosts(relativePath: string): Promise<Posts | null> {
    const query = `
      query GetPosts($relativePath: String!) {
        getPosts(relativePath: $relativePath) {
          _sys {
            filename
            basename
            path
            relativePath
            extension
          }
          title
            description
            date
            status
            tags
        }
      }
    `;
    const result = await request<{ getPosts: Posts }>(query, { relativePath });
    return result.getPosts;
  },

  /**
   * Get all posts documents
   */
  async getPostsConnection(args?: { first?: number; after?: string }): Promise<PostsConnection> {
    const query = `
      query GetPostsConnection($first: Int, $after: String) {
        getPostsConnection(first: $first, after: $after) {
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
              title
            description
            date
            status
            tags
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
    `;
    const result = await request<{ getPostsConnection: PostsConnection }>(
      query,
      { first: args?.first, after: args?.after }
    );
    return result.getPostsConnection;
  },
};

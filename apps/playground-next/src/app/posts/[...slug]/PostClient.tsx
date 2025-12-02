"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useTina, tinaField } from "tinacms/adapters/react";
import type { Posts } from "@/tina/__generated__/types";

// GraphQL query for fetching a single post
// This must match the query used to fetch initial data
export const POST_QUERY = `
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

export interface PostClientProps {
  data: { getPosts: Posts };
  query: string;
  variables: { relativePath: string };
}

/**
 * Client component that uses useTina for live editing.
 *
 * When the admin panel opens this page in an iframe:
 * 1. useTina initiates a TCP-like handshake with the admin
 * 2. Once connected, form changes in the admin are synced here in real-time
 * 3. tinaField annotations enable click-to-edit (clicking highlights the field in admin)
 */
export function PostClient({ data, query, variables }: PostClientProps) {
  // useTina enables real-time editing when connected to the admin panel
  const {
    data: tinaData,
    isEditing,
    isLoading,
    isError,
  } = useTina({
    query,
    variables,
    data,
  });

  const post = tinaData.getPosts;

  // Format the date
  const formattedDate = useMemo(() => {
    return new Date(post.date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }, [post.date]);

  return (
    <main className="min-h-screen p-8 max-w-3xl mx-auto">
      {/* Edit mode indicator */}
      {isEditing && (
        <div className="fixed top-4 right-4 bg-blue-500 text-white text-xs px-3 py-1 rounded-full shadow-lg z-50 flex items-center gap-2">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          Editing Mode
        </div>
      )}

      {/* Loading indicator for live updates */}
      {isLoading && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-yellow-500 text-white text-xs px-3 py-1 rounded-full shadow-lg z-50">
          Syncing...
        </div>
      )}

      <header className="mb-8">
        <Link
          href="/posts"
          className="text-blue-600 hover:text-blue-800 text-sm mb-4 inline-block"
        >
          ← Back to Posts
        </Link>

        <div className="flex items-center gap-3 mb-4">
          <span
            data-tina-field={tinaField(post, "status")}
            className={`text-xs px-2 py-1 rounded-full transition-all ${
              isEditing ? "cursor-pointer hover:ring-2 hover:ring-blue-400" : ""
            } ${
              post.status === "published"
                ? "bg-green-100 text-green-800"
                : "bg-yellow-100 text-yellow-800"
            }`}
          >
            {String(post.status)}
          </span>
          <time
            data-tina-field={tinaField(post, "date")}
            className={`text-sm text-gray-500 rounded px-1 transition-all ${
              isEditing ? "cursor-pointer hover:ring-2 hover:ring-blue-400" : ""
            }`}
          >
            {formattedDate}
          </time>
        </div>

        <h1
          data-tina-field={tinaField(post, "title")}
          className={`text-4xl font-bold rounded px-1 transition-all ${
            isEditing ? "cursor-pointer hover:ring-2 hover:ring-blue-400" : ""
          }`}
        >
          {post.title}
        </h1>

        {post.description && (
          <p
            data-tina-field={tinaField(post, "description")}
            className={`text-xl text-gray-600 mt-4 rounded px-1 transition-all ${
              isEditing ? "cursor-pointer hover:ring-2 hover:ring-blue-400" : ""
            }`}
          >
            {post.description}
          </p>
        )}

        {post.tags && post.tags.length > 0 && (
          <div
            data-tina-field={tinaField(post, "tags")}
            className={`flex gap-2 mt-4 rounded p-1 transition-all ${
              isEditing ? "cursor-pointer hover:ring-2 hover:ring-blue-400" : ""
            }`}
          >
            {post.tags.map((tag: string, index: number) => (
              <span
                key={`${tag}-${index}`}
                data-tina-field={tinaField(post, "tags", index)}
                className={`text-sm bg-gray-100 text-gray-600 px-3 py-1 rounded-full transition-all ${
                  isEditing
                    ? "cursor-pointer hover:ring-2 hover:ring-blue-400 hover:bg-gray-200"
                    : ""
                }`}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </header>

      <hr className="my-8 border-gray-200" />

      {/* Post content - in a real app, this would be rendered MDX */}
      <article className="prose prose-lg max-w-none">
        <p className="text-gray-500 italic">
          Content rendering coming soon. The post body will be rendered here.
        </p>
      </article>

      <hr className="my-8 border-gray-200" />

      <footer className="flex justify-between items-center">
        <Link href="/posts" className="text-blue-600 hover:text-blue-800">
          ← All Posts
        </Link>
        {!isEditing && (
          <a href="/admin" className="text-blue-600 hover:text-blue-800">
            Edit in Admin →
          </a>
        )}
      </footer>
    </main>
  );
}

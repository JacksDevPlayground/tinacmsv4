"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { client } from "@/tina/__generated__/client";

interface PostPageProps {
  params: Promise<{ slug: string[] }>;
}

export default function PostPage({ params: paramsPromise }: PostPageProps) {
  const [params, setParams] = useState<{ slug: string[] } | null>(null);
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Unwrap params promise
  useEffect(() => {
    paramsPromise.then((p) => {
      setParams(p);
    });
  }, [paramsPromise]);

  // Fetch post data
  useEffect(() => {
    if (!params) return;

    const fetchPost = async () => {
      try {
        // Join slug array with / and add .mdx extension
        const relativePath = `${params.slug.join("/")}.mdx`;
        const fetchedPost = await client.getPosts(relativePath);
        if (!fetchedPost) {
          notFound();
        }
        setPost(fetchedPost);
      } catch (error) {
        console.error("Error fetching post:", error);
        notFound();
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [params]);

  if (loading || !post || !params) {
    return (
      <main className="min-h-screen p-8 max-w-3xl mx-auto">
        <p>Loading...</p>
      </main>
    );
  }

  const slugPath = params.slug.join("/");

  return (
    <main className="min-h-screen p-8 max-w-3xl mx-auto">
      <header className="mb-8">
        <Link
          href="/posts"
          className="text-blue-600 hover:text-blue-800 text-sm mb-4 inline-block"
        >
          ← Back to Posts
        </Link>

        <div className="flex items-center gap-3 mb-4">
          <span
            className={`text-xs px-2 py-1 rounded-full ${
              post.status === "published"
                ? "bg-green-100 text-green-800"
                : "bg-yellow-100 text-yellow-800"
            }`}
          >
            {String(post.status)}
          </span>
          <time className="text-sm text-gray-500">
            {new Date(post.date).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </time>
        </div>

        <h1 className="text-4xl font-bold">{post.title}</h1>

        {post.description && (
          <p className="text-xl text-gray-600 mt-4">{post.description}</p>
        )}

        {post.tags && post.tags.length > 0 && (
          <div className="flex gap-2 mt-4">
            {post.tags.map((tag: string) => (
              <span
                key={tag}
                className="text-sm bg-gray-100 text-gray-600 px-3 py-1 rounded-full"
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
        <a href="/admin" className="text-blue-600 hover:text-blue-800">
          Edit in Admin →
        </a>
      </footer>
    </main>
  );
}

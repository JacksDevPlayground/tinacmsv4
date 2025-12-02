import Link from "next/link";
import { client } from "@/tina/__generated__/client";
import type { Posts } from "@/tina/__generated__/types";

export default async function PostsPage() {
  const postsConnection = await client.getPostsConnection();
  const posts = postsConnection.edges.map((e) => e.node);

  return (
    <main className="min-h-screen p-8 max-w-4xl mx-auto">
      <header className="mb-12">
        <Link
          href="/"
          className="text-blue-600 hover:text-blue-800 text-sm mb-4 inline-block"
        >
          ← Back to Home
        </Link>
        <h1 className="text-4xl font-bold">Blog Posts</h1>
        <p className="text-gray-600 mt-2">All posts managed with TinaCMS v4</p>
      </header>

      {posts.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <p className="text-gray-500">No posts found.</p>
          <a
            href="/admin"
            className="text-blue-600 hover:text-blue-800 mt-2 inline-block"
          >
            Create your first post →
          </a>
        </div>
      ) : (
        <div className="space-y-8">
          {posts.map((post) => (
            <PostCard key={post._sys?.basename} post={post} />
          ))}
        </div>
      )}
    </main>
  );
}

function PostCard({ post }: { post: Posts }) {
  // Remove .mdx extension from relativePath for the URL
  const slug =
    post._sys?.relativePath?.replace(/\.mdx?$/, "") || post._sys?.basename;

  return (
    <article className="border-b border-gray-200 pb-8 last:border-0">
      <div className="flex items-center gap-3 mb-2">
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

      <Link href={`/posts/${slug}`}>
        <h2 className="text-2xl font-semibold hover:text-blue-600 transition-colors">
          {post.title}
        </h2>
      </Link>

      {post.description && (
        <p className="text-gray-600 mt-2">{post.description}</p>
      )}

      {post.tags && post.tags.length > 0 && (
        <div className="flex gap-2 mt-3">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <Link
        href={`/posts/${slug}`}
        className="text-blue-600 hover:text-blue-800 text-sm mt-4 inline-block"
      >
        Read more →
      </Link>
    </article>
  );
}

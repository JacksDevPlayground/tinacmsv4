import Link from "next/link";
import { client } from "@/tina/__generated__/client";
import type { Posts } from "@/tina/__generated__/types";

// Admin URL - served by Next.js from public/admin
const ADMIN_URL = "/admin";

export default async function HomePage() {
  const postsConnection = await client.getPostsConnection();
  const posts = postsConnection.edges.map((e) => e.node);

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-gray-900">
            TinaCMS v4
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/posts"
              className="text-gray-600 hover:text-gray-900 transition"
            >
              Blog
            </Link>
            <a
              href={ADMIN_URL}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
            >
              Admin
            </a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          Welcome to TinaCMS v4
        </h1>
        <p className="text-xl text-gray-600 mb-8 max-w-2xl">
          A modern, type-safe CMS built with React 19, Zustand, and GraphQL.
          Edit your content visually with full TypeScript support.
        </p>
        <div className="flex gap-4">
          <a
            href={ADMIN_URL}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition font-medium"
          >
            Open Admin Panel
          </a>
          <Link
            href="/posts"
            className="border border-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-50 transition font-medium"
          >
            View Blog Posts
          </Link>
        </div>
      </section>

      {/* Package Status */}
      <section className="max-w-5xl mx-auto px-6 py-8">
        <div className="bg-white rounded-xl border shadow-sm p-8">
          <h2 className="text-2xl font-semibold mb-6">Package Status</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <StatusItem
              name="@tinacms/core"
              description="Type-safe config and field builder"
              status="ready"
            />
            <StatusItem
              name="@tinacms/ui"
              description="Shadcn-based components"
              status="ready"
            />
            <StatusItem
              name="tinacms"
              description="Zustand state management"
              status="ready"
            />
            <StatusItem
              name="@tinacms/cli"
              description="CLI with GraphQL server + Admin"
              status="ready"
            />
            <StatusItem
              name="@tinacms/app"
              description="Admin UI with Tailwind v4"
              status="ready"
            />
            <StatusItem
              name="@tinacms/richtext"
              description="Plate.js rich text editor"
              status="wip"
            />
          </div>
        </div>
      </section>

      {/* Recent Posts */}
      <section className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-semibold">Recent Posts</h2>
          <Link href="/posts" className="text-blue-600 hover:underline">
            View all →
          </Link>
        </div>
        <div className="grid gap-4">
          {posts.length === 0 ? (
            <div className="bg-gray-50 rounded-lg p-8 text-center text-gray-500">
              <p>No posts yet. Create your first post in the admin panel!</p>
            </div>
          ) : (
            posts
              .slice(0, 3)
              .map((post) => <PostCard key={post._sys?.path} post={post} />)
          )}
        </div>
      </section>

      {/* Quick Start */}
      <section className="max-w-5xl mx-auto px-6 py-8 pb-16">
        <div className="bg-gray-900 rounded-xl p-8 text-white">
          <h2 className="text-2xl font-semibold mb-4">Quick Start</h2>
          <div className="space-y-4 font-mono text-sm">
            <CodeBlock
              label="Start the TinaCMS dev server (serves admin + GraphQL + proxies to Next.js)"
              code="bun run dev:tina"
            />
          </div>
          <div className="mt-6 space-y-2 text-gray-400 text-sm">
            <p>
              Then open{" "}
              <code className="bg-gray-800 px-2 py-1 rounded">
                http://localhost:4001
              </code>{" "}
              - everything is served from one URL:
            </p>
            <ul className="list-disc list-inside ml-2 space-y-1">
              <li>
                <code className="bg-gray-800 px-2 py-1 rounded">/</code> - Your
                Next.js app (proxied from port 3000)
              </li>
              <li>
                <code className="bg-gray-800 px-2 py-1 rounded">/admin</code> -
                TinaCMS admin panel
              </li>
              <li>
                <code className="bg-gray-800 px-2 py-1 rounded">/graphql</code>{" "}
                - GraphQL API
              </li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}

function StatusItem({
  name,
  description,
  status,
}: {
  name: string;
  description: string;
  status: "ready" | "wip" | "planned";
}) {
  const statusColors = {
    ready: "bg-green-100 text-green-800",
    wip: "bg-yellow-100 text-yellow-800",
    planned: "bg-gray-100 text-gray-800",
  };
  const statusLabels = {
    ready: "Ready",
    wip: "In Progress",
    planned: "Planned",
  };

  return (
    <div className="flex items-start gap-3 p-4 rounded-lg bg-gray-50">
      <div className="flex-1">
        <h3 className="font-medium text-gray-900">{name}</h3>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <span
        className={`px-2 py-1 rounded text-xs font-medium ${statusColors[status]}`}
      >
        {statusLabels[status]}
      </span>
    </div>
  );
}

function PostCard({ post }: { post: Posts }) {
  const slug = post._sys?.basename || "unknown";

  return (
    <Link
      href={`/posts/${slug}`}
      className="block bg-white rounded-lg border p-6 hover:shadow-md transition"
    >
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-1">
            {post.title}
          </h3>
          {post.description && (
            <p className="text-gray-600 text-sm mb-2">{post.description}</p>
          )}
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <time>{new Date(post.date).toLocaleDateString()}</time>
            <span>•</span>
            <span
              className={`px-2 py-0.5 rounded text-xs ${
                post.status === "published"
                  ? "bg-green-100 text-green-700"
                  : "bg-yellow-100 text-yellow-700"
              }`}
            >
              {String(post.status)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  return (
    <div>
      <p className="text-gray-400 text-xs mb-1">{label}</p>
      <code className="block bg-gray-800 px-4 py-2 rounded">{code}</code>
    </div>
  );
}

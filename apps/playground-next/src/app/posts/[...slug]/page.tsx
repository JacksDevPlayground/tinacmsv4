import { notFound } from "next/navigation";
import { client } from "@/tina/__generated__/client";
import { PostClient, POST_QUERY } from "./PostClient";

interface PostPageProps {
  params: Promise<{ slug: string[] }>;
}

/**
 * Server Component for the post page.
 *
 * This fetches the initial data server-side for SEO and performance,
 * then passes it to PostClient which uses useTina for live editing.
 */
export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const relativePath = `${slug.join("/")}.mdx`;

  try {
    const post = await client.getPosts(relativePath);

    if (!post) {
      notFound();
    }

    // Pass the data to the client component in the format useTina expects
    return (
      <PostClient
        data={{ getPosts: post }}
        query={POST_QUERY}
        variables={{ relativePath }}
      />
    );
  } catch (error) {
    console.error("Error fetching post:", error);
    notFound();
  }
}

import { defineConfig, t } from "@tinacms/core";

export default defineConfig({
  version: 1,
  local: {
    media: {
      publicFolder: "public",
      mediaRoot: "",
    },
  },
  collections: [
    {
      name: "posts",
      label: "Blog Posts",
      path: "content/posts",
      format: "mdx",
      ui: {
        // Bidirectional router for visual editing
        // Handles both URL → Document and Document → URL
        router: ({ pathname, document, folder }) => {
          // URL → Document (when navigating in iframe)
          if (pathname) {
            const match = pathname.match(/^\/posts\/(.+)$/);
            if (match) {
              return { document: `${match[1]}.mdx` };
            }
            return null;
          }

          // Document → URL (when selecting in admin)
          if (document) {
            const slug = document.replace(/\.mdx?$/, "");
            return {
              path: folder ? `/posts/${folder}/${slug}` : `/posts/${slug}`,
            };
          }

          return null;
        },
      },
      fields: [
        t.string({
          name: "title",
          label: "Title",
          required: true,
          isTitle: true,
        }),
        t.string({
          name: "description",
          label: "Description",
        }),
        t.datetime({
          name: "date",
          label: "Date",
          required: true,
        }),
        t.select({
          name: "status",
          label: "Status",
          required: true,
          options: [
            { label: "Draft", value: "draft" },
            { label: "Published", value: "published" },
          ],
        }),
        t.array({
          name: "tags",
          label: "Tags",
          itemField: t.string({ name: "tag", label: "Tag" }),
        }),
      ],
    },
  ],
});

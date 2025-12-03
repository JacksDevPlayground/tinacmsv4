import { defineConfig, t } from "@tinacms/core";
import { localSearchPlugin } from "@tinacms/search";

export default defineConfig({
  version: 1,
  local: {
    media: {
      publicFolder: "public",
      mediaRoot: "",
    },
  },
  // Enable local search for development
  search: localSearchPlugin(),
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
          // Title field gets higher search ranking (2x boost)
          searchBoost: 2,
        }),
        t.string({
          name: "description",
          label: "Description",
          // Description is searchable with default boost
        }),
        t.datetime({
          name: "date",
          label: "Date",
          required: true,
          // Dates are not useful for text search
          searchable: false,
        }),
        t.select({
          name: "status",
          label: "Status",
          required: true,
          options: [
            { label: "Draft", value: "draft" },
            { label: "Published", value: "published" },
          ],
          // Status is not useful for text search
          searchable: false,
        }),
        t.array({
          name: "tags",
          label: "Tags",
          itemField: t.string({ name: "tag", label: "Tag" }),
          // Tags are searchable with slight boost
          searchBoost: 1.5,
        }),
      ],
    },
    // ==========================================================================
    // Complex Collection - Demonstrates ALL field types and configurations
    // ==========================================================================
    {
      name: "complex",
      label: "Complex Examples",
      path: "content/complex",
      format: "md",
      fields: [
        // ======================================================================
        // Basic String Fields
        // ======================================================================
        t.string({
          name: "title",
          label: "Title",
          required: true,
          isTitle: true,
          description: "The main title of this document",
          searchBoost: 3,
        }),
        t.string({
          name: "slug",
          label: "URL Slug",
          description: "URL-friendly identifier",
          searchable: false,
        }),
        t.string({
          name: "subtitle",
          label: "Subtitle",
          searchBoost: 1.5,
        }),

        // ======================================================================
        // Number Fields
        // ======================================================================
        t.number({
          name: "priority",
          label: "Priority",
          description: "Sort order priority (lower = higher priority)",
          required: true,
        }),
        t.number({
          name: "rating",
          label: "Rating",
          description: "Rating from 1-5",
        }),
        t.number({
          name: "price",
          label: "Price",
        }),

        // ======================================================================
        // Boolean Fields
        // ======================================================================
        t.boolean({
          name: "featured",
          label: "Featured",
          description: "Show on homepage",
          required: true,
        }),
        t.boolean({
          name: "published",
          label: "Published",
        }),
        t.boolean({
          name: "allowComments",
          label: "Allow Comments",
        }),

        // ======================================================================
        // DateTime Fields
        // ======================================================================
        t.datetime({
          name: "publishedAt",
          label: "Published At",
          required: true,
          searchable: false,
        }),
        t.datetime({
          name: "updatedAt",
          label: "Last Updated",
          searchable: false,
        }),
        t.datetime({
          name: "expiresAt",
          label: "Expires At",
          description: "When this content should be unpublished",
          searchable: false,
        }),

        // ======================================================================
        // Select Fields - Various option formats
        // ======================================================================
        t.select({
          name: "status",
          label: "Status",
          required: true,
          options: [
            { label: "Draft", value: "draft" },
            { label: "In Review", value: "review" },
            { label: "Published", value: "published" },
            { label: "Archived", value: "archived" },
          ],
          searchable: false,
        }),
        t.select({
          name: "category",
          label: "Category",
          description: "Primary category",
          options: ["Technology", "Business", "Design", "Marketing", "Other"],
          searchBoost: 1.2,
        }),
        t.select({
          name: "difficulty",
          label: "Difficulty Level",
          options: [
            { label: "Beginner", value: "beginner" },
            { label: "Intermediate", value: "intermediate" },
            { label: "Advanced", value: "advanced" },
            { label: "Expert", value: "expert" },
          ],
        }),

        // ======================================================================
        // Image Fields
        // ======================================================================
        t.image({
          name: "heroImage",
          label: "Hero Image",
          description: "Main banner image",
          required: true,
        }),
        t.image({
          name: "thumbnail",
          label: "Thumbnail",
        }),
        t.image({
          name: "ogImage",
          label: "Social Share Image",
          description: "Image for social media sharing",
        }),

        // ======================================================================
        // Reference Fields
        // ======================================================================
        t.reference({
          name: "author",
          label: "Author",
          collections: ["posts"],
          description: "The author of this content",
        }),
        t.reference({
          name: "relatedPost",
          label: "Related Post",
          collections: ["posts", "complex"],
        }),

        // ======================================================================
        // Rich Text Fields
        // ======================================================================
        t.richText({
          name: "body",
          label: "Body Content",
          isBody: true,
          description: "Main content area",
          searchBoost: 0.5,
        }),
        t.richText({
          name: "excerpt",
          label: "Excerpt",
          description: "Short summary for listings",
          searchBoost: 1.5,
        }),

        // ======================================================================
        // Simple Array Fields
        // ======================================================================
        t.array({
          name: "tags",
          label: "Tags",
          itemField: t.string({ name: "tag", label: "Tag" }),
          displayType: "flat",
          addLabel: "Add Tag",
          searchBoost: 1.5,
        }),
        t.array({
          name: "keywords",
          label: "SEO Keywords",
          itemField: t.string({ name: "keyword", label: "Keyword" }),
          displayType: "flat",
          searchBoost: 1.2,
        }),
        t.array({
          name: "scores",
          label: "Scores",
          itemField: t.number({ name: "score", label: "Score" }),
          displayType: "flat",
          searchable: false,
        }),

        // ======================================================================
        // Object Fields - Nested structures with different displayTypes
        // ======================================================================

        // PANEL mode with nested WINDOW objects - Opens side panel with drilldown objects inside
        t.object({
          name: "productDetails",
          label: "Product Details",
          description:
            "PANEL mode - opens side panel with nested window objects inside",
          displayType: "panel",
          fields: [
            t.string({
              name: "sku",
              label: "SKU",
              required: true,
            }),
            t.string({
              name: "productName",
              label: "Product Name",
              required: true,
            }),
            t.number({
              name: "weight",
              label: "Weight (kg)",
            }),
            // Nested object with default (window) display - should navigate within panel
            t.object({
              name: "dimensions",
              label: "Dimensions",
              description: "Product dimensions (default window mode)",
              fields: [
                t.number({ name: "length", label: "Length (cm)" }),
                t.number({ name: "width", label: "Width (cm)" }),
                t.number({ name: "height", label: "Height (cm)" }),
              ],
            }),
            // Another nested window object
            t.object({
              name: "shipping",
              label: "Shipping Info",
              description: "Shipping configuration (default window mode)",
              fields: [
                t.boolean({ name: "freeShipping", label: "Free Shipping" }),
                t.number({ name: "shippingCost", label: "Shipping Cost" }),
                t.select({
                  name: "shippingClass",
                  label: "Shipping Class",
                  options: ["standard", "express", "overnight", "freight"],
                }),
                t.object({
                  name: "restrictions",
                  label: "Shipping Restrictions",
                  description: "Deep nested object (window mode)",
                  fields: [
                    t.boolean({
                      name: "hazardous",
                      label: "Hazardous Material",
                    }),
                    t.boolean({ name: "fragile", label: "Fragile" }),
                    t.boolean({ name: "oversized", label: "Oversized" }),
                    t.array({
                      name: "excludedRegions",
                      label: "Excluded Regions",
                      displayType: "flat",
                      itemField: t.string({ name: "region", label: "Region" }),
                    }),
                  ],
                }),
              ],
            }),
            // One more nested object
            t.object({
              name: "inventory",
              label: "Inventory",
              description: "Stock management (default window mode)",
              fields: [
                t.number({ name: "quantity", label: "Quantity in Stock" }),
                t.number({ name: "reorderLevel", label: "Reorder Level" }),
                t.string({ name: "warehouse", label: "Warehouse Location" }),
                t.boolean({ name: "trackInventory", label: "Track Inventory" }),
              ],
            }),
          ],
        }),

        // WINDOW mode (default) - Click to drill down into nested view
        t.object({
          name: "seo",
          label: "SEO Settings",
          description:
            "Search engine optimization settings (WINDOW mode - click to navigate)",
          displayType: "window",
          fields: [
            t.string({
              name: "metaTitle",
              label: "Meta Title",
              description: "Title for search engines (max 60 chars)",
              searchBoost: 2,
            }),
            t.string({
              name: "metaDescription",
              label: "Meta Description",
              description: "Description for search engines (max 160 chars)",
              searchBoost: 1.5,
            }),
            t.string({
              name: "canonicalUrl",
              label: "Canonical URL",
              searchable: false,
            }),
            t.boolean({
              name: "noIndex",
              label: "No Index",
              description: "Prevent search engines from indexing",
            }),
            t.boolean({
              name: "noFollow",
              label: "No Follow",
            }),
            t.image({
              name: "ogImage",
              label: "Open Graph Image",
            }),
          ],
        }),

        // FLAT mode - All fields shown inline (no navigation needed)
        t.object({
          name: "author_info",
          label: "Author Information",
          description: "FLAT mode - fields shown inline",
          displayType: "flat",
          fields: [
            t.string({
              name: "name",
              label: "Author Name",
              required: true,
              searchBoost: 1.5,
            }),
            t.string({
              name: "email",
              label: "Email",
              searchable: false,
            }),
            t.string({
              name: "bio",
              label: "Bio",
            }),
            t.image({
              name: "avatar",
              label: "Avatar",
            }),
            t.object({
              name: "social",
              label: "Social Links",
              displayType: "flat",
              fields: [
                t.string({ name: "twitter", label: "Twitter Handle" }),
                t.string({ name: "github", label: "GitHub Username" }),
                t.string({ name: "linkedin", label: "LinkedIn URL" }),
                t.string({ name: "website", label: "Personal Website" }),
              ],
            }),
          ],
        }),

        // ======================================================================
        // Deeply Nested Object - 4 levels deep (WINDOW mode for deep nesting)
        // ======================================================================
        t.object({
          name: "settings",
          label: "Advanced Settings",
          description: "WINDOW mode - deep nesting with navigation",
          displayType: "window",
          fields: [
            t.boolean({
              name: "enabled",
              label: "Enabled",
              required: true,
            }),
            t.object({
              name: "display",
              label: "Display Settings",
              fields: [
                t.select({
                  name: "theme",
                  label: "Theme",
                  options: ["light", "dark", "auto"],
                }),
                t.select({
                  name: "layout",
                  label: "Layout",
                  options: [
                    { label: "Full Width", value: "full" },
                    { label: "Contained", value: "contained" },
                    { label: "Sidebar", value: "sidebar" },
                  ],
                }),
                t.object({
                  name: "colors",
                  label: "Color Scheme",
                  fields: [
                    t.string({ name: "primary", label: "Primary Color" }),
                    t.string({ name: "secondary", label: "Secondary Color" }),
                    t.string({ name: "accent", label: "Accent Color" }),
                    t.object({
                      name: "gradients",
                      label: "Gradient Settings",
                      fields: [
                        t.boolean({ name: "enabled", label: "Use Gradients" }),
                        t.string({ name: "startColor", label: "Start Color" }),
                        t.string({ name: "endColor", label: "End Color" }),
                        t.number({
                          name: "angle",
                          label: "Angle (degrees)",
                        }),
                      ],
                    }),
                  ],
                }),
                t.object({
                  name: "typography",
                  label: "Typography",
                  fields: [
                    t.string({ name: "headingFont", label: "Heading Font" }),
                    t.string({ name: "bodyFont", label: "Body Font" }),
                    t.number({ name: "baseFontSize", label: "Base Font Size" }),
                    t.number({ name: "lineHeight", label: "Line Height" }),
                  ],
                }),
              ],
            }),
            t.object({
              name: "features",
              label: "Feature Flags",
              fields: [
                t.boolean({ name: "comments", label: "Enable Comments" }),
                t.boolean({ name: "sharing", label: "Enable Social Sharing" }),
                t.boolean({ name: "analytics", label: "Enable Analytics" }),
                t.boolean({
                  name: "newsletter",
                  label: "Show Newsletter Signup",
                }),
                t.object({
                  name: "advanced",
                  label: "Advanced Features",
                  fields: [
                    t.boolean({ name: "ai", label: "AI Features" }),
                    t.boolean({ name: "search", label: "Full-text Search" }),
                    t.boolean({ name: "versioning", label: "Version History" }),
                    t.string({
                      name: "customCode",
                      label: "Custom Code Injection",
                      searchable: false,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),

        // ======================================================================
        // Array of Objects - Different displayTypes demonstration
        // ======================================================================

        // WINDOW mode - Click items to navigate into nested form
        t.array({
          name: "gallery",
          label: "Image Gallery",
          description: "WINDOW mode - click items to edit in nested view",
          displayType: "window",
          addLabel: "Add Image",
          itemField: t.object({
            name: "galleryItem",
            label: "Gallery Item",
            fields: [
              t.image({
                name: "image",
                label: "Image",
                required: true,
              }),
              t.string({
                name: "caption",
                label: "Caption",
              }),
              t.string({
                name: "alt",
                label: "Alt Text",
                required: true,
              }),
              t.number({
                name: "order",
                label: "Display Order",
              }),
            ],
          }),
        }),

        // PANEL mode - Opens in side panel (placeholder - not yet implemented)
        t.array({
          name: "team",
          label: "Team Members",
          description: "PANEL mode - opens in side panel",
          displayType: "panel",
          addLabel: "Add Team Member",
          itemField: t.object({
            name: "member",
            label: "Team Member",
            fields: [
              t.string({
                name: "name",
                label: "Name",
                required: true,
                searchBoost: 1.5,
              }),
              t.string({
                name: "role",
                label: "Role",
                required: true,
              }),
              t.string({
                name: "bio",
                label: "Biography",
              }),
              t.image({
                name: "photo",
                label: "Photo",
              }),
              t.object({
                name: "contact",
                label: "Contact Info",
                description: "Nested panel inside array panel",
                fields: [
                  t.string({
                    name: "email",
                    label: "Email",
                    searchable: false,
                  }),
                  t.string({
                    name: "phone",
                    label: "Phone",
                    searchable: false,
                  }),
                  t.string({ name: "location", label: "Location" }),
                  t.object({
                    name: "social",
                    label: "Social Media",
                    description: "Deep nested panel (3 levels)",
                    displayType: "panel",
                    fields: [
                      t.string({ name: "twitter", label: "Twitter" }),
                      t.string({ name: "linkedin", label: "LinkedIn" }),
                      t.string({ name: "github", label: "GitHub" }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        }),

        // FLAT mode - All items expanded inline
        t.array({
          name: "faqs",
          label: "FAQs",
          description: "FLAT mode - all items shown inline",
          displayType: "flat",
          addLabel: "Add FAQ",
          itemField: t.object({
            name: "faq",
            label: "FAQ",
            fields: [
              t.string({
                name: "question",
                label: "Question",
                required: true,
                searchBoost: 2,
              }),
              t.richText({
                name: "answer",
                label: "Answer",
                required: true,
              }),
              t.select({
                name: "category",
                label: "Category",
                options: ["General", "Technical", "Billing", "Support"],
              }),
            ],
          }),
        }),

        // ======================================================================
        // Array of Arrays (nested arrays)
        // ======================================================================
        t.array({
          name: "sections",
          label: "Content Sections",
          displayType: "panel",
          addLabel: "Add Section",
          itemField: t.object({
            name: "section",
            label: "Section",
            fields: [
              t.string({
                name: "heading",
                label: "Section Heading",
                required: true,
                searchBoost: 1.8,
              }),
              t.richText({
                name: "content",
                label: "Content",
              }),
              t.array({
                name: "items",
                label: "List Items",
                displayType: "flat",
                itemField: t.string({ name: "item", label: "Item" }),
              }),
              t.array({
                name: "links",
                label: "Related Links",
                displayType: "flat",
                itemField: t.object({
                  name: "link",
                  label: "Link",
                  fields: [
                    t.string({
                      name: "text",
                      label: "Link Text",
                      required: true,
                    }),
                    t.string({
                      name: "url",
                      label: "URL",
                      required: true,
                      searchable: false,
                    }),
                    t.boolean({ name: "external", label: "Open in New Tab" }),
                  ],
                }),
              }),
            ],
          }),
        }),

        // ======================================================================
        // Complex pricing table structure (WINDOW mode)
        // ======================================================================
        t.array({
          name: "pricingPlans",
          label: "Pricing Plans",
          description: "WINDOW mode - complex nested structure",
          displayType: "window",
          addLabel: "Add Plan",
          itemField: t.object({
            name: "plan",
            label: "Pricing Plan",
            fields: [
              t.string({
                name: "name",
                label: "Plan Name",
                required: true,
                searchBoost: 1.5,
              }),
              t.string({
                name: "description",
                label: "Description",
              }),
              t.number({
                name: "price",
                label: "Price",
                required: true,
              }),
              t.select({
                name: "billingPeriod",
                label: "Billing Period",
                options: [
                  { label: "Monthly", value: "monthly" },
                  { label: "Yearly", value: "yearly" },
                  { label: "One-time", value: "once" },
                ],
              }),
              t.boolean({
                name: "featured",
                label: "Featured Plan",
              }),
              t.array({
                name: "features",
                label: "Features",
                displayType: "flat",
                itemField: t.object({
                  name: "feature",
                  label: "Feature",
                  fields: [
                    t.string({
                      name: "text",
                      label: "Feature Text",
                      required: true,
                    }),
                    t.boolean({ name: "included", label: "Included" }),
                    t.string({ name: "tooltip", label: "Tooltip Help Text" }),
                  ],
                }),
              }),
              t.object({
                name: "cta",
                label: "Call to Action",
                fields: [
                  t.string({
                    name: "text",
                    label: "Button Text",
                    required: true,
                  }),
                  t.string({
                    name: "url",
                    label: "Button URL",
                    required: true,
                    searchable: false,
                  }),
                  t.select({
                    name: "style",
                    label: "Button Style",
                    options: ["primary", "secondary", "outline"],
                  }),
                ],
              }),
            ],
          }),
        }),


        t.array({
          name: "tessssst",
          label: "Testing Content Sections",
          displayType: "panel",
          addLabel: "Add Test Section",
          itemField: t.object({
            name: "sectionOne",
            label: "Section",
            fields: [
              t.string({
                name: "heading",
                label: "Section Heading",
                required: true,
                searchBoost: 1.8,
              }),
              t.object({
                name: "content",
                label: "Content",
                fields: [
                  t.string({ name: 'test' }),
                  t.object({
                    name: 'testOne',
                    fields: [
                      t.string({
                        name: 'testTwo'
                      })


                    ]
                  })
                ]
              }),
              t.array({
                name: "items",
                label: "List Items",
                displayType: "flat",
                itemField: t.string({ name: "item", label: "Item" }),
              }),
              t.array({
                name: "links",
                label: "Related Links",
                displayType: "flat",
                itemField: t.object({
                  name: "link",
                  label: "Link",
                  fields: [
                    t.string({
                      name: "text",
                      label: "Link Text",
                      required: true,
                    }),
                    t.string({
                      name: "url",
                      label: "URL",
                      required: true,
                      searchable: false,
                    }),
                    t.boolean({ name: "external", label: "Open in New Tab" }),
                  ],
                }),
              }),
            ],
          }),
        }),

        // ======================================================================
        // Timeline / History structure
        // ======================================================================
        t.array({
          name: "timeline",
          label: "Timeline",
          displayType: "panel",
          addLabel: "Add Event",
          itemField: t.object({
            name: "event",
            label: "Timeline Event",
            fields: [
              t.datetime({
                name: "date",
                label: "Date",
                required: true,
                searchable: false,
              }),
              t.string({
                name: "title",
                label: "Event Title",
                required: true,
                searchBoost: 1.5,
              }),
              t.richText({
                name: "description",
                label: "Description",
              }),
              t.image({
                name: "image",
                label: "Event Image",
              }),
              t.select({
                name: "type",
                label: "Event Type",
                options: [
                  { label: "Milestone", value: "milestone" },
                  { label: "Release", value: "release" },
                  { label: "Update", value: "update" },
                  { label: "Announcement", value: "announcement" },
                ],
              }),
              t.array({
                name: "tags",
                label: "Tags",
                displayType: "flat",
                itemField: t.string({ name: "tag", label: "Tag" }),
              }),
            ],
          }),
        }),
        t.array({
          name: 'test',
          label: 'TESTING Panel',
          displayType: 'panel',
          itemField: t.array({
            name: 'nestedOne',
            displayType: 'panel',
            itemField: t.string({ name: 'tesst' })
          })
        })
      ],
    },
  ],
});

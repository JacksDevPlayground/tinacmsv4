import { describe, it, expect } from "bun:test";
import { t } from "./builder";

describe("Field Builder - t", () => {
  describe("t.string()", () => {
    it("should create a string field with required properties", () => {
      const field = t.string({ name: "title", label: "Title" });
      expect(field).toEqual({
        name: "title",
        label: "Title",
        type: "string",
        required: false,
      });
    });

    it("should handle required flag", () => {
      const field = t.string({ name: "title", required: true });
      expect(field.required).toBe(true);
    });

    it("should handle isTitle flag", () => {
      const field = t.string({ name: "title", isTitle: true });
      expect(field.isTitle).toBe(true);
    });

    it("should handle description", () => {
      const field = t.string({
        name: "slug",
        label: "Slug",
        description: "URL-friendly identifier",
      });
      expect(field.description).toBe("URL-friendly identifier");
    });
  });

  describe("t.select()", () => {
    it("should create a select field with string options", () => {
      const field = t.select({
        name: "status",
        label: "Status",
        options: ["draft", "published", "archived"],
      });

      expect(field).toEqual({
        name: "status",
        label: "Status",
        type: "select",
        required: false,
        options: ["draft", "published", "archived"],
      });
    });

    it("should create a select field with object options", () => {
      const field = t.select({
        name: "category",
        options: [
          { label: "Technology", value: "tech" },
          { label: "Business", value: "biz" },
        ],
      });

      expect(field.options).toEqual([
        { label: "Technology", value: "tech" },
        { label: "Business", value: "biz" },
      ]);
    });
  });

  describe("t.number()", () => {
    it("should create a number field", () => {
      const field = t.number({ name: "rating", label: "Rating" });
      expect(field).toEqual({
        name: "rating",
        label: "Rating",
        type: "number",
        required: false,
      });
    });

    it("should handle step property", () => {
      const field = t.number({ name: "price", label: "Price", step: 0.01 });
      expect(field.step).toBe(0.01);
    });
  });

  describe("t.boolean()", () => {
    it("should create a boolean field", () => {
      const field = t.boolean({ name: "featured", label: "Featured" });
      expect(field).toEqual({
        name: "featured",
        label: "Featured",
        type: "boolean",
        required: false,
      });
    });
  });

  describe("t.datetime()", () => {
    it("should create a datetime field", () => {
      const field = t.datetime({ name: "publishedAt", label: "Published At" });
      expect(field).toEqual({
        name: "publishedAt",
        label: "Published At",
        type: "datetime",
        required: false,
      });
    });

    it("should handle dateFormat and timeFormat", () => {
      const field = t.datetime({
        name: "date",
        dateFormat: "YYYY-MM-DD",
        timeFormat: "HH:mm",
      });
      expect(field.dateFormat).toBe("YYYY-MM-DD");
      expect(field.timeFormat).toBe("HH:mm");
    });
  });

  describe("t.image()", () => {
    it("should create an image field", () => {
      const field = t.image({ name: "hero", label: "Hero Image" });
      expect(field).toEqual({
        name: "hero",
        label: "Hero Image",
        type: "image",
        required: false,
      });
    });
  });

  describe("t.richText()", () => {
    it("should create a rich text field", () => {
      const field = t.richText({ name: "body", label: "Body" });
      expect(field).toEqual({
        name: "body",
        label: "Body",
        type: "rich-text",
        required: false,
      });
    });

    it("should handle isBody flag", () => {
      const field = t.richText({ name: "content", isBody: true });
      expect(field.isBody).toBe(true);
    });
  });

  describe("t.reference()", () => {
    it("should create a reference field", () => {
      const field = t.reference({
        name: "author",
        label: "Author",
        collections: ["authors"],
      });

      expect(field).toEqual({
        name: "author",
        label: "Author",
        type: "reference",
        required: false,
        collections: ["authors"],
      });
    });

    it("should handle multiple collections", () => {
      const field = t.reference({
        name: "relatedContent",
        collections: ["posts", "pages", "articles"],
      });
      expect(field.collections).toEqual(["posts", "pages", "articles"]);
    });
  });

  describe("t.object()", () => {
    it("should create an object field with nested fields", () => {
      const field = t.object({
        name: "seo",
        label: "SEO",
        fields: [
          t.string({ name: "title", label: "SEO Title" }),
          t.string({ name: "description", label: "Meta Description" }),
        ],
      });

      expect(field.type).toBe("object");
      expect(field.fields).toHaveLength(2);
      expect(field.fields[0].name).toBe("title");
      expect(field.fields[1].name).toBe("description");
    });
  });

  describe("t.array()", () => {
    it("should create an array field with string items", () => {
      const field = t.array({
        name: "tags",
        label: "Tags",
        itemField: t.string({ name: "tag" }),
      });

      expect(field.type).toBe("array");
      expect(field.itemField.type).toBe("string");
      expect(field.displayType).toBe("flat");
    });

    it("should create an array field with object items", () => {
      const field = t.array({
        name: "authors",
        label: "Authors",
        itemField: t.object({
          name: "author",
          fields: [t.string({ name: "name" }), t.string({ name: "email" })],
        }),
        displayType: "panel",
      });

      expect(field.type).toBe("array");
      expect(field.itemField.type).toBe("object");
      expect(field.displayType).toBe("panel");
    });

    it("should handle displayType options", () => {
      const flatField = t.array({
        name: "list1",
        itemField: t.string({ name: "item" }),
        displayType: "flat",
      });
      expect(flatField.displayType).toBe("flat");

      const windowField = t.array({
        name: "list2",
        itemField: t.string({ name: "item" }),
        displayType: "window",
      });
      expect(windowField.displayType).toBe("window");

      const panelField = t.array({
        name: "list3",
        itemField: t.string({ name: "item" }),
        displayType: "panel",
      });
      expect(panelField.displayType).toBe("panel");
    });

    it("should handle addLabel", () => {
      const field = t.array({
        name: "items",
        itemField: t.string({ name: "item" }),
        addLabel: "Add New Item",
      });
      expect(field.addLabel).toBe("Add New Item");
    });
  });

  describe("Complex nested structures", () => {
    it("should handle deeply nested objects and arrays", () => {
      const field = t.object({
        name: "blog",
        fields: [
          t.string({ name: "title" }),
          t.array({
            name: "sections",
            itemField: t.object({
              name: "section",
              fields: [
                t.string({ name: "heading" }),
                t.richText({ name: "content" }),
                t.array({
                  name: "images",
                  itemField: t.image({ name: "image" }),
                }),
              ],
            }),
          }),
        ],
      });

      expect(field.type).toBe("object");
      expect(field.fields[1].type).toBe("array");
      expect((field.fields[1] as any).itemField.type).toBe("object");
    });
  });
});

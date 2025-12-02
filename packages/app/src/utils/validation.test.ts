import { describe, test, expect } from "bun:test";
import { generateSchemaFromFields, validateFormData } from "./validation";
import type { Field } from "@tinacms/core";

describe("generateSchemaFromFields", () => {
  test("generates schema for string field", () => {
    const fields: Field[] = [
      {
        type: "string",
        name: "title",
        label: "Title",
        required: true,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = schema.safeParse({ title: "Hello World" });

    expect(result.success).toBe(true);
  });

  test("validates required string field", () => {
    const fields: Field[] = [
      {
        type: "string",
        name: "title",
        label: "Title",
        required: true,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = schema.safeParse({});

    expect(result.success).toBe(false);
  });

  test("allows optional string field to be empty", () => {
    const fields: Field[] = [
      {
        type: "string",
        name: "description",
        label: "Description",
        required: false,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = schema.safeParse({});

    expect(result.success).toBe(true);
  });

  test("validates number field", () => {
    const fields: Field[] = [
      {
        type: "number",
        name: "count",
        label: "Count",
        required: true,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const validResult = schema.safeParse({ count: 42 });
    const invalidResult = schema.safeParse({ count: "not a number" });

    expect(validResult.success).toBe(true);
    expect(invalidResult.success).toBe(false);
  });

  test("validates boolean field", () => {
    const fields: Field[] = [
      {
        type: "boolean",
        name: "published",
        label: "Published",
        required: true,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = schema.safeParse({ published: true });

    expect(result.success).toBe(true);
  });

  test("validates select field with options", () => {
    const fields: Field[] = [
      {
        type: "select",
        name: "status",
        label: "Status",
        required: true,
        options: [
          { label: "Draft", value: "draft" },
          { label: "Published", value: "published" },
        ],
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const validResult = schema.safeParse({ status: "draft" });
    const invalidResult = schema.safeParse({ status: "invalid" });

    expect(validResult.success).toBe(true);
    expect(invalidResult.success).toBe(false);
  });
});

describe("validateFormData", () => {
  test("returns success for valid data", () => {
    const fields: Field[] = [
      {
        type: "string",
        name: "title",
        label: "Title",
        required: true,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = validateFormData(schema, { title: "Hello" });

    expect(result.success).toBe(true);
    expect(result.errors).toEqual({});
  });

  test("returns errors for invalid data", () => {
    const fields: Field[] = [
      {
        type: "string",
        name: "title",
        label: "Title",
        required: true,
      },
      {
        type: "number",
        name: "count",
        label: "Count",
        required: true,
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = validateFormData(schema, { count: "invalid" });

    expect(result.success).toBe(false);
    expect(Object.keys(result.errors).length).toBeGreaterThan(0);
  });

  test("formats field-level errors correctly", () => {
    const fields: Field[] = [
      {
        type: "select",
        name: "status",
        label: "Status",
        required: true,
        options: ["draft", "published"],
      },
    ];

    const schema = generateSchemaFromFields(fields);
    const result = validateFormData(schema, { status: "invalid" });

    expect(result.success).toBe(false);
    expect(result.errors.status).toBeDefined();
  });
});

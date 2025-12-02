import { describe, test, expect } from "bun:test";
import { cn } from "./cn";

describe("cn utility", () => {
  test("should merge class names", () => {
    const result = cn("text-sm", "font-bold");
    expect(result).toContain("text-sm");
    expect(result).toContain("font-bold");
  });

  test("should handle conditional classes with clsx", () => {
    const isActive = true;
    const result = cn("base-class", isActive && "active-class");
    expect(result).toContain("base-class");
    expect(result).toContain("active-class");
  });

  test("should not include falsy values", () => {
    const result = cn("text-sm", false && "hidden", null, undefined, "visible");
    expect(result).toContain("text-sm");
    expect(result).toContain("visible");
    expect(result).not.toContain("hidden");
    expect(result).not.toContain("false");
    expect(result).not.toContain("null");
    expect(result).not.toContain("undefined");
  });

  test("should merge conflicting Tailwind classes (tailwind-merge)", () => {
    // tailwind-merge should handle conflicting utilities
    const result = cn("p-4", "p-2");
    // p-2 should win (last one wins)
    expect(result).toBe("p-2");
  });

  test("should handle arrays of classes", () => {
    const result = cn(["text-sm", "font-bold"], "text-blue-500");
    expect(result).toContain("text-sm");
    expect(result).toContain("font-bold");
    expect(result).toContain("text-blue-500");
  });

  test("should handle objects with boolean values", () => {
    const result = cn({
      "text-sm": true,
      "font-bold": true,
      hidden: false,
    });
    expect(result).toContain("text-sm");
    expect(result).toContain("font-bold");
    expect(result).not.toContain("hidden");
  });

  test("should return empty string for no arguments", () => {
    const result = cn();
    expect(result).toBe("");
  });

  test("should merge complex Tailwind conflicts", () => {
    // Test that later values override earlier ones for same property
    const result = cn("bg-red-500", "bg-blue-500");
    expect(result).toBe("bg-blue-500");
  });

  test("should preserve non-conflicting classes", () => {
    const result = cn("text-sm bg-red-500", "font-bold bg-blue-500");
    expect(result).toContain("text-sm");
    expect(result).toContain("font-bold");
    expect(result).toContain("bg-blue-500");
    expect(result).not.toContain("bg-red-500");
  });
});

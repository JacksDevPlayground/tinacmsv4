// =============================================================================
// Built-in Validators (Zod-based)
// =============================================================================

import { z } from "zod";

/**
 * Validate minimum string length or number value
 */
export const min = (minValue: number, message?: string) => {
  return z.union([
    z
      .string()
      .min(minValue, message ?? `Must be at least ${minValue} characters`),
    z.number().min(minValue, message ?? `Must be at least ${minValue}`),
  ]);
};

/**
 * Validate maximum string length or number value
 */
export const max = (maxValue: number, message?: string) => {
  return z.union([
    z
      .string()
      .max(maxValue, message ?? `Must be at most ${maxValue} characters`),
    z.number().max(maxValue, message ?? `Must be at most ${maxValue}`),
  ]);
};

/**
 * Validate that value matches a regex pattern
 */
export const pattern = (regex: RegExp, message?: string) => {
  return z.string().regex(regex, message ?? "Invalid format");
};

/**
 * Validate email format
 */
export const email = (message?: string) => {
  return z.string().email(message ?? "Invalid email address");
};

/**
 * Validate URL format
 */
export const url = (message?: string) => {
  return z.string().url(message ?? "Invalid URL");
};

/**
 * Validate slug format (lowercase, alphanumeric, hyphens)
 */
export const slug = (message?: string) => {
  return z
    .string()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      message ?? "Must be lowercase letters, numbers, and hyphens only",
    );
};

/**
 * Validate that value is required (not empty)
 */
export const required = (message?: string) => {
  return z
    .string()
    .min(1, message ?? "This field is required")
    .or(z.number())
    .or(z.boolean())
    .or(z.array(z.unknown()).min(1, message ?? "This field is required"));
};

/**
 * String validators
 */
export const string = {
  min: (minLength: number, message?: string) =>
    z.string().min(minLength, message),
  max: (maxLength: number, message?: string) =>
    z.string().max(maxLength, message),
  length: (length: number, message?: string) =>
    z.string().length(length, message),
  email: (message?: string) => z.string().email(message),
  url: (message?: string) => z.string().url(message),
  uuid: (message?: string) => z.string().uuid(message),
  regex: (regex: RegExp, message?: string) => z.string().regex(regex, message),
  includes: (searchString: string, message?: string) =>
    z.string().includes(searchString, { message }),
  startsWith: (prefix: string, message?: string) =>
    z.string().startsWith(prefix, { message }),
  endsWith: (suffix: string, message?: string) =>
    z.string().endsWith(suffix, { message }),
};

/**
 * Number validators
 */
export const number = {
  min: (minValue: number, message?: string) =>
    z.number().min(minValue, message),
  max: (maxValue: number, message?: string) =>
    z.number().max(maxValue, message),
  int: (message?: string) => z.number().int(message),
  positive: (message?: string) => z.number().positive(message),
  negative: (message?: string) => z.number().negative(message),
  nonpositive: (message?: string) => z.number().nonpositive(message),
  nonnegative: (message?: string) => z.number().nonnegative(message),
  multipleOf: (value: number, message?: string) =>
    z.number().multipleOf(value, message),
  finite: (message?: string) => z.number().finite(message),
};

/**
 * Array validators
 */
export const array = {
  min: (minLength: number, message?: string) =>
    z.array(z.unknown()).min(minLength, message),
  max: (maxLength: number, message?: string) =>
    z.array(z.unknown()).max(maxLength, message),
  length: (length: number, message?: string) =>
    z.array(z.unknown()).length(length, message),
  nonempty: (message?: string) => z.array(z.unknown()).nonempty(message),
};

/**
 * Date validators
 */
export const date = {
  min: (minDate: Date, message?: string) => z.date().min(minDate, message),
  max: (maxDate: Date, message?: string) => z.date().max(maxDate, message),
};

// Re-export zod for advanced use cases
export { z };

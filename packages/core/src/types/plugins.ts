// =============================================================================
// Plugin Types
// =============================================================================

import type { ComponentType } from "react";
import type { Field } from "./fields";

// =============================================================================
// Field Plugin
// =============================================================================

/**
 * Props passed to field plugin components
 */
export interface FieldPluginProps<T = unknown> {
  /** Field definition from schema */
  field: Field;
  /** Current field value */
  value: T;
  /** Callback to update the value */
  onChange: (value: T) => void;
  /** Validation error message for this field */
  error?: string;
  /**
   * Nested errors for object/array fields
   * Keys are relative paths like "title" or "[0].name"
   */
  fieldErrors?: Record<string, string>;
  /** Whether the field is disabled */
  disabled?: boolean;
}

/**
 * Field Plugin Definition
 *
 * Used by both internal field types and custom field plugins.
 */
export interface FieldPlugin<T = unknown> {
  /** Unique identifier - matches ui.component value */
  name: string;
  /** React component for rendering the field */
  Component: ComponentType<FieldPluginProps<T>>;
  /**
   * Validation function (optional)
   * Return error message string or null if valid
   */
  validate?: (value: T, field: Field) => string | null;
  /** Parse value before saving to content */
  parse?: (value: unknown, field: Field) => T;
  /** Format value for display in the form */
  format?: (value: T, field: Field) => unknown;
  /** Default value for new fields */
  defaultValue?: T | (() => T);
}

/**
 * Define a field plugin with full type safety.
 *
 * @example
 * ```ts
 * import { defineFieldPlugin } from '@tinacms/core';
 *
 * export const ColorPickerPlugin = defineFieldPlugin({
 *   name: 'color',
 *   Component: ({ field, value, onChange }) => (
 *     <div className="flex gap-2">
 *       <input
 *         type="color"
 *         value={value || '#000000'}
 *         onChange={e => onChange(e.target.value)}
 *       />
 *       <span>{value}</span>
 *     </div>
 *   ),
 *   validate: (value) => {
 *     if (!value) return null;
 *     return !value.startsWith('#') ? 'Must be hex color' : null;
 *   },
 *   defaultValue: '#000000',
 * });
 *
 * // Usage in schema:
 * // t.string({ name: 'color', ui: { component: 'color' } })
 * ```
 */
export function defineFieldPlugin<T = unknown>(
  plugin: FieldPlugin<T>,
): FieldPlugin<T> {
  return plugin;
}

// =============================================================================
// Screen Plugin
// =============================================================================

/** Screen Plugin Definition (custom admin screens) */
export interface ScreenPlugin {
  name: string;
  label: string;
  icon?: string;
  Component: ComponentType;
  /** Layout: sidebar or fullscreen */
  layout?: "sidebar" | "fullscreen";
}

/**
 * Define a screen plugin
 */
export function defineScreenPlugin(plugin: ScreenPlugin): ScreenPlugin {
  return plugin;
}

// =============================================================================
// Auth Plugin
// =============================================================================

/** User type for auth plugins */
export interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
  avatar?: string;
}

/** Auth Plugin Definition */
export interface AuthPlugin {
  name: string;
  /** Check if user is authenticated */
  isAuthenticated: () => Promise<boolean>;
  /** Get current user */
  getUser: () => Promise<User | null>;
  /** Sign in */
  signIn: () => Promise<void>;
  /** Sign out */
  signOut: () => Promise<void>;
  /** Get access token */
  getToken: () => Promise<string | null>;
}

/**
 * Define an auth plugin
 */
export function defineAuthPlugin(plugin: AuthPlugin): AuthPlugin {
  return plugin;
}

// =============================================================================
// Media Plugin
// =============================================================================

export interface MediaItem {
  id: string;
  filename: string;
  src: string;
  type: "file" | "directory" | "folder";
  size?: number;
  previewSrc?: string;
  /** Whether this item is protected and cannot be deleted */
  isProtected?: boolean;
}

/** Media Plugin Definition */
export interface MediaPlugin {
  name: string;
  /** Upload a file */
  upload: (file: File, path?: string) => Promise<MediaItem>;
  /** List files in a directory */
  list: (path?: string) => Promise<MediaItem[]>;
  /** Delete a file or folder */
  delete: (path: string) => Promise<void>;
  /** Create a folder */
  createFolder?: (path: string) => Promise<MediaItem>;
}

/**
 * Define a media plugin
 */
export function defineMediaPlugin(plugin: MediaPlugin): MediaPlugin {
  return plugin;
}

// =============================================================================
// Plugin Registry
// =============================================================================

export interface PluginRegistry {
  fields: Map<string, FieldPlugin>;
  screens: Map<string, ScreenPlugin>;
  auth?: AuthPlugin;
  media?: MediaPlugin;
}

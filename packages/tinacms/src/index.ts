import type { TinaProviderProps } from "./types";

// TinaProvider - Context provider for TinaCMS
// In TinaCMS v4, we use Zustand directly so the provider is minimal
// It mainly handles initialization and setup
export function TinaProvider({ children }: TinaProviderProps) {
  // In a real implementation, we would:
  // 1. Initialize the Tina client with apiUrl, clientId, branch
  // 2. Set up auth token if provided
  // 3. Initialize event listeners
  // 4. Set up postMessage communication if in iframe

  // For now, this is a simple passthrough
  // The actual Zustand store is accessed via hooks directly
  return children;
}

// Re-export everything
export * from "./types";
export * from "./store";
export * from "./hooks";
export * from "./events";
export * from "./plugins/fields";
export * from "./plugins/media";
export * from "./init";

// Framework adapters should be imported from their specific paths:
// - React/Next.js: import { useTina } from 'tinacms/adapters/react'
// - Vue (future): import { useTina } from 'tinacms/adapters/vue'
// - Svelte (future): import { useTina } from 'tinacms/adapters/svelte'
//
// This keeps the main entry point framework-agnostic and allows
// tree-shaking of unused adapters.

// Re-export adapter types from core (these are framework-agnostic)
export type {
  UseTinaProps,
  UseTinaResult,
  VisualEditingOptions,
  VisualEditingResult,
  FrameworkAdapter,
  FrameworkAdapterDefinition,
  RouterInstance,
  LinkProps,
  RouterAdapter,
  DataFetchingAdapter,
  TinaMarkdownProps,
} from "@tinacms/core";

// Re-export defineFrameworkAdapter for custom adapters
export { defineFrameworkAdapter, isFrameworkAdapter } from "@tinacms/core";

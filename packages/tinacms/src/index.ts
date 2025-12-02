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

// Export React adapter (framework-specific)
export * from "./adapters/react";

/// <reference types="vite/client" />

declare module "virtual:tina-config" {
  import type { TinaConfig } from "@tinacms/core";
  const config: TinaConfig;
  export default config;
}

// Custom environment variables injected by Vite config
interface ImportMetaEnv {
  readonly TINA_GRAPHQL_URL: string;
  readonly TINA_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

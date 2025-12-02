/// <reference types="vite/client" />

declare module "virtual:tina-config" {
  import type { TinaConfig } from "@tinacms/core";
  const config: TinaConfig;
  export default config;
}

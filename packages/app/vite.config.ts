import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";
import { existsSync } from "fs";

// Check if we're building the standalone admin app or the library
const isAppBuild = process.env.BUILD_APP === "true";

/**
 * Virtual module plugin to provide the tina config to the admin app.
 * This allows the admin to import router/urlBuilder functions directly
 * instead of serializing them as strings.
 *
 * The TINA_PROJECT_ROOT environment variable tells us where to find
 * the user's tina/config.ts file. This is set by the CLI when starting
 * the Vite dev server from packages/app.
 */
function tinaConfigPlugin(): Plugin {
  const virtualModuleId = "virtual:tina-config";
  const resolvedVirtualModuleId = "\0" + virtualModuleId;

  // Find the tina config file in the user's project
  const findTinaConfig = (): string | null => {
    const extensions = ["ts", "tsx", "js", "jsx"];
    // Use TINA_PROJECT_ROOT if set (from CLI), otherwise use cwd
    const projectRoot = process.env.TINA_PROJECT_ROOT || process.cwd();

    for (const ext of extensions) {
      const configPath = resolve(projectRoot, `tina/config.${ext}`);
      if (existsSync(configPath)) {
        return configPath;
      }
    }
    return null;
  };

  return {
    name: "tina-config",
    resolveId(id) {
      if (id === virtualModuleId) {
        return resolvedVirtualModuleId;
      }
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        const configPath = findTinaConfig();
        if (configPath) {
          // Re-export the user's tina config
          console.log(`[tina-config] Loading config from: ${configPath}`);
          return `export { default } from "${configPath}";`;
        }
        // No config found, export empty object
        console.warn(
          `[tina-config] No config found. Checked TINA_PROJECT_ROOT: ${process.env.TINA_PROJECT_ROOT}, cwd: ${process.cwd()}`,
        );
        return `export default { collections: [] };`;
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    tinaConfigPlugin(),
    react({
      babel: {
        // Increase compact threshold to avoid "deoptimised styling" warning
        // for large files like @tinacms/ui (>500KB)
        compact: false,
        // Only enable React Compiler in production
        plugins:
          mode === "production"
            ? [["babel-plugin-react-compiler", { target: "19" }]]
            : [],
      },
    }),
    tailwindcss(),
  ],
  // Environment variables - these can be set by CLI
  // TINA_GRAPHQL_URL and TINA_API_URL are passed from CLI when starting dev server
  define: {
    // Make env vars available even if not prefixed with VITE_
    "import.meta.env.TINA_GRAPHQL_URL": JSON.stringify(
      process.env.TINA_GRAPHQL_URL || "http://localhost:4001/graphql",
    ),
    "import.meta.env.TINA_API_URL": JSON.stringify(
      process.env.TINA_API_URL || "http://localhost:4001",
    ),
  },
  // Dev server configuration for hot reload
  // Note: When run via CLI, port is passed via --port flag
  server: {
    port: 5173,
    strictPort: true, // Fail if port is taken (CLI finds open port first)
    cors: true,
  },
  // Base path for admin app when served from /admin
  base: isAppBuild ? "/admin/" : "/",
  build: isAppBuild
    ? {
        // Standalone SPA build for CLI to serve
        outDir: "dist/app",
        emptyOutDir: true,
        rollupOptions: {
          input: resolve(__dirname, "index.html"),
        },
      }
    : {
        // Library build for npm package
        outDir: "dist",
        lib: {
          entry: resolve(__dirname, "src/index.tsx"),
          name: "TinaCMSApp",
          formats: ["es"],
          fileName: "index",
        },
        rollupOptions: {
          external: ["react", "react-dom", "react/jsx-runtime"],
          output: {
            globals: {
              react: "React",
              "react-dom": "ReactDOM",
            },
          },
        },
        cssCodeSplit: false,
      },
}));

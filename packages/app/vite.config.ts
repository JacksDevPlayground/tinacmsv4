import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";

// Check if we're building the standalone admin app or the library
const isAppBuild = process.env.BUILD_APP === "true";

export default defineConfig(({ mode }) => ({
  plugins: [
    react({
      // Disable React Compiler in dev mode to avoid preamble detection issues
      babel:
        mode === "production"
          ? {
              plugins: [["babel-plugin-react-compiler", { target: "19" }]],
            }
          : undefined,
    }),
    tailwindcss(),
  ],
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

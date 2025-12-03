import type { NextConfig } from "next";
import { resolve } from "path";

const nextConfig: NextConfig = {
  // Transpile workspace packages so Next.js can resolve subpath exports
  transpilePackages: ["tinacms", "@tinacms/core"],

  // Set the workspace root to silence the multiple lockfiles warning
  outputFileTracingRoot: resolve(__dirname, "../../"),

  async rewrites() {
    return [
      {
        // Serve admin SPA for /admin route
        source: "/admin",
        destination: "/admin/index.html",
      },
    ];
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Transpile workspace packages so Next.js can resolve subpath exports
  transpilePackages: ["tinacms", "@tinacms/core"],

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

import type { NextConfig } from "next";

// Server-side address of the API. The browser never calls it directly: /api/v1/* is proxied
// (D-008), so session cookies are first-party.
const API_INTERNAL_URL = (process.env.API_INTERNAL_URL ?? "http://localhost:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Internal workspace packages ship TypeScript source; Next compiles them with the app.
  transpilePackages: ["@hantopik/api-client", "@hantopik/types"],
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_INTERNAL_URL}/api/v1/:path*` }];
  },
};

export default nextConfig;

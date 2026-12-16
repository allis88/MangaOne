import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker: a small self-contained server (node server.js) instead of the whole node_modules folder
  output: "standalone",

  // Lets phones/other devices on the same Wi-Fi use the dev server (npm run dev)
  allowedDevOrigins: ["10.156.10.244"],

  // The website forwards /api/... to the C# API. Then the browser only talks to ONE address,
  // which is what makes it work in Docker or behind a public link. Locally the API is on :5050,
  // in Docker it's the "api" container (set at build time with API_PROXY_URL).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_PROXY_URL ?? "http://localhost:5050"}/api/:path*` }];
  },

  // cacheComponents / partialPrefetching are turned off: this app renders in the browser
  // and gets its data from the C# API, so server-side caching isn't used.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

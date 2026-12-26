import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 개발 서버가 AGENTS.md를 자동으로 만들지 않게 한다.
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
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

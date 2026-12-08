import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse resolves its PDF.js worker relative to its installed package files.
  // Keep it external to Next's server bundle so the worker path is not rewritten into .next.
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;

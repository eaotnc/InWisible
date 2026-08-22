import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Do not auto-generate AGENTS.md / CLAUDE.md on build/dev.
  agentRules: false,
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;

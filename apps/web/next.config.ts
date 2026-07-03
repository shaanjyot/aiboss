import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function loadMonorepoEnv() {
  const envPath = path.join(process.cwd(), "../../.env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadMonorepoEnv();

const nextConfig: NextConfig = {
  transpilePackages: [
    "@aiboss/shared",
    "@aiboss/ai-gateway",
    "@aiboss/mastra-agents",
    "@aiboss/mcp-gateway",
    "@aiboss/jobs",
    "@aiboss/harness-eval",
  ],
  serverExternalPackages: ["@mastra/core", "mastra"],
  async headers() {
    return [
      {
        source: "/api/v1/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
        ],
      },
    ];
  },
};

export default nextConfig;

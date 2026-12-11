import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const envPath = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
].find((p) => fs.existsSync(p));
if (envPath && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const nextConfig: NextConfig = {
  output: "standalone",
  devIndicators: false,
  serverExternalPackages: ["tailwindcss", "sharp", "playwright-core"],
  transpilePackages: [
    "@builder/db",
    "@builder/registry",
    "@builder/document-engine",
    "@builder/ai-core",
  ],
};

export default nextConfig;

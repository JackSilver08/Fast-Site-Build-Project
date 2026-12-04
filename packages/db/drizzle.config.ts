import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

const envPath = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
].find((p) => fs.existsSync(p));
if (envPath && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://builder:builder_secret@localhost:5433/ai_website_builder",
  },
});

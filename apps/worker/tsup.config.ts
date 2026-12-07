import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  clean: true,
  noExternal: ["@builder/db", "@builder/document-engine", "@builder/registry"],
  external: [
    "archiver",
    "bullmq",
    "ioredis",
    "postgres",
    "react",
    "react-dom",
    "tailwindcss",
    "@aws-sdk/client-s3",
  ],
});

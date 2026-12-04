import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  clean: true,
  noExternal: ["@builder/db", "@builder/registry"],
  external: [
    "archiver",
    "bullmq",
    "ioredis",
    "postgres",
    "react",
    "react-dom",
    "@aws-sdk/client-s3",
  ],
});

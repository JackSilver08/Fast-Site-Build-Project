import fs from "node:fs";
import { defineConfig } from "@playwright/test";

const systemChrome = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].find((candidate) => fs.existsSync(candidate));

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    viewport: { width: 1600, height: 960 },
    headless: true,
    launchOptions: systemChrome ? { executablePath: systemChrome } : undefined,
    trace: "retain-on-failure",
  },
});

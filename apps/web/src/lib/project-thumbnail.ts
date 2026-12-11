import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { SESSION_COOKIE_NAME } from "@/lib/session";

let queue = Promise.resolve();
const pending = new Map<string, Promise<Buffer>>();

export function captureProjectThumbnail(projectId: string, token: string): Promise<Buffer> {
  const existing = pending.get(projectId);
  if (existing) return existing;
  if (pending.size >= 30) return Promise.reject(new Error("Thumbnail queue is full"));
  const task = queue.then(() => capture(projectId, token));
  pending.set(projectId, task);
  queue = task.then(() => undefined, () => undefined);
  void queue.then(() => pending.delete(projectId));
  return task;
}

async function capture(projectId: string, token: string): Promise<Buffer> {
  const executableCandidates = process.platform === "win32"
    ? [
        process.env.CHROMIUM_PATH,
        process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe` : undefined,
        process.env.ProgramFiles ? `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe` : undefined,
        process.env["ProgramFiles(x86)"] ? `${process.env["ProgramFiles(x86)"]}\\Google\\Chrome\\Application\\chrome.exe` : undefined,
        process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\Microsoft\\Edge\\Application\\msedge.exe` : undefined,
        process.env.ProgramFiles ? `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe` : undefined,
        process.env["ProgramFiles(x86)"] ? `${process.env["ProgramFiles(x86)"]}\\Microsoft\\Edge\\Application\\msedge.exe` : undefined,
      ]
    : [process.env.CHROMIUM_PATH, "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"];
  const executablePath = executableCandidates.find((path): path is string => Boolean(path && existsSync(path)));
  if (!executablePath) throw new Error("Chromium executable not found");
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid local server port");
  const origin = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ executablePath, headless: true, chromiumSandbox: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1, javaScriptEnabled: false, serviceWorkers: "block" });
    await context.addCookies([{ name: SESSION_COOKIE_NAME, value: token, url: origin, httpOnly: true, sameSite: "Strict" }]);
    // User-controlled images and embeds must not reach the internal network or external services.
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      const nestedDocument = route.request().isNavigationRequest() && Boolean(route.request().frame().parentFrame());
      const allowed = !nestedDocument && url.origin === origin && (url.pathname === `/project-preview/${projectId}` || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/images/") || url.pathname.startsWith("/api/v1/assets/"));
      return allowed ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    const response = await page.goto(`${origin}/project-preview/${projectId}`, { waitUntil: "load", timeout: 20_000 });
    if (!response?.ok()) throw new Error(`Preview returned ${response?.status()}`);
    const screenshot = await page.screenshot({ type: "png", timeout: 10_000 });
    return await sharp(screenshot).resize({ width: 720 }).webp({ quality: 78 }).toBuffer();
  } finally {
    await browser.close();
  }
}

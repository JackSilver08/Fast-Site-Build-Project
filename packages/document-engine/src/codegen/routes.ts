import path from "node:path";

/**
 * Converts a route ("/", "/about", "/services/web") into a clean static HTML file path.
 */
export function routeToHtmlFilePath(route: string, isHome = false): string {
  const clean = route.trim().replace(/^\/+|\/+$/g, "");
  if (isHome || clean === "" || clean === "index") {
    return "index.html";
  }
  const safeSegments = clean
    .split("/")
    .map((seg) => seg.replace(/[^a-zA-Z0-9_-]/g, "-"))
    .filter(Boolean);
  if (safeSegments.length === 0) return "index.html";
  return `${safeSegments.join("/")}.html`;
}

/**
 * Computes a relative path from an HTML file to another static file or route (works on file://).
 */
export function computeRelativeHref(
  fromHtmlPath: string,
  targetAssetOrHtmlPath: string
): string {
  const fromDir = path.posix.dirname(fromHtmlPath);
  const rel = path.posix.relative(
    fromDir === "." ? "" : fromDir,
    targetAssetOrHtmlPath
  );
  if (!rel) return "./index.html";
  if (rel.startsWith(".")) return rel;
  return `./${rel}`;
}

import type { CanonicalPuckData, ThemeTokens } from "@builder/registry";
import type { PageCodegenInput } from "./js-compiler";
import { computeRelativeHref, routeToHtmlFilePath } from "./routes";

export interface CompiledHtmlFile {
  route: string;
  title: string;
  filePath: string;
  html: string;
  hasUnconfiguredForm: boolean;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rewriteInternalLinks(
  markup: string,
  fromHtmlPath: string,
  routeToFileMap: Map<string, string>
): string {
  return markup.replace(/href=(["'])([^"']+)\1/g, (full, quote, href) => {
    if (!href.startsWith("/") || href.startsWith("//")) {
      return full;
    }
    const [routePart, hashPart] = href.split("#");
    const normalizedRoute = routePart || "/";
    const targetFile = routeToFileMap.get(normalizedRoute);
    if (!targetFile) {
      return full;
    }
    const rel = computeRelativeHref(fromHtmlPath, targetFile);
    return `href=${quote}${rel}${hashPart ? `#${hashPart}` : ""}${quote}`;
  });
}

export function compileProjectHtmlPages(params: {
  pages: PageCodegenInput[];
  renderPageMarkup: (data: CanonicalPuckData) => string;
  theme?: Partial<ThemeTokens>;
}): CompiledHtmlFile[] {
  const { pages, renderPageMarkup, theme } = params;

  const routeToFileMap = new Map<string, string>();
  for (const page of pages) {
    routeToFileMap.set(
      page.route,
      routeToHtmlFilePath(page.route, page.isHome)
    );
  }

  return pages.map((page) => {
    const filePath = routeToFileMap.get(page.route) ?? "index.html";
    const rawMarkup = renderPageMarkup(page.data);
    const markup = rewriteInternalLinks(rawMarkup, filePath, routeToFileMap);
    const hasUnconfiguredForm = markup.includes('data-has-endpoint="false"');

    const cssHref = computeRelativeHref(filePath, "css/style.css");
    const jsHref = computeRelativeHref(filePath, "js/main.js");
    const pageTitle = String(
      page.data.root?.props?.title || page.title || "Website"
    );

    const collectedFonts = new Set<string>();
    const scanFonts = (node: unknown): void => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        node.forEach(scanFonts);
        return;
      }
      const rec = node as Record<string, unknown>;
      if (typeof rec.fontFamily === "string" && rec.fontFamily.trim()) {
        collectedFonts.add(rec.fontFamily.trim());
      }
      if (typeof rec.themeFontFamily === "string" && rec.themeFontFamily.trim()) {
        collectedFonts.add(rec.themeFontFamily.trim());
      }
      Object.values(rec).forEach(scanFonts);
    };
    scanFonts(page.data);
    const nonDefaultFonts = Array.from(collectedFonts).filter(
      (f) => f && f !== "system-ui"
    );
    const googleFontsTags =
      nonDefaultFonts.length > 0
        ? `\n  <link rel="preconnect" href="https://fonts.googleapis.com" />\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${nonDefaultFonts
            .map(
              (f) =>
                `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;500;600;700;800`
            )
            .join("&")}&display=swap" />`
        : "";

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>${googleFontsTags}
  <link rel="stylesheet" href="${cssHref}" />
</head>
<body data-page-route="${escapeHtml(page.route)}"${theme?.animationsEnabled ? ' data-studio-animations="fade"' : ""}>
  ${markup}
  <script src="${jsHref}"></script>
</body>
</html>`;

    return {
      route: page.route,
      title: pageTitle,
      filePath,
      html,
      hasUnconfiguredForm,
    };
  });
}

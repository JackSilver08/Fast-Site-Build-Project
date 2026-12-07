import type { CanonicalPuckData } from "@builder/registry";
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
}): CompiledHtmlFile[] {
  const { pages, renderPageMarkup } = params;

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

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <link rel="stylesheet" href="${cssHref}" />
</head>
<body data-page-route="${escapeHtml(page.route)}">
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

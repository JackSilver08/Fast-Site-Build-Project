import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  compileFlowsToVanillaJs,
  compileProjectCss,
  compileProjectHtmlPages,
  type CompiledHtmlFile,
  type PageCodegenInput,
  type TailwindCompileFn,
} from "@builder/document-engine";
import {
  PuckRender,
  puckConfig,
  type CanonicalPuckData,
  type ThemeTokens,
} from "@builder/registry/puck";

const require = createRequire(import.meta.url);

function resolveTailwindPackageDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "node_modules/tailwindcss"),
    path.resolve(process.cwd(), "apps/web/node_modules/tailwindcss"),
  ];
  for (const dir of candidates) {
    const indexCss = path.join(dir, "index.css");
    if (fs.existsSync(indexCss)) {
      return fs.realpathSync(/* turbopackIgnore: true */ dir);
    }
  }
  try {
    const resolved = require.resolve("tailwindcss/package.json");
    if (!resolved.includes("[external") && fs.existsSync(resolved)) {
      return fs.realpathSync(path.dirname(resolved));
    }
  } catch {
    // ignore virtualized resolution
  }
  return null;
}

async function compileTailwindFromPackage(
  _css: string,
  _options: { base: string; onDependency: (p: string) => void }
): Promise<{ build: (candidates: string[]) => string }> {
  const twDir = resolveTailwindPackageDir();
  if (!twDir) {
    return { build: () => "" };
  }
  const tw = await import("tailwindcss");

  return tw.compile('@import "tailwindcss";', {
    loadStylesheet: async (id: string, base: string) => {
      if (id === "tailwindcss") {
        const indexCss = path.join(twDir, "index.css");
        return {
          path: indexCss,
          base: twDir,
          content: fs.readFileSync(indexCss, "utf8"),
        };
      }
      const resolved = path.resolve(base, id);
      return {
        path: resolved,
        base: path.dirname(resolved),
        content: fs.readFileSync(resolved, "utf8"),
      };
    },
  });
}

export interface CompiledProjectBundle {
  htmlFiles: CompiledHtmlFile[];
  css: string;
  js: string;
  hasUnconfiguredForm: boolean;
}

export async function compileProjectBundle(params: {
  pages: PageCodegenInput[];
  theme?: Partial<ThemeTokens>;
}): Promise<CompiledProjectBundle> {
  const { pages, theme } = params;

  const pagesForHtml = theme?.fontFamily
    ? pages.map((p) => ({
        ...p,
        data: {
          ...p.data,
          root: {
            ...p.data.root,
            props: {
              ...p.data.root?.props,
              themeFontFamily: theme.fontFamily,
            },
          },
        },
      }))
    : pages;

  const htmlFiles = compileProjectHtmlPages({
    pages: pagesForHtml,
    theme,
    renderPageMarkup: (data: CanonicalPuckData) =>
      renderToStaticMarkup(
        React.createElement(PuckRender, {
          config: puckConfig,
          data,
        })
      ),
  });

  const css = await compileProjectCss({
    htmlDocuments: htmlFiles.map((f) => f.html),
    pages,
    theme,
    tailwindBaseDir: process.cwd(),
    tailwindCompile: compileTailwindFromPackage as TailwindCompileFn,
  });

  const js = compileFlowsToVanillaJs(pages);
  const hasUnconfiguredForm = htmlFiles.some((f) => f.hasUnconfiguredForm);

  return {
    htmlFiles,
    css,
    js,
    hasUnconfiguredForm,
  };
}

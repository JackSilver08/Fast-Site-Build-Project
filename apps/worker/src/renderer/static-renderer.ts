import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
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
  try {
    return path.dirname(require.resolve("tailwindcss/package.json"));
  } catch {
    const webTwPkg = path.resolve(
      process.cwd(),
      "../../apps/web/node_modules/tailwindcss/package.json"
    );
    if (fs.existsSync(webTwPkg)) {
      return path.dirname(webTwPkg);
    }
    return null;
  }
}

async function loadTailwindCompiler(): Promise<TailwindCompileFn | undefined> {
  const twDir = resolveTailwindPackageDir();
  if (!twDir) return undefined;

  const twLibUrl = pathToFileURL(path.join(twDir, "dist/lib.mjs")).href;
  const twMod = (await import(twLibUrl)) as {
    compile: (
      css: string,
      opts: {
        loadStylesheet: (
          id: string,
          base: string
        ) => Promise<{ path: string; base: string; content: string }>;
      }
    ) => Promise<{ build: (candidates: string[]) => string }>;
  };

  return async () =>
    twMod.compile('@import "tailwindcss";', {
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

export interface CompiledStaticSite {
  htmlFiles: CompiledHtmlFile[];
  css: string;
  js: string;
  hasUnconfiguredForm: boolean;
}

export async function renderFullStaticSite(params: {
  pages: PageCodegenInput[];
  theme?: Partial<ThemeTokens>;
}): Promise<CompiledStaticSite> {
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

  const tailwindCompile = await loadTailwindCompiler();
  const css = await compileProjectCss({
    htmlDocuments: htmlFiles.map((f: CompiledHtmlFile) => f.html),
    pages,
    theme,
    tailwindBaseDir: process.cwd(),
    tailwindCompile,
  });

  const js = compileFlowsToVanillaJs(pages);
  const hasUnconfiguredForm = htmlFiles.some(
    (f: CompiledHtmlFile) => f.hasUnconfiguredForm
  );

  return {
    htmlFiles,
    css,
    js,
    hasUnconfiguredForm,
  };
}

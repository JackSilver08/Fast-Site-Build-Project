import {
  compileFrameCss,
  compileResponsiveStyleCss,
  DEFAULT_THEME_TOKENS,
  getBlockSlotKeys,
  type CanonicalBlock,
  type CanonicalPuckData,
  type ElementFrame,
  type ElementLayerMeta,
  type ThemeTokens,
} from "@builder/registry";
import type { PageCodegenInput } from "./js-compiler";

export type TailwindCompileFn = (
  css: string,
  options: { base: string; onDependency: (path: string) => void }
) => Promise<{ build: (candidates: string[]) => string }>;

export type TailwindOptimizeFn = (
  input: string,
  options?: { minify?: boolean }
) => { code: string };

export function extractTailwindCandidates(htmlDocuments: string[]): string[] {
  const candidates = new Set<string>();
  const classAttrRegex = /\bclass(?:Name)?=(["'])([^"']*)\1/g;

  for (const html of htmlDocuments) {
    let match: RegExpExecArray | null;
    while ((match = classAttrRegex.exec(html)) !== null) {
      const value = match[2];
      if (!value) continue;
      for (const token of value.split(/\s+/)) {
        const trimmed = token.trim();
        if (trimmed) candidates.add(trimmed);
      }
    }
  }

  return Array.from(candidates);
}

function buildThemeCssVariables(theme?: Partial<ThemeTokens>): string {
  const merged = { ...DEFAULT_THEME_TOKENS, ...theme };
  return `:root {
  --color-primary: ${merged.primaryColor};
  --color-bg: ${merged.backgroundColor};
  --color-text: ${merged.textColor};
  --font-sans: ${merged.fontFamily};
  --radius-base: ${merged.borderRadius};
}`;
}

function buildRuntimeHelperCss(): string {
  return `
[data-modal-id][data-open="true"] { display: flex !important; }
.canva-freeform-slot { position: relative; isolation: isolate; }
#aiwb-toast-root { position: fixed; bottom: 20px; right: 20px; z-index: 9999; display: flex; flex-direction: column; gap: 8px; }
.aiwb-toast { border-radius: 10px; padding: 10px 16px; font-size: 13px; font-weight: 600; color: #fff; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.2); }
.aiwb-toast-info { background: #2563eb; }
.aiwb-toast-success { background: #059669; }
.aiwb-toast-error { background: #dc2626; }
`.trim();
}

function buildAnimationCss(enabled: boolean): string {
  if (!enabled) return "";
  return `
@keyframes aiwb-fade-in { from { opacity: 0; } to { opacity: 1; } }
body[data-studio-animations="fade"] > * {
  animation: aiwb-fade-in 520ms cubic-bezier(.22, 1, .36, 1) both;
}
@media (prefers-reduced-motion: reduce) {
  body[data-studio-animations="fade"] > * { animation: none; }
}`.trim();
}

export async function compileProjectCss(params: {
  htmlDocuments: string[];
  pages: PageCodegenInput[];
  theme?: Partial<ThemeTokens>;
  tailwindBaseDir?: string;
  tailwindCompile?: TailwindCompileFn;
  tailwindOptimize?: TailwindOptimizeFn;
}): Promise<string> {
  const {
    htmlDocuments,
    pages,
    theme,
    tailwindBaseDir,
    tailwindCompile,
    tailwindOptimize,
  } = params;

  const customRules: string[] = [];
  if (theme?.fontFamily || theme?.backgroundColor || theme?.textColor) {
    const bodyDecls: string[] = [];
    if (theme.fontFamily) {
      bodyDecls.push(
        `font-family: ${JSON.stringify(theme.fontFamily)}, system-ui, sans-serif;`
      );
    }
    if (theme.backgroundColor && /^#[0-9a-fA-F]{3,8}$/.test(theme.backgroundColor)) {
      bodyDecls.push(`background-color: ${theme.backgroundColor};`);
    }
    if (theme.textColor && /^#[0-9a-fA-F]{3,8}$/.test(theme.textColor)) {
      bodyDecls.push(`color: ${theme.textColor};`);
    }
    if (bodyDecls.length > 0) {
      customRules.push(`body { ${bodyDecls.join(" ")} }`);
    }
  }
  for (const page of pages) {
    const walkWithParent = (
      list: unknown,
      parentBlock: CanonicalBlock | null
    ) => {
      if (!Array.isArray(list)) return;
      const isFreeformChild =
        parentBlock?.type === "FreeformFrame" ||
        parentBlock?.type === "GroupBlock";
      const keepFreeformOnMobile = Boolean(
        parentBlock?.props?.keepFreeformOnMobile
      );

      for (let i = 0; i < list.length; i++) {
        const raw = list[i];
        if (!raw || typeof raw !== "object" || !("type" in raw)) continue;
        const block = raw as CanonicalBlock;

        if (block.props?.id && block.props?.responsiveStyle) {
          const css = compileResponsiveStyleCss(
            block.props.id,
            block.props.responsiveStyle
          );
          if (css) customRules.push(css);
        }
        if (block.props?.id && block.props?.visualStyle) {
          const visualCss = compileResponsiveStyleCss(
            block.props.id,
            block.props.visualStyle
          );
          if (visualCss) customRules.push(visualCss);
        }
        if (block.props?.id) {
          const frameCss = compileFrameCss({
            elementId: block.props.id,
            frame: block.props.frame as ElementFrame | undefined,
            layer: block.props.layer as ElementLayerMeta | undefined,
            isFreeformChild,
            keepFreeformOnMobile,
            zIndex: isFreeformChild ? i + 1 : undefined,
          });
          if (frameCss) customRules.push(frameCss);
        }
        if (block.props?.id && block.type === "ImageBlock") {
          const fit = block.props.fit === "fit" ? "contain" : "cover";
          const fx =
            typeof block.props.focusX === "number" ? block.props.focusX : 50;
          const fy =
            typeof block.props.focusY === "number" ? block.props.focusY : 50;
          const zoom =
            typeof block.props.cropZoom === "number" && block.props.cropZoom > 1
              ? block.props.cropZoom
              : 1;
          const safeId = block.props.id.replace(/[^a-zA-Z0-9_-]/g, "");
          if (safeId) {
            const imgDecls = [
              `object-fit: ${fit};`,
              `object-position: ${fx}% ${fy}%;`,
              ...(zoom > 1
                ? [
                    `transform: scale(${zoom});`,
                    `transform-origin: ${fx}% ${fy}%;`,
                  ]
                : []),
            ];
            customRules.push(`#${safeId} img { ${imgDecls.join(" ")} }`);
          }
        }
        if (
          block.props?.id &&
          block.type === "HeroSection" &&
          block.props?.ctaStyle
        ) {
          const ctaCss = compileResponsiveStyleCss(
            `${block.props.id}-cta`,
            block.props.ctaStyle
          );
          if (ctaCss) customRules.push(ctaCss);
        }
        if (
          block.props?.id &&
          block.type === "ContactForm" &&
          typeof block.props?.buttonColor === "string" &&
          /^#[0-9a-fA-F]{3,8}$/.test(block.props.buttonColor.trim())
        ) {
          const btnColor = block.props.buttonColor.trim();
          customRules.push(
            `#${block.props.id} button[type="submit"] { background-color: ${btnColor}; border-color: ${btnColor}; }`
          );
        }

        for (const slotKey of getBlockSlotKeys(block)) {
          walkWithParent(block.props?.[slotKey], block);
        }
      }
    };

    const docData = page.data as CanonicalPuckData;
    walkWithParent(docData.content, null);
  }

  let tailwindCss = `*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; font-family: var(--font-sans); color: var(--color-text); background: var(--color-bg); line-height: 1.5; }
img { max-width: 100%; height: auto; }`;

  if (tailwindCompile && tailwindBaseDir) {
    const candidates = extractTailwindCandidates(htmlDocuments);
    const compiler = await tailwindCompile('@import "tailwindcss";', {
      base: tailwindBaseDir,
      onDependency: () => {},
    });
    const built = compiler.build(candidates);
    tailwindCss = tailwindOptimize
      ? tailwindOptimize(built, { minify: true }).code
      : built;
  }

  return [
    "/* Generated by AI Website Builder - Stylesheet */",
    buildThemeCssVariables(theme),
    tailwindCss,
    customRules.join("\n"),
    buildAnimationCss(Boolean(theme?.animationsEnabled)),
    buildRuntimeHelperCss(),
  ]
    .filter(Boolean)
    .join("\n\n");
}

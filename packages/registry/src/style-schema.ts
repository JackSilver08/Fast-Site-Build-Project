import { z } from "zod";

export const ElementStylePropsSchema = z.object({
  paddingY: z.enum(["none", "sm", "md", "lg", "xl"]).optional(),
  paddingX: z.enum(["none", "sm", "md", "lg"]).optional(),
  backgroundColor: z.string().max(40).optional(),
  textColor: z.string().max(40).optional(),
  borderRadius: z.enum(["none", "sm", "md", "lg", "full"]).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
});

export type ElementStyleProps = z.infer<typeof ElementStylePropsSchema>;

export const ResponsiveStyleSchema = z.object({
  base: ElementStylePropsSchema.default({}),
  tablet: ElementStylePropsSchema.optional(),
  mobile: ElementStylePropsSchema.optional(),
});

export type ResponsiveStyle = z.infer<typeof ResponsiveStyleSchema>;

const PADDING_Y_MAP: Record<string, string> = {
  none: "0px",
  sm: "16px",
  md: "36px",
  lg: "64px",
  xl: "96px",
};

const PADDING_X_MAP: Record<string, string> = {
  none: "0px",
  sm: "12px",
  md: "24px",
  lg: "48px",
};

const RADIUS_MAP: Record<string, string> = {
  none: "0px",
  sm: "6px",
  md: "12px",
  lg: "20px",
  full: "9999px",
};

function stylePropsToCssDeclarations(style?: ElementStyleProps): string[] {
  if (!style) return [];
  const decls: string[] = [];
  if (style.paddingY && PADDING_Y_MAP[style.paddingY]) {
    const py = PADDING_Y_MAP[style.paddingY];
    decls.push(`padding-top: ${py};`, `padding-bottom: ${py};`);
  }
  if (style.paddingX && PADDING_X_MAP[style.paddingX]) {
    const px = PADDING_X_MAP[style.paddingX];
    decls.push(`padding-left: ${px};`, `padding-right: ${px};`);
  }
  if (style.backgroundColor && /^#[0-9a-fA-F]{3,8}$|^rgb|^var\(/.test(style.backgroundColor.trim())) {
    decls.push(`background-color: ${style.backgroundColor.trim()};`);
  }
  if (style.textColor && /^#[0-9a-fA-F]{3,8}$|^rgb|^var\(/.test(style.textColor.trim())) {
    decls.push(`color: ${style.textColor.trim()};`);
  }
  if (style.borderRadius && RADIUS_MAP[style.borderRadius]) {
    decls.push(`border-radius: ${RADIUS_MAP[style.borderRadius]};`);
  }
  if (style.textAlign) {
    decls.push(`text-align: ${style.textAlign};`);
  }
  return decls;
}

export function getElementStyleObject(
  responsive?: ResponsiveStyle
): Record<string, string> {
  const base = responsive?.base;
  if (!base) return {};
  const result: Record<string, string> = {};
  if (base.paddingY && PADDING_Y_MAP[base.paddingY]) {
    result.paddingTop = PADDING_Y_MAP[base.paddingY]!;
    result.paddingBottom = PADDING_Y_MAP[base.paddingY]!;
  }
  if (base.paddingX && PADDING_X_MAP[base.paddingX]) {
    result.paddingLeft = PADDING_X_MAP[base.paddingX]!;
    result.paddingRight = PADDING_X_MAP[base.paddingX]!;
  }
  if (base.backgroundColor && base.backgroundColor.trim()) {
    result.backgroundColor = base.backgroundColor.trim();
  }
  if (base.textColor && base.textColor.trim()) {
    result.color = base.textColor.trim();
  }
  if (base.borderRadius && RADIUS_MAP[base.borderRadius]) {
    result.borderRadius = RADIUS_MAP[base.borderRadius]!;
  }
  if (base.textAlign) {
    result.textAlign = base.textAlign;
  }
  return result;
}

export function compileResponsiveStyleCss(
  elementId: string,
  responsive?: ResponsiveStyle
): string {
  if (!responsive) return "";
  const safeId = elementId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) return "";

  const chunks: string[] = [];
  const baseDecls = stylePropsToCssDeclarations(responsive.base);
  if (baseDecls.length > 0) {
    chunks.push(`#${safeId} { ${baseDecls.join(" ")} }`);
  }
  const tabletDecls = stylePropsToCssDeclarations(responsive.tablet);
  if (tabletDecls.length > 0) {
    chunks.push(`@media (max-width: 1024px) { #${safeId} { ${tabletDecls.join(" ")} } }`);
  }
  const mobileDecls = stylePropsToCssDeclarations(responsive.mobile);
  if (mobileDecls.length > 0) {
    chunks.push(`@media (max-width: 768px) { #${safeId} { ${mobileDecls.join(" ")} } }`);
  }
  return chunks.join("\n");
}

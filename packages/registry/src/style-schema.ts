import { z } from "zod";

export const GOOGLE_FONT_OPTIONS = [
  { label: "Mặc định (Inter)", value: "Inter" },
  { label: "Be Vietnam Pro", value: "Be Vietnam Pro" },
  { label: "Plus Jakarta Sans", value: "Plus Jakarta Sans" },
  { label: "Roboto", value: "Roboto" },
  { label: "Montserrat", value: "Montserrat" },
  { label: "Playfair Display", value: "Playfair Display" },
  { label: "Space Grotesk", value: "Space Grotesk" },
] as const;

export const FrameSchema = z.object({
  x: z.number().min(-2000).max(5000).optional(),
  y: z.number().min(-2000).max(10000).optional(),
  w: z.number().min(16).max(3000).optional(),
  h: z.number().min(16).max(5000).optional(),
  rotate: z.number().min(-360).max(360).optional(),
  zIndex: z.number().optional(),
  lockRatio: z.boolean().optional(),
});

export type ElementFrame = z.infer<typeof FrameSchema>;

export const LayerMetaSchema = z.object({
  name: z.string().max(80).optional(),
  hidden: z.boolean().optional(),
  locked: z.boolean().optional(),
});

export type ElementLayerMeta = z.infer<typeof LayerMetaSchema>;

export const ElementVisualStyleSchema = z.object({
  // Typography
  fontFamily: z.string().max(80).optional(),
  fontSize: z.number().min(10).max(120).optional(),
  fontWeight: z.enum(["400", "500", "600", "700", "800"]).optional(),
  lineHeight: z.number().min(0.9).max(2.6).optional(),
  letterSpacing: z.number().min(-5).max(24).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  textColor: z.string().max(60).optional(),

  // Surface & Box
  backgroundColor: z.string().max(120).optional(),
  backgroundImage: z.string().max(500).optional(),
  backgroundSize: z.enum(["cover", "contain", "auto"]).optional(),
  backgroundPosition: z.enum(["center", "top", "bottom"]).optional(),
  backgroundOverlay: z.string().max(80).optional(),
  borderColor: z.string().max(60).optional(),
  borderWidth: z.number().min(0).max(16).optional(),
  borderRadius: z.number().min(0).max(9999).optional(),
  radiusTL: z.number().min(0).max(9999).optional(),
  radiusTR: z.number().min(0).max(9999).optional(),
  radiusBR: z.number().min(0).max(9999).optional(),
  radiusBL: z.number().min(0).max(9999).optional(),
  radiusLinked: z.boolean().optional(),
  shadow: z.enum(["none", "sm", "md", "lg"]).optional(),
  opacity: z.number().min(0).max(100).optional(),

  // Spacing
  paddingTop: z.number().min(0).max(200).optional(),
  paddingBottom: z.number().min(0).max(200).optional(),
  paddingX: z.number().min(0).max(200).optional(),
  marginTop: z.number().min(0).max(200).optional(),
  marginBottom: z.number().min(0).max(200).optional(),
  gap: z.number().min(0).max(120).optional(),
});

export type ElementVisualStyle = z.infer<typeof ElementVisualStyleSchema>;

export const ResponsiveStyleSchema = z.object({
  base: ElementVisualStyleSchema.default({}),
  tablet: ElementVisualStyleSchema.optional(),
  mobile: ElementVisualStyleSchema.optional(),
});

export type ResponsiveStyle = z.infer<typeof ResponsiveStyleSchema>;

const SHADOW_MAP: Record<string, string> = {
  none: "none",
  sm: "0 1px 3px rgba(15, 23, 42, 0.08)",
  md: "0 6px 20px rgba(15, 23, 42, 0.12)",
  lg: "0 16px 36px rgba(15, 23, 42, 0.18)",
};

function sanitizeBgImageUrl(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/["'()\\;<>{}\s]/.test(trimmed)) return null;
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed;
  }
  return null;
}

function sanitizeColor(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ||
    /^rgba?\([^;{}]+\)$/.test(trimmed) ||
    /^linear-gradient\([^;{}]+\)$/.test(trimmed) ||
    /^var\(--[a-zA-Z0-9_-]+\)$/.test(trimmed) ||
    trimmed === "transparent"
  ) {
    return trimmed;
  }
  return null;
}

export function resolveCornerRadiusCss(
  style?: ElementVisualStyle
): string | undefined {
  if (!style) return undefined;
  const hasIndividual =
    typeof style.radiusTL === "number" ||
    typeof style.radiusTR === "number" ||
    typeof style.radiusBR === "number" ||
    typeof style.radiusBL === "number";

  if (hasIndividual) {
    const fallback = style.borderRadius ?? 0;
    const tl = style.radiusTL ?? fallback;
    const tr = style.radiusTR ?? fallback;
    const br = style.radiusBR ?? fallback;
    const bl = style.radiusBL ?? fallback;
    if (tl === tr && tr === br && br === bl) {
      return `${tl}px`;
    }
    return `${tl}px ${tr}px ${br}px ${bl}px`;
  }

  if (typeof style.borderRadius === "number") {
    return `${style.borderRadius}px`;
  }
  return undefined;
}

function styleToCssDecls(style?: ElementVisualStyle): string[] {
  if (!style) return [];
  const decls: string[] = [];

  if (style.fontFamily) {
    decls.push(
      `font-family: ${JSON.stringify(style.fontFamily)}, system-ui, sans-serif;`
    );
  }
  if (typeof style.fontSize === "number") {
    decls.push(`font-size: ${style.fontSize}px;`);
  }
  if (style.fontWeight) {
    decls.push(`font-weight: ${style.fontWeight};`);
  }
  if (typeof style.lineHeight === "number") {
    decls.push(`line-height: ${style.lineHeight};`);
  }
  if (typeof style.letterSpacing === "number") {
    decls.push(`letter-spacing: ${style.letterSpacing}px;`);
  }
  if (style.textAlign) {
    decls.push(`text-align: ${style.textAlign};`);
  }
  const tc = sanitizeColor(style.textColor);
  if (tc) {
    decls.push(`color: ${tc};`);
  }
  const bg = sanitizeColor(style.backgroundColor);
  if (bg) {
    if (bg.startsWith("linear-gradient")) {
      decls.push(`background-image: ${bg};`);
    } else {
      decls.push(`background-color: ${bg};`);
    }
  }
  const bgImg = sanitizeBgImageUrl(style.backgroundImage);
  if (bgImg) {
    const overlay = sanitizeColor(style.backgroundOverlay);
    decls.push(
      `background-image: ${overlay ? `linear-gradient(${overlay}, ${overlay}), ` : ""}url("${bgImg}");`
    );
    decls.push(`background-size: ${style.backgroundSize ?? "cover"};`);
    decls.push(
      `background-position: ${style.backgroundPosition ?? "center"};`
    );
    decls.push(`background-repeat: no-repeat;`);
  }
  const bc = sanitizeColor(style.borderColor);
  if (bc || typeof style.borderWidth === "number") {
    const bw = style.borderWidth ?? 1;
    if (bw > 0) {
      decls.push(`border-style: solid;`);
      decls.push(`border-width: ${bw}px;`);
      if (bc) decls.push(`border-color: ${bc};`);
    } else if (style.borderWidth === 0) {
      decls.push(`border-width: 0px;`);
    }
  }
  const radiusCss = resolveCornerRadiusCss(style);
  if (radiusCss) {
    decls.push(`border-radius: ${radiusCss};`);
  }
  if (style.shadow && SHADOW_MAP[style.shadow]) {
    decls.push(`box-shadow: ${SHADOW_MAP[style.shadow]};`);
  }
  if (typeof style.opacity === "number") {
    const op = Math.max(0, Math.min(1, style.opacity / 100));
    decls.push(`opacity: ${op};`);
  }
  if (typeof style.paddingTop === "number") {
    decls.push(`padding-top: ${style.paddingTop}px;`);
  }
  if (typeof style.paddingBottom === "number") {
    decls.push(`padding-bottom: ${style.paddingBottom}px;`);
  }
  if (typeof style.paddingX === "number") {
    decls.push(
      `padding-left: ${style.paddingX}px;`,
      `padding-right: ${style.paddingX}px;`
    );
  }
  if (typeof style.marginTop === "number") {
    decls.push(`margin-top: ${style.marginTop}px;`);
  }
  if (typeof style.marginBottom === "number") {
    decls.push(`margin-bottom: ${style.marginBottom}px;`);
  }
  if (typeof style.gap === "number") {
    decls.push(`gap: ${style.gap}px;`);
  }

  return decls;
}

export function getElementStyleObject(
  visual?: ElementVisualStyle | ResponsiveStyle
): Record<string, string | number> {
  if (!visual) return {};
  const base: ElementVisualStyle =
    "base" in visual ? visual.base ?? {} : (visual as ElementVisualStyle);

  const out: Record<string, string | number> = {};
  if (base.fontFamily) {
    out.fontFamily = `"${base.fontFamily}", system-ui, sans-serif`;
  }
  if (typeof base.fontSize === "number") out.fontSize = `${base.fontSize}px`;
  if (base.fontWeight) out.fontWeight = base.fontWeight;
  if (typeof base.lineHeight === "number") out.lineHeight = base.lineHeight;
  if (typeof base.letterSpacing === "number") {
    out.letterSpacing = `${base.letterSpacing}px`;
  }
  if (base.textAlign) out.textAlign = base.textAlign;

  const tc = sanitizeColor(base.textColor);
  if (tc) out.color = tc;

  const bg = sanitizeColor(base.backgroundColor);
  if (bg) {
    if (bg.startsWith("linear-gradient")) out.backgroundImage = bg;
    else out.backgroundColor = bg;
  }
  const bgImg = sanitizeBgImageUrl(base.backgroundImage);
  if (bgImg) {
    const overlay = sanitizeColor(base.backgroundOverlay);
    out.backgroundImage = overlay
      ? `linear-gradient(${overlay}, ${overlay}), url("${bgImg}")`
      : `url("${bgImg}")`;
    out.backgroundSize = base.backgroundSize ?? "cover";
    out.backgroundPosition = base.backgroundPosition ?? "center";
    out.backgroundRepeat = "no-repeat";
  }

  const bc = sanitizeColor(base.borderColor);
  if (bc || typeof base.borderWidth === "number") {
    const bw = base.borderWidth ?? 1;
    if (bw > 0) {
      out.borderStyle = "solid";
      out.borderWidth = `${bw}px`;
      if (bc) out.borderColor = bc;
    } else if (base.borderWidth === 0) {
      out.borderWidth = "0px";
    }
  }
  const radiusCss = resolveCornerRadiusCss(base);
  if (radiusCss) {
    out.borderRadius = radiusCss;
  }
  if (base.shadow && SHADOW_MAP[base.shadow]) {
    out.boxShadow = SHADOW_MAP[base.shadow]!;
  }
  if (typeof base.opacity === "number") {
    out.opacity = Math.max(0, Math.min(1, base.opacity / 100));
  }
  if (typeof base.paddingTop === "number") {
    out.paddingTop = `${base.paddingTop}px`;
  }
  if (typeof base.paddingBottom === "number") {
    out.paddingBottom = `${base.paddingBottom}px`;
  }
  if (typeof base.paddingX === "number") {
    out.paddingLeft = `${base.paddingX}px`;
    out.paddingRight = `${base.paddingX}px`;
  }
  if (typeof base.marginTop === "number") {
    out.marginTop = `${base.marginTop}px`;
  }
  if (typeof base.marginBottom === "number") {
    out.marginBottom = `${base.marginBottom}px`;
  }
  if (typeof base.gap === "number") {
    out.gap = `${base.gap}px`;
  }

  return out;
}

export function getBoxLayoutStyle(opts: {
  frame?: ElementFrame;
  layer?: ElementLayerMeta;
  isFreeformChild?: boolean;
  zIndex?: number;
  isEditing?: boolean;
}): Record<string, string | number> {
  const { frame, layer, isFreeformChild, zIndex, isEditing } = opts;
  const out: Record<string, string | number> = {};
  const hasFreeformFrame = typeof frame?.x === "number" && typeof frame?.y === "number";
  const effectiveFreeform = Boolean(isFreeformChild || hasFreeformFrame);

  if (layer?.hidden) {
    out.display = "none";
    return out;
  }

  if (isEditing && layer?.locked) {
    out.pointerEvents = "none";
  }

  if (effectiveFreeform) {
    out.position = "absolute";
    out.left = `${frame?.x ?? 24}px`;
    out.top = `${frame?.y ?? 24}px`;
    out.width = `${frame?.w ?? 260}px`;
    if (typeof frame?.h === "number") {
      out.height = `${frame.h}px`;
    }
    out.maxWidth = "none";
    out.margin = 0;
    const resolvedZIndex = typeof zIndex === "number" ? zIndex : frame?.zIndex;
    if (typeof resolvedZIndex === "number") {
      out.zIndex = resolvedZIndex;
    }
  } else {
    if (typeof frame?.w === "number") {
      out.width = `${frame.w}px`;
      out.maxWidth = "100%";
    }
    if (typeof frame?.h === "number") {
      out.height = `${frame.h}px`;
    }
  }

  if (typeof frame?.rotate === "number" && frame.rotate !== 0) {
    out.transform = `rotate(${frame.rotate}deg)`;
    out.transformOrigin = "center center";
  }

  return out;
}

export function compileFrameCss(opts: {
  elementId: string;
  frame?: ElementFrame;
  layer?: ElementLayerMeta;
  isFreeformChild?: boolean;
  keepFreeformOnMobile?: boolean;
  zIndex?: number;
}): string {
  const safeId = opts.elementId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) return "";
  const decls: string[] = [];

  if (opts.layer?.hidden) {
    decls.push("display: none !important;");
  }

  if (opts.isFreeformChild) {
    decls.push(
      "position: absolute;",
      `left: ${opts.frame?.x ?? 24}px;`,
      `top: ${opts.frame?.y ?? 24}px;`,
      `width: ${opts.frame?.w ?? 260}px;`,
      "max-width: none;",
      "margin: 0;"
    );
    if (typeof opts.frame?.h === "number") {
      decls.push(`height: ${opts.frame.h}px;`);
    }
    if (typeof opts.zIndex === "number") {
      decls.push(`z-index: ${opts.zIndex};`);
    }
  } else {
    if (typeof opts.frame?.w === "number") {
      decls.push(`width: ${opts.frame.w}px;`, "max-width: 100%;");
    }
    if (typeof opts.frame?.h === "number") {
      decls.push(`height: ${opts.frame.h}px;`);
    }
  }

  if (typeof opts.frame?.rotate === "number" && opts.frame.rotate !== 0) {
    decls.push(
      `transform: rotate(${opts.frame.rotate}deg);`,
      "transform-origin: center center;"
    );
  }

  const rules: string[] = [];
  if (decls.length > 0) {
    rules.push(`#${safeId} { ${decls.join(" ")} }`);
  }

  if (opts.isFreeformChild && !opts.keepFreeformOnMobile && !opts.layer?.hidden) {
    rules.push(
      `@media (max-width: 767px) { #${safeId} { position: relative !important; left: auto !important; top: auto !important; width: 100% !important; max-width: 100% !important; height: auto !important; margin-bottom: 12px !important; } }`
    );
  }

  return rules.join("\n");
}

export function compileResponsiveStyleCss(
  elementId: string,
  visual?: ElementVisualStyle | ResponsiveStyle
): string {
  if (!visual) return "";
  const safeId = elementId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) return "";

  const responsive: ResponsiveStyle =
    "base" in visual ? visual : { base: visual as ElementVisualStyle };

  const chunks: string[] = [];
  const baseDecls = styleToCssDecls(responsive.base);
  if (baseDecls.length > 0) {
    chunks.push(`#${safeId} { ${baseDecls.join(" ")} }`);
  }
  const tabletDecls = styleToCssDecls(responsive.tablet);
  if (tabletDecls.length > 0) {
    chunks.push(
      `@media (max-width: 1024px) { #${safeId} { ${tabletDecls.join(" ")} } }`
    );
  }
  const mobileDecls = styleToCssDecls(responsive.mobile);
  if (mobileDecls.length > 0) {
    chunks.push(
      `@media (max-width: 768px) { #${safeId} { ${mobileDecls.join(" ")} } }`
    );
  }
  return chunks.join("\n");
}

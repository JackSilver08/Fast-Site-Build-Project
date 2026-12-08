import type { FreeformFrame } from "./model.ts";

export type Breakpoint = "desktop" | "tablet" | "mobile";
export type ResponsiveFrameOverrides = Partial<Pick<FreeformFrame, "x" | "y" | "width" | "height" | "rotation">>;
export type ResponsiveOverrides = Partial<Record<Breakpoint, ResponsiveFrameOverrides>>;

export function resolveResponsiveFrame(frame: FreeformFrame, breakpoint: Breakpoint, overrides?: ResponsiveOverrides): FreeformFrame {
  return { ...frame, ...(overrides?.[breakpoint] ?? {}) };
}

export function mergeResponsiveOverride(
  overrides: ResponsiveOverrides | undefined,
  breakpoint: Breakpoint,
  patch: ResponsiveFrameOverrides,
): ResponsiveOverrides {
  return {
    ...(overrides ?? {}),
    [breakpoint]: { ...(overrides?.[breakpoint] ?? {}), ...patch },
  };
}

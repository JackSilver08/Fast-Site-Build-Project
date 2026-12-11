"use client";

import type { LegacyPageData } from "@builder/canvas-engine";
import type { ThemeTokens } from "@builder/registry";
import { StudioPageRenderer } from "@/components/editor/StudioPageRenderer";
import { legacyPageToCanvasDocument } from "@/lib/studio-document-adapter";

export function ProjectPreview({ data, title, theme }: { data: Record<string, unknown>; title: string; theme: Record<string, unknown> }) {
  const document = legacyPageToCanvasDocument(data as unknown as LegacyPageData, { id: "preview", title });
  return <StudioPageRenderer document={document} breakpoint="desktop" mode="preview" theme={theme as Partial<ThemeTokens>} />;
}

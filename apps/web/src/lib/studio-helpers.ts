export type TemplateKey = "landing" | "portfolio" | "business" | "blank";
export type ProjectSortKey = "updated_desc" | "name_asc";
export type EditorSaveStatus = "saved" | "unsaved" | "saving" | "error";

export interface ProjectContentPreview {
  pageTitle: string | null;
  headline: string | null;
  subheadline: string | null;
  ctaText: string | null;
  sectionCount: number;
  blockTypes: string[];
}

export interface ProjectSummaryLike {
  id: string;
  name: string;
  slug: string;
  status: string;
  updatedAt: string;
  contentPreview?: ProjectContentPreview;
}

export interface ProjectPreviewMeta {
  variant: "hero" | "editorial" | "grid" | "minimal";
  accentFrom: string;
  accentTo: string;
  chipColor: string;
  surfaceTint: string;
}

const PREVIEW_PALETTES: ProjectPreviewMeta[] = [
  {
    variant: "hero",
    accentFrom: "#3b82f6",
    accentTo: "#22d3ee",
    chipColor: "#60a5fa",
    surfaceTint: "rgba(59, 130, 246, 0.14)",
  },
  {
    variant: "editorial",
    accentFrom: "#6366f1",
    accentTo: "#38bdf8",
    chipColor: "#818cf8",
    surfaceTint: "rgba(99, 102, 241, 0.14)",
  },
  {
    variant: "grid",
    accentFrom: "#14b8a6",
    accentTo: "#3b82f6",
    chipColor: "#2dd4bf",
    surfaceTint: "rgba(20, 184, 166, 0.14)",
  },
  {
    variant: "minimal",
    accentFrom: "#4f75ff",
    accentTo: "#8b5cf6",
    chipColor: "#93c5fd",
    surfaceTint: "rgba(79, 117, 255, 0.14)",
  },
];

export function filterAndSortProjects<T extends ProjectSummaryLike>(
  projects: readonly T[],
  query: string,
  sort: ProjectSortKey
): T[] {
  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? projects.filter(
        (p) =>
          p.name.toLowerCase().includes(normalized) ||
          p.slug.toLowerCase().includes(normalized)
      )
    : [...projects];

  return filtered.sort((a, b) => {
    if (sort === "name_asc") {
      return a.name.localeCompare(b.name, "vi", { sensitivity: "base" });
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function getProjectPreviewMeta(seed: string): ProjectPreviewMeta {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PREVIEW_PALETTES[hash % PREVIEW_PALETTES.length] ?? PREVIEW_PALETTES[0]!;
}

export function canLeaveEditorWithoutWarning(
  isDirty: boolean,
  isSaving: boolean,
  saveStatus: EditorSaveStatus
): boolean {
  return !isDirty && !isSaving && saveStatus !== "error";
}

export function extractProjectContentPreview(
  dataJson: unknown
): ProjectContentPreview {
  if (!dataJson || typeof dataJson !== "object") {
    return {
      pageTitle: null,
      headline: null,
      subheadline: null,
      ctaText: null,
      sectionCount: 0,
      blockTypes: [],
    };
  }

  const record = dataJson as {
    root?: { props?: { title?: unknown } };
    content?: Array<{ type?: unknown; props?: Record<string, unknown> }>;
  };

  const pageTitle =
    typeof record.root?.props?.title === "string" &&
    record.root.props.title.trim()
      ? record.root.props.title.trim()
      : null;

  const blocks = Array.isArray(record.content) ? record.content : [];
  const blockTypes: string[] = [];
  let headline: string | null = null;
  let subheadline: string | null = null;
  let ctaText: string | null = null;

  for (const block of blocks) {
    if (!block || typeof block !== "object") continue;
    if (typeof block.type === "string") {
      blockTypes.push(block.type);
    }
    const props = block.props;
    if (!props || typeof props !== "object") continue;

    if (!headline) {
      if (typeof props.headline === "string" && props.headline.trim()) {
        headline = props.headline.trim();
      } else if (typeof props.text === "string" && props.text.trim()) {
        headline = props.text.trim();
      } else if (
        typeof props.sectionTitle === "string" &&
        props.sectionTitle.trim()
      ) {
        headline = props.sectionTitle.trim();
      } else if (typeof props.title === "string" && props.title.trim()) {
        headline = props.title.trim();
      }
    }

    if (!subheadline) {
      if (typeof props.subheadline === "string" && props.subheadline.trim()) {
        subheadline = props.subheadline.trim();
      } else if (typeof props.content === "string" && props.content.trim()) {
        subheadline = props.content.trim();
      }
    }

    if (!ctaText) {
      if (typeof props.ctaText === "string" && props.ctaText.trim()) {
        ctaText = props.ctaText.trim();
      } else if (
        typeof props.submitLabel === "string" &&
        props.submitLabel.trim()
      ) {
        ctaText = props.submitLabel.trim();
      }
    }
  }

  return {
    pageTitle,
    headline,
    subheadline,
    ctaText,
    sectionCount: blocks.length,
    blockTypes: blockTypes.slice(0, 4),
  };
}

export function formatProjectDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Vừa cập nhật";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

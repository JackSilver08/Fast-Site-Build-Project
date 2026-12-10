"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CalendarClock,
  Check,
  FilePlus2,
  FolderKanban,
  Home,
  LayoutGrid,
  LayoutTemplate,
  List,
  Loader2,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  UserCircle2,
  X,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";
import {
  filterAndSortProjects,
  formatProjectDate,
  getProjectPreviewMeta,
  type JetBTheme,
  type ProjectContentPreview,
  type ProjectSortKey,
  type TemplateKey,
} from "@/lib/studio-helpers";
import { JetBBrandMark } from "./JetBBrandMark";
import {
  HeroAuroraSky,
  HeroWinterConstructionArt,
  SidebarMountainBackdrop,
} from "./JetBWinterArt";

export interface ProjectSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  updatedAt: string;
  contentPreview?: ProjectContentPreview;
}

/** Crisp 5-petal cherry blossom glyph readable at 14px–16px (replaces busy Lucide Flower2 at small sizes). */
function SakuraFlowerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2.2c1.25 0 2.6 1.55 2.6 3.55 0 1.48-.88 2.95-2.05 3.85-.34.26-.76.26-1.1 0C10.28 8.7 9.4 7.23 9.4 5.75 9.4 3.75 10.75 2.2 12 2.2Zm8.95 6.45c.38 1.18-.65 2.95-2.55 3.57-1.42.46-3.08.1-4.3-.72-.35-.24-.48-.64-.35-1.05.48-1.4 1.58-2.67 3-3.13 1.9-.62 3.82.15 4.2 1.33Zm-3.42 10.5c-1.02.74-3.02.31-4.2-1.31-.88-1.2-1.04-2.9-.62-4.32.12-.4.46-.65.88-.65 1.48 0 3.04.64 3.92 1.85 1.18 1.62 1.03 3.69.02 4.43Zm-11.06 0c-1.01-.74-1.16-2.81.02-4.43.88-1.21 2.44-1.85 3.92-1.85.42 0 .76.25.88.65.42 1.42.26 3.12-.62 4.32-1.18 1.62-3.18 2.05-4.2 1.31Zm-3.42-10.5c.38-1.18 2.3-1.95 4.2-1.33 1.42.46 2.52 1.73 3 3.13.13.41 0 .81-.35 1.05-1.22.82-2.88 1.18-4.3.72-1.9-.62-2.93-2.39-2.55-3.57Z" />
      <circle cx="12" cy="12" r="2.05" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

interface CanvaHomeDashboardProps {
  user: AuthUser;
  initialProjects: ProjectSummary[];
  initialTheme?: JetBTheme;
}

type DashboardTab = "home" | "projects" | "templates";

const STARTER_TEMPLATES: Array<{
  key: TemplateKey;
  shortTitle: string;
  title: string;
  subtitle: string;
  icon: typeof Rocket;
}> = [
  {
    key: "landing",
    shortTitle: "Landing Page",
    title: "Landing Page Sản Phẩm",
    subtitle: "Hero nổi bật, khối điểm mạnh và biểu mẫu đăng ký.",
    icon: Rocket,
  },
  {
    key: "portfolio",
    shortTitle: "Portfolio",
    title: "Portfolio Cá Nhân",
    subtitle: "Giới thiệu bản thân, trưng bày dự án và thông tin liên hệ.",
    icon: UserCircle2,
  },
  {
    key: "business",
    shortTitle: "Doanh nghiệp",
    title: "Website Doanh Nghiệp",
    subtitle: "Hồ sơ năng lực, dịch vụ cốt lõi và yêu cầu báo giá.",
    icon: Briefcase,
  },
  {
    key: "blank",
    shortTitle: "Trang trống",
    title: "Trang Trống Tự Do",
    subtitle: "Bắt đầu từ canvas trắng, kéo thả bố cục theo ý bạn.",
    icon: FilePlus2,
  },
];

const TEMPLATE_VISUALS: Record<
  Exclude<TemplateKey, "blank">,
  {
    imageSrc: string;
    sakuraImageSrc: string;
    fallbackClass: string;
    sakuraFallbackClass: string;
    previewTitle: string;
    previewCaption: string;
    ctaLabel: string;
  }
> = {
  landing: {
    imageSrc: "/images/jetb/template-landing.webp",
    sakuraImageSrc: "/images/jetb/template-landing-sakura.webp",
    fallbackClass: "from-[#121e44] via-[#1c2f68] to-[#0c1633]",
    sakuraFallbackClass: "from-[#fff7fa] via-[#fcebf3] to-[#f8dfec]",
    previewTitle: "Ra mắt sản phẩm mới",
    previewCaption: "Hero nổi bật & biểu mẫu đăng ký",
    ctaLabel: "Bắt đầu ngay",
  },
  portfolio: {
    imageSrc: "/images/jetb/template-portfolio.webp",
    sakuraImageSrc: "/images/jetb/template-portfolio-sakura.webp",
    fallbackClass: "from-[#14253a] via-[#1b3450] to-[#0e1b2c]",
    sakuraFallbackClass: "from-[#fcf6fa] via-[#f5ebf3] to-[#eee4f1]",
    previewTitle: "Portfolio sáng tạo",
    previewCaption: "Giới thiệu & dự án nổi bật",
    ctaLabel: "Xem dự án",
  },
  business: {
    imageSrc: "/images/jetb/template-business.webp",
    sakuraImageSrc: "/images/jetb/template-business-sakura.webp",
    fallbackClass: "from-[#0e223d] via-[#183960] to-[#0a1a30]",
    sakuraFallbackClass: "from-[#fcf6fa] via-[#f4ebf5] to-[#ece5f3]",
    previewTitle: "Giải pháp doanh nghiệp",
    previewCaption: "Dịch vụ cốt lõi & nhận báo giá",
    ctaLabel: "Nhận tư vấn",
  },
};

function TemplateThumbnail({
  templateKey,
  theme,
}: {
  templateKey: TemplateKey;
  theme: JetBTheme;
}) {
  const isSakura = theme === "sakura";

  if (templateKey === "blank") {
    return (
      <div
        aria-hidden="true"
        className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border border-dashed border-[var(--jetb-border-strong)] bg-[var(--jetb-thumb-blank-bg)] p-3 transition-colors duration-300"
      >
        <div className="flex flex-col items-center gap-1.5 text-[var(--jetb-text-muted)]">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--jetb-border)] bg-[var(--jetb-surface-hover)]">
            <Plus className="h-4 w-4 text-[var(--jetb-accent-ink)]" />
          </span>
          <span className="text-[11px] font-medium text-[var(--jetb-text-secondary)]">
            Canvas trống tự do
          </span>
        </div>
      </div>
    );
  }

  const visual = TEMPLATE_VISUALS[templateKey];

  return (
    <div
      aria-hidden="true"
      className={`relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[var(--jetb-border)] bg-gradient-to-br ${
        isSakura ? visual.sakuraFallbackClass : visual.fallbackClass
      }`}
    >
      <Image
        src={isSakura ? visual.sakuraImageSrc : visual.imageSrc}
        alt=""
        fill
        sizes="(min-width: 1280px) 340px, (min-width: 640px) 46vw, 92vw"
        className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
      />
      {/* Left readability scrim so real HTML preview typography stays razor-sharp in both themes */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isSakura
            ? "linear-gradient(92deg, rgba(255,249,252,0.92) 0%, rgba(255,249,252,0.72) 44%, rgba(255,249,252,0.08) 80%, rgba(255,249,252,0) 100%)"
            : "linear-gradient(92deg, rgba(8,19,37,0.88) 0%, rgba(8,19,37,0.68) 46%, rgba(8,19,37,0.12) 82%, rgba(8,19,37,0.06) 100%)",
        }}
      />

      {/* Crisp mini-browser header + authentic Vietnamese layout preview */}
      <div className="relative z-10 flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isSakura ? "bg-[#a97f96]/75" : "bg-white/55"
              }`}
            />
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isSakura ? "bg-[#a97f96]/50" : "bg-white/35"
              }`}
            />
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isSakura ? "bg-[#a97f96]/35" : "bg-white/25"
              }`}
            />
          </div>
          {!isSakura && (
            <div className="flex gap-1.5">
              <span className="h-1 w-4 rounded-full bg-white/35" />
              <span className="h-1 w-4 rounded-full bg-white/35" />
              <span className="h-1 w-4 rounded-full bg-white/25" />
            </div>
          )}
        </div>

        <div className="max-w-[76%] space-y-1">
          <div
            className={`truncate text-[12px] font-bold leading-snug ${
              isSakura ? "text-[#2e1730]" : "text-white drop-shadow-xs"
            }`}
          >
            {visual.previewTitle}
          </div>
          <div
            className={`line-clamp-1 text-[9.5px] leading-tight ${
              isSakura ? "text-[#684e66]" : "text-sky-100/80"
            }`}
          >
            {visual.previewCaption}
          </div>
          <div className="pt-1">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[9px] font-semibold ${
                isSakura
                  ? "bg-[#f0dce5] text-[#6d4559]"
                  : "bg-[#366df5] text-white shadow-xs"
              }`}
            >
              {visual.ctaLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const BLOCK_TYPE_LABELS: Record<string, string> = {
  HeroSection: "Hero",
  FeaturesSection: "Tính năng",
  ContactForm: "Liên hệ",
  Heading: "Tiêu đề",
  TextBlock: "Văn bản",
};

function ProjectThumbnail({
  project,
  theme,
}: {
  project: ProjectSummary;
  theme: JetBTheme;
}) {
  const isSakura = theme === "sakura";
  const meta = getProjectPreviewMeta(`${project.id}:${project.name}`, theme);
  const preview = project.contentPreview;
  const hasRealContent = Boolean(preview && preview.sectionCount > 0);

  /* Sakura light mode uses a single clean flat surface (no nested bordered card or harsh horizontal divider) */
  if (isSakura) {
    return (
      <div
        aria-hidden="true"
        className="relative flex aspect-[16/9] w-full flex-col justify-between overflow-hidden px-3.5 pt-3 pb-2 transition-colors duration-300"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#b0869c]/75" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#b0869c]/50" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#b0869c]/35" />
          </div>
          <span className="max-w-[70%] truncate rounded-full bg-[#f5e8ef] px-2.5 py-0.5 text-[10px] font-medium text-[#75596c]">
            /{project.slug}
          </span>
        </div>

        {hasRealContent && preview ? (
          <>
            <div className="my-auto space-y-1 py-1.5">
              <div className="line-clamp-1 text-[13px] font-bold leading-snug text-[#2e1730]">
                {preview.headline ?? project.name}
              </div>
              {preview.subheadline && (
                <p className="line-clamp-2 text-[10.5px] leading-relaxed text-[#6b5268]">
                  {preview.subheadline}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {preview.ctaText ? (
                <span
                  className="max-w-[54%] truncate rounded-full px-2.5 py-0.5 text-[9.5px] font-semibold"
                  style={{
                    backgroundImage: `linear-gradient(90deg, ${meta.accentFrom}, ${meta.accentTo})`,
                    color: meta.chipColor,
                  }}
                >
                  {preview.ctaText}
                </span>
              ) : (
                <span className="h-2 w-12 rounded-full bg-[var(--jetb-border)]" />
              )}

              <div className="flex items-center gap-1">
                {preview.blockTypes.slice(0, 2).map((bt, idx) => (
                  <span
                    key={`${bt}-${idx}`}
                    className="rounded-md bg-[#f5e9f0] px-1.5 py-0.5 text-[9px] font-medium text-[#72576b]"
                  >
                    {BLOCK_TYPE_LABELS[bt] ?? bt}
                  </span>
                ))}
                {preview.sectionCount > 2 && (
                  <span className="text-[9px] font-semibold text-[#7b5f73]">
                    +{preview.sectionCount - 2}
                  </span>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="my-2 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--jetb-border-strong)] bg-[var(--jetb-thumb-blank-bg)] px-3 text-center">
            <span className="text-[11px] font-semibold text-[var(--jetb-text)]">
              {preview ? "Trang trống" : project.name}
            </span>
            <span className="mt-0.5 text-[9.5px] text-[var(--jetb-text-muted)]">
              {preview
                ? "Chưa có khối nội dung — mở Editor để thiết kế"
                : "Mở Editor để xem & chỉnh sửa"}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--jetb-border)] bg-[var(--jetb-thumb-bg)] transition-colors duration-300"
      style={{
        backgroundImage: `radial-gradient(ellipse 85% 75% at 88% 12%, ${meta.surfaceTint}, transparent 72%)`,
      }}
    >
      <div className="flex h-full flex-col justify-between p-3">
        {/* Mini Browser Bar showing real slug + real block count */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400/70" />
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400/50" />
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400/35" />
          </div>
          <span className="max-w-[68%] truncate rounded-full border border-[var(--jetb-border)] bg-[var(--jetb-thumb-slug-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--jetb-text-muted)]">
            /{project.slug}
          </span>
        </div>

        {/* Truthful miniature preview rendered from real saved Puck document content */}
        {hasRealContent && preview ? (
          <div className="mt-2 flex flex-1 flex-col justify-between overflow-hidden rounded-lg border border-[var(--jetb-border)] bg-[var(--jetb-thumb-card-bg)] p-2.5 shadow-sm transition-transform duration-200 group-hover:scale-[1.015] motion-reduce:transform-none">
            <div className="space-y-1">
              <div className="line-clamp-1 text-[11.5px] font-bold leading-snug text-[var(--jetb-text-heading)]">
                {preview.headline ?? project.name}
              </div>
              {preview.subheadline && (
                <p className="line-clamp-2 text-[9.5px] leading-relaxed text-[var(--jetb-text-secondary)]">
                  {preview.subheadline}
                </p>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 pt-1">
              {preview.ctaText ? (
                <span
                  className="max-w-[54%] truncate rounded-full px-2 py-0.5 text-[9px] font-semibold text-white"
                  style={{
                    backgroundImage: `linear-gradient(90deg, ${meta.accentFrom}, ${meta.accentTo})`,
                  }}
                >
                  {preview.ctaText}
                </span>
              ) : (
                <span className="h-2 w-12 rounded-full bg-[var(--jetb-border)]" />
              )}

              <div className="flex items-center gap-1">
                {preview.blockTypes.slice(0, 2).map((bt, idx) => (
                  <span
                    key={`${bt}-${idx}`}
                    className="rounded border border-[var(--jetb-border)] bg-[var(--jetb-thumb-chip-bg)] px-1.5 py-0.5 text-[8.5px] font-medium text-[var(--jetb-text-muted)]"
                  >
                    {BLOCK_TYPE_LABELS[bt] ?? bt}
                  </span>
                ))}
                {preview.sectionCount > 2 && (
                  <span className="text-[8.5px] font-medium text-[var(--jetb-text-muted)]">
                    +{preview.sectionCount - 2}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--jetb-border-strong)] bg-[var(--jetb-thumb-blank-bg)] px-3 text-center">
            <span className="text-[11px] font-semibold text-[var(--jetb-text)]">
              {preview ? "Trang trống" : project.name}
            </span>
            <span className="mt-0.5 text-[9.5px] text-[var(--jetb-text-muted)]">
              {preview
                ? "Chưa có khối nội dung — mở Editor để thiết kế"
                : "Mở Editor để xem & chỉnh sửa"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function CanvaHomeDashboard({
  user,
  initialProjects,
  initialTheme = "winter",
}: CanvaHomeDashboardProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<JetBTheme>(initialTheme);
  const [leavingTheme, setLeavingTheme] = useState<JetBTheme | null>(null);
  const [transitionPulse, setTransitionPulse] = useState<{
    id: number;
    to: JetBTheme;
  } | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const transitionSeqRef = useRef(0);
  const isSakura = theme === "sakura";

  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<ProjectSortKey>("updated_desc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeTab, setActiveTab] = useState<DashboardTab>("home");

  const [quickTitle, setQuickTitle] = useState("");
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateKey>("landing");
  const [creatingKey, setCreatingKey] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalName, setModalName] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingRenameId, setSavingRenameId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(
    null
  );
  const [projectFeedback, setProjectFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [showMobileAccount, setShowMobileAccount] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const desktopSearchRef = useRef<HTMLInputElement | null>(null);
  const modalNameInputRef = useRef<HTMLInputElement | null>(null);
  const modalTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const preloadSources =
      theme === "winter"
        ? [
            "/images/jetb/login-sakura-sky.webp",
            "/images/jetb/hero-construction-3d-sakura.webp",
            "/images/jetb/sidebar-sakura-mountains.webp",
          ]
        : [
            "/images/jetb/hero-aurora-sky.webp",
            "/images/jetb/hero-construction-3d.webp",
          ];
    for (const src of preloadSources) {
      const img = new window.Image();
      img.decoding = "async";
      img.src = src;
    }
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  function selectTheme(next: JetBTheme) {
    if (next === theme) return;
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reducedMotion) {
      setLeavingTheme(null);
      setTransitionPulse(null);
    } else {
      const prev = theme;
      transitionSeqRef.current += 1;
      setLeavingTheme(prev);
      setTransitionPulse({ id: transitionSeqRef.current, to: next });
      transitionTimerRef.current = window.setTimeout(() => {
        setLeavingTheme(null);
        setTransitionPulse(null);
        transitionTimerRef.current = null;
      }, 860);
    }

    setTheme(next);
    document.cookie = `jetb_auth_theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }

  const isCreating = creatingKey !== null;
  const showProjectSearch = activeTab === "home" || activeTab === "projects";

  const activeTemplateMeta =
    STARTER_TEMPLATES.find((t) => t.key === selectedTemplate) ??
    STARTER_TEMPLATES[0]!;

  const filteredProjects = useMemo(
    () => filterAndSortProjects(projects, searchQuery, sortBy),
    [projects, searchQuery, sortBy]
  );

  // Ctrl/Cmd + K focuses the project search bar when on Home or Projects
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (!showProjectSearch) return;
        e.preventDefault();
        desktopSearchRef.current?.focus();
        desktopSearchRef.current?.select();
      } else if (e.key === "Escape") {
        if (showMobileAccount) {
          setShowMobileAccount(false);
        }
        if (showCreateModal && !isCreating) {
          closeCreateModal();
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [showProjectSearch, showCreateModal, isCreating, showMobileAccount]);

  useEffect(() => {
    if (showCreateModal) {
      requestAnimationFrame(() => {
        modalNameInputRef.current?.focus();
      });
    }
  }, [showCreateModal]);

  function openCreateModal(presetTemplate?: TemplateKey) {
    modalTriggerRef.current = document.activeElement as HTMLElement | null;
    if (presetTemplate) {
      setSelectedTemplate(presetTemplate);
    }
    setModalName(quickTitle.trim());
    setModalError(null);
    setShowCreateModal(true);
  }

  function closeCreateModal() {
    if (isCreating) return;
    setShowCreateModal(false);
    setModalError(null);
    requestAnimationFrame(() => {
      modalTriggerRef.current?.focus();
    });
  }

  async function createProject(
    name: string,
    template: TemplateKey,
    sourceKey: string,
    promptHint?: string,
    inModal = false
  ) {
    if (inModal) {
      setModalError(null);
    } else {
      setCreateError(null);
    }
    setCreatingKey(sourceKey);
    try {
      const res = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Website mới của tôi",
          template,
          promptHint,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        project?: ProjectSummary;
        error?: string;
      };
      if (!res.ok || !data.project) {
        const message = data.error ?? "Không thể tạo website mới. Vui lòng thử lại.";
        if (inModal) setModalError(message);
        else setCreateError(message);
        return;
      }
      router.push(`/editor/${data.project.id}`);
    } catch {
      const message = "Lỗi kết nối máy chủ khi tạo dự án. Vui lòng thử lại.";
      if (inModal) setModalError(message);
      else setCreateError(message);
    } finally {
      setCreatingKey(null);
    }
  }

  async function handleQuickCreate(e: FormEvent) {
    e.preventDefault();
    const idea = quickTitle.trim();
    await createProject(
      idea || activeTemplateMeta.title,
      selectedTemplate,
      "hero",
      idea || activeTemplateMeta.subtitle,
      false
    );
  }

  async function handleModalCreate(e: FormEvent) {
    e.preventDefault();
    const name = modalName.trim();
    if (!name) {
      setModalError("Vui lòng nhập tên website trước khi tạo.");
      modalNameInputRef.current?.focus();
      return;
    }
    await createProject(name, selectedTemplate, "modal", undefined, true);
  }

  async function handleDeleteProject(projectId: string, projectName: string) {
    setProjectFeedback(null);
    setDeletingProjectId(projectId);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setProjectFeedback({
          type: "error",
          message:
            data.error ??
            `Không thể xóa dự án "${projectName}". Vui lòng thử lại.`,
        });
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConfirmDeleteId(null);
      setProjectFeedback({
        type: "success",
        message: `Đã xóa dự án "${projectName}".`,
      });
    } catch {
      setProjectFeedback({
        type: "error",
        message: `Lỗi kết nối khi xóa dự án "${projectName}". Dự án chưa bị xóa.`,
      });
    } finally {
      setDeletingProjectId(null);
    }
  }

  async function commitCardRename(projectId: string, originalName: string) {
    const trimmed = editingName.trim();
    setEditingProjectId(null);
    if (!trimmed) {
      setProjectFeedback({
        type: "error",
        message: "Tên dự án không được để trống.",
      });
      return;
    }
    if (trimmed === originalName) {
      return;
    }

    setProjectFeedback(null);
    setSavingRenameId(projectId);
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, name: trimmed } : p))
    );

    try {
      const res = await fetch(`/api/v1/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        project?: { name: string; updatedAt?: string };
        error?: string;
      };
      if (!res.ok) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId ? { ...p, name: originalName } : p
          )
        );
        setProjectFeedback({
          type: "error",
          message:
            data.error ??
            `Không thể đổi tên dự án "${originalName}". Tên cũ đã được khôi phục.`,
        });
        return;
      }

      if (data.project?.updatedAt) {
        const updatedAt = data.project.updatedAt;
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId ? { ...p, name: trimmed, updatedAt } : p
          )
        );
      }
      setProjectFeedback({
        type: "success",
        message: `Đã đổi tên dự án thành "${trimmed}".`,
      });
    } catch {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, name: originalName } : p
        )
      );
      setProjectFeedback({
        type: "error",
        message: "Lỗi kết nối máy chủ khi đổi tên dự án. Vui lòng thử lại.",
      });
    } finally {
      setSavingRenameId(null);
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  const avatarLetter = (user.name || user.username || "U")
    .slice(0, 1)
    .toUpperCase();

  const navItems: Array<{
    key: DashboardTab;
    label: string;
    mobileLabel: string;
    icon: typeof Home;
    count?: number;
  }> = [
    { key: "home", label: "Trang chủ", mobileLabel: "Trang chủ", icon: Home },
    {
      key: "projects",
      label: "Dự án",
      mobileLabel: "Dự án",
      icon: FolderKanban,
      count: projects.length,
    },
    {
      key: "templates",
      label: "Mẫu khởi đầu",
      mobileLabel: "Mẫu",
      icon: LayoutTemplate,
    },
  ];

  const displayedProjects =
    activeTab === "home" && !searchQuery.trim()
      ? filteredProjects.slice(0, 4)
      : filteredProjects;

  return (
    <div
      data-theme={theme}
      className={`jetb-studio-shell flex min-h-screen w-full overflow-x-clip${
        transitionPulse ? " jetb-theme-switching" : ""
      }`}
    >
      {/* Desktop Left Sidebar with Dual-Theme Scenic Backdrop */}
      <aside
        aria-label="Thanh điều hướng JetB Studio"
        className="jetb-sidebar-aurora sticky top-0 hidden h-dvh self-start w-[264px] shrink-0 flex-col overflow-hidden border-r border-[var(--jetb-sidebar-border)] p-4 lg:flex xl:w-[268px]"
      >
        <SidebarMountainBackdrop theme={theme} leavingTheme={leavingTheme} />

        <div className="relative z-10 mb-6 px-1.5 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
          >
            <JetBBrandMark theme={theme} />
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="relative z-10 flex-1 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveTab(item.key)}
                style={
                  active
                    ? {
                        background: "var(--jetb-nav-active-bg)",
                        boxShadow: "var(--jetb-nav-active-shadow)",
                      }
                    : undefined
                }
                className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                  active
                    ? "border border-[var(--jetb-nav-active-border)] text-[var(--jetb-nav-active-text)]"
                    : "border border-transparent text-[var(--jetb-text-secondary)] hover:border-[var(--jetb-border)] hover:bg-[var(--jetb-ghost-hover-bg)] hover:text-[var(--jetb-text-heading)]"
                }`}
              >
                {active && !isSakura && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[var(--jetb-nav-active-bar)]"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? "text-[var(--jetb-nav-active-icon)]"
                      : "text-[var(--jetb-text-muted)]"
                  }`}
                />
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? isSakura
                          ? "bg-[#b82962]/14 text-[#8f2258]"
                          : "bg-[#4f75ff]/35 text-sky-100"
                        : isSakura
                          ? "bg-[#f5d5e4] text-[#8c2b58]"
                          : "bg-[var(--jetb-ghost-hover-bg)] text-[var(--jetb-text-muted)]"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User profile & logout */}
        <div className="relative z-10 mt-4 pt-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--jetb-border)] bg-[var(--jetb-account-bg)] p-2.5 backdrop-blur-md transition-colors duration-300">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
              style={{ backgroundImage: "var(--jetb-avatar-gradient)" }}
            >
              {avatarLetter}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-[var(--jetb-text-heading)]">
                {user.name}
              </div>
              <div className="truncate text-xs text-[var(--jetb-text-muted)]">
                @{user.username ?? "creator"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              aria-label="Đăng xuất khỏi tài khoản"
              title="Đăng xuất"
              className={`rounded-lg p-2 transition hover:bg-[var(--jetb-ghost-hover-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-50 ${
                isSakura
                  ? "text-[#9a295f] hover:text-[#7c1c4b]"
                  : "text-[var(--jetb-text-muted)] hover:text-[var(--jetb-text-heading)]"
              }`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Seamless dual-theme atmospheric sky behind header & Hero on Home tab */}
        {activeTab === "home" && (
          <HeroAuroraSky
            theme={theme}
            leavingTheme={leavingTheme}
            transitionPulse={transitionPulse}
          />
        )}

        {/* Top Header */}
        <header
          className={`sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 px-4 backdrop-blur-md transition-colors duration-300 sm:px-7 lg:px-8 xl:px-10 ${
            activeTab === "home"
              ? "border-b border-[var(--jetb-border-subtle)] bg-[var(--jetb-header-home-bg)]"
              : "border-b border-[var(--jetb-border)] bg-[var(--jetb-header-solid-bg)]"
          }`}
        >
          {/* Mobile Brand Mark */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setActiveTab("home")}
              className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
            >
              <JetBBrandMark theme={theme} />
            </button>
          </div>

          {/* Desktop Project Search (only shown where project filtering applies) */}
          <div className="hidden min-w-0 flex-1 items-center lg:flex">
            {showProjectSearch ? (
              <div className="relative w-full max-w-md">
                <label htmlFor="desktop-project-search" className="sr-only">
                  Tìm kiếm dự án của bạn
                </label>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jetb-text-muted)]" />
                <input
                  id="desktop-project-search"
                  ref={desktopSearchRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm dự án của bạn..."
                  className="w-full rounded-xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-input)] py-2 pl-10 pr-16 text-sm text-[var(--jetb-text)] placeholder:text-[var(--jetb-text-muted)] transition focus:border-[var(--jetb-border-active)] focus:bg-[var(--jetb-surface-input-focus)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--jetb-text-muted)] hover:bg-[var(--jetb-ghost-hover-bg)] hover:text-[var(--jetb-text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-[var(--jetb-border)] bg-[var(--jetb-kbd-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--jetb-text-muted)]"
                  >
                    Ctrl K
                  </kbd>
                )}
              </div>
            ) : (
              <div className="text-sm font-medium text-[var(--jetb-text-secondary)]">
                Thư viện mẫu khởi đầu
              </div>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3">
            {/* Dual-theme switcher synced with /login via jetb_auth_theme cookie */}
            <div
              className="auth-theme-switch shrink-0"
              role="group"
              aria-label="Chủ đề giao diện"
            >
              <span
                aria-hidden="true"
                className={`auth-theme-thumb${isSakura ? " is-sakura" : ""}`}
              />
              <button
                type="button"
                title="Đêm Bắc Cực"
                aria-label="Chủ đề Đêm Bắc Cực"
                aria-pressed={!isSakura}
                onClick={() => selectTheme("winter")}
              >
                <Moon
                  size={15}
                  fill={isSakura ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                title="Hoa anh đào"
                aria-label="Chủ đề Hoa anh đào"
                aria-pressed={isSakura}
                onClick={() => selectTheme("sakura")}
              >
                <SakuraFlowerIcon className="h-4 w-4" />
              </button>
            </div>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--jetb-border)] lg:block"
            />

            {activeTab === "projects" && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className={`jetb-cta-primary hidden items-center gap-2 px-4 py-2 text-sm font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:inline-flex ${
                  isSakura ? "rounded-full" : "rounded-xl"
                }`}
              >
                <Plus className="h-4 w-4" />
                Tạo dự án mới
              </button>
            )}

            {activeTab !== "projects" && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className={
                  isSakura
                    ? "jetb-cta-primary hidden items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:inline-flex"
                    : "hidden items-center gap-1.5 rounded-xl border border-[var(--jetb-border-strong)] bg-[var(--jetb-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--jetb-text-heading)] transition hover:border-[var(--jetb-border-active)] hover:bg-[var(--jetb-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:inline-flex"
                }
              >
                <Plus
                  className={`h-3.5 w-3.5 ${
                    isSakura ? "text-white" : "text-[var(--jetb-accent-ink)]"
                  }`}
                />
                Dự án mới
              </button>
            )}

            {/* Mobile Quick Create + Account Menu */}
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--jetb-text-heading)] transition hover:border-[var(--jetb-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:hidden"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--jetb-accent-ink)]" />
              Tạo mới
            </button>

            <div className="relative lg:hidden">
              <button
                type="button"
                onClick={() => setShowMobileAccount((prev) => !prev)}
                aria-expanded={showMobileAccount}
                aria-haspopup="menu"
                aria-label="Mở menu tài khoản"
                style={{ backgroundImage: "var(--jetb-avatar-gradient)" }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--jetb-border-strong)] text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
              >
                {avatarLetter}
              </button>

              {showMobileAccount && (
                <>
                  <div
                    aria-hidden="true"
                    className="fixed inset-0 z-30"
                    onClick={() => setShowMobileAccount(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 top-11 z-40 w-56 rounded-2xl border border-[var(--jetb-border-strong)] bg-[var(--jetb-popover-bg)] p-3 shadow-[var(--jetb-shadow-card)] backdrop-blur-xl"
                  >
                    <div className="border-b border-[var(--jetb-border)] pb-2.5">
                      <div className="truncate text-sm font-semibold text-[var(--jetb-text-heading)]">
                        {user.name}
                      </div>
                      <div className="truncate text-xs text-[var(--jetb-text-muted)]">
                        @{user.username ?? "creator"}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isLoggingOut}
                      onClick={() => void handleLogout()}
                      className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--jetb-danger-text)] transition hover:bg-[var(--jetb-danger-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                    >
                      <LogOut className="h-4 w-4" />
                      {isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container — wide left-aligned stage anchored cleanly next to sidebar */}
        <main className="relative z-10 w-full max-w-[1440px] flex-1 space-y-4 px-4 pt-2 pb-28 sm:px-7 lg:px-8 lg:pb-5 xl:px-10">
          {/* OPEN-SKY BORDERLESS HOME HERO */}
          {activeTab === "home" && (
            <section
              aria-labelledby="home-hero-heading"
              className={`relative grid items-center gap-4 pb-0.5 lg:grid-cols-[1.18fr_0.82fr] lg:gap-6 xl:grid-cols-[1.22fr_0.78fr] ${
                isSakura ? "pt-6 lg:pt-8" : "pt-0.5"
              }`}
            >
              <div className="min-w-0 space-y-3">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--jetb-text-secondary)]">
                    {isSakura ? (
                      <SakuraFlowerIcon className="h-3.5 w-3.5 text-[var(--jetb-greeting-icon)]" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[var(--jetb-greeting-icon)]" />
                    )}
                    Chào mừng trở lại, {user.name}
                  </p>
                  <h1
                    id="home-hero-heading"
                    className="text-2xl font-bold tracking-tight text-[var(--jetb-text-heading)] sm:text-[32px] sm:leading-[1.15] xl:text-[37px]"
                  >
                    Bạn muốn tạo website gì hôm nay?
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-[var(--jetb-text-secondary)] xl:text-[15px]">
                    Mô tả ngắn ý tưởng và chọn mẫu khởi đầu, JetB Studio sẽ dựng
                    khung trang để bạn chỉnh sửa kéo thả trực quan.
                  </p>
                </div>

                {/* Translucent Glass Pill Idea Form + Primary CTA */}
                <form
                  onSubmit={handleQuickCreate}
                  className="jetb-search-glass flex flex-col gap-2 rounded-2xl p-1.5 sm:flex-row sm:items-center lg:max-w-[700px]"
                >
                  <label htmlFor="hero-idea-input" className="sr-only">
                    Ý tưởng hoặc tên website của bạn
                  </label>
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 px-3">
                    <Sparkles
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[var(--jetb-accent-ink)]"
                    />
                    <input
                      id="hero-idea-input"
                      type="text"
                      maxLength={100}
                      value={quickTitle}
                      onChange={(e) => {
                        setQuickTitle(e.target.value);
                        if (createError) setCreateError(null);
                      }}
                      placeholder="Ví dụ: Website quán cà phê, Portfolio cá nhân..."
                      className="min-h-[42px] w-full bg-transparent text-sm text-[var(--jetb-text-heading)] placeholder:text-[var(--jetb-text-muted)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="jetb-cta-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {creatingKey === "hero" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Đang tạo...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Tạo website
                      </>
                    )}
                  </button>
                </form>

                {/* Compact Starter Template Selector Row */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-xs text-[var(--jetb-text-muted)]">
                    Mẫu khởi đầu đang chọn:
                  </span>
                  <span className="sr-only">{activeTemplateMeta.title}</span>
                  <div
                    role="group"
                    aria-label="Chọn mẫu khởi đầu trước khi tạo"
                    className="flex flex-wrap gap-1.5"
                  >
                    {STARTER_TEMPLATES.map((tpl) => {
                      const selected = selectedTemplate === tpl.key;
                      return (
                        <button
                          key={tpl.key}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setSelectedTemplate(tpl.key)}
                          className={`inline-flex min-h-[30px] items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                            selected
                              ? "border-[var(--jetb-border-active)] bg-[var(--jetb-accent-soft)] text-[var(--jetb-nav-active-text)]"
                              : "border-[var(--jetb-border)] bg-[var(--jetb-surface-subtle)] text-[var(--jetb-text-secondary)] hover:border-[var(--jetb-border-strong)] hover:text-[var(--jetb-text-heading)]"
                          }`}
                        >
                          {selected && (
                            <Check className="h-3 w-3 text-[var(--jetb-accent-ink)]" />
                          )}
                          <span>{tpl.shortTitle}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {createError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-[var(--jetb-danger-border)] bg-[var(--jetb-danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--jetb-danger-text)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{createError}</span>
                  </div>
                )}
              </div>

              <HeroWinterConstructionArt theme={theme} />
            </section>
          )}

          {/* TEMPLATES SECTION */}
          {(activeTab === "home" || activeTab === "templates") && (
            <section
              aria-labelledby="templates-heading"
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="templates-heading"
                    className="text-base font-bold tracking-tight text-[var(--jetb-text-heading)] sm:text-lg"
                  >
                    {activeTab === "templates"
                      ? "Mẫu khởi đầu"
                      : "Mẫu khởi đầu nổi bật"}
                  </h2>
                  {activeTab === "templates" && (
                    <p className="mt-0.5 text-xs text-[var(--jetb-text-muted)] sm:text-sm">
                      Chọn một cấu trúc khởi đầu hoặc bấm Dùng mẫu để mở trình
                      chỉnh sửa.
                    </p>
                  )}
                </div>

                {activeTab === "home" && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("templates")}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--jetb-link)] transition hover:text-[var(--jetb-text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                  >
                    Xem tất cả mẫu
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {activeTab === "templates" && createError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--jetb-danger-border)] bg-[var(--jetb-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--jetb-danger-text)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                {STARTER_TEMPLATES.map((tpl) => {
                  const Icon = tpl.icon;
                  const isSelected = selectedTemplate === tpl.key;
                  const isTemplateCreating = creatingKey === `tpl:${tpl.key}`;

                  return (
                    <div
                      key={tpl.key}
                      className={`group flex min-w-0 flex-col justify-between rounded-2xl border p-3 transition duration-200 ${
                        isSelected
                          ? "border-[var(--jetb-border-active)] bg-[var(--jetb-surface-card-selected)] shadow-[var(--jetb-shadow-card-selected)]"
                          : "border-[var(--jetb-border)] bg-[var(--jetb-surface-card)] hover:-translate-y-0.5 hover:border-[var(--jetb-border-strong)] hover:bg-[var(--jetb-surface-hover)] motion-reduce:transform-none"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(tpl.key)}
                        aria-pressed={isSelected}
                        className="w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                      >
                        <div className="relative">
                          <TemplateThumbnail
                            templateKey={tpl.key}
                            theme={theme}
                          />
                          {isSelected && (
                            <span className="absolute right-1.5 top-1.5 z-20 inline-flex items-center gap-1 rounded-full border border-[var(--jetb-badge-border)] bg-[var(--jetb-badge-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--jetb-badge-text)]">
                              <Check className="h-2.5 w-2.5" />
                              Đang chọn
                            </span>
                          )}
                        </div>
                      </button>

                      <div className="mt-2.5 flex min-w-0 items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTemplate(tpl.key)}
                          className="flex min-w-0 flex-1 items-start gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                        >
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--jetb-border)] bg-[var(--jetb-surface-2)] text-[var(--jetb-accent-ink)]">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold text-[var(--jetb-text-heading)]">
                              {tpl.shortTitle}
                            </span>
                            <span className="block truncate text-[11px] text-[var(--jetb-text-muted)]">
                              {tpl.subtitle}
                            </span>
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isCreating}
                          onClick={() =>
                            void createProject(
                              quickTitle.trim() || tpl.title,
                              tpl.key,
                              `tpl:${tpl.key}`,
                              quickTitle.trim() || tpl.subtitle,
                              false
                            )
                          }
                          aria-label={`Tạo website từ mẫu ${tpl.title}`}
                          title="Tạo từ mẫu này"
                          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg bg-[var(--jetb-btn-secondary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--jetb-btn-secondary-text)] transition hover:bg-[var(--jetb-btn-secondary-hover)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-55"
                        >
                          {isTemplateCreating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <span>Dùng</span>
                              <ArrowRight className="h-3 w-3" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeTab === "templates" && (
                <div className="jetb-glass flex flex-col items-start justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-xs text-[var(--jetb-text-muted)]">
                      Mẫu đang chọn
                    </div>
                    <div className="text-sm font-semibold text-[var(--jetb-text-heading)]">
                      {activeTemplateMeta.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isCreating}
                    onClick={() => openCreateModal(selectedTemplate)}
                    className="jetb-cta-primary inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-60 sm:w-auto"
                  >
                    <Sparkles className="h-4 w-4" />
                    Tạo website với mẫu này
                  </button>
                </div>
              )}
            </section>
          )}

          {/* PROJECTS SECTION */}
          {(activeTab === "home" || activeTab === "projects") && (
            <section aria-labelledby="projects-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="projects-heading"
                    className="text-base font-bold tracking-tight text-[var(--jetb-text-heading)] sm:text-lg"
                  >
                    {activeTab === "projects"
                      ? "Dự án của bạn"
                      : "Dự án gần đây"}
                  </h2>
                  {(activeTab === "projects" || searchQuery.trim()) && (
                    <p className="mt-0.5 text-xs text-[var(--jetb-text-muted)] sm:text-sm">
                      {searchQuery.trim()
                        ? `Hiển thị ${filteredProjects.length} kết quả khớp với "${searchQuery.trim()}"`
                        : `${projects.length} dự án đã lưu trong không gian làm việc của bạn.`}
                    </p>
                  )}
                </div>

                {activeTab === "home" && projects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("projects")}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--jetb-link)] transition hover:text-[var(--jetb-text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                  >
                    Xem tất cả dự án
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Filter, Sort & View Controls */}
              {(activeTab === "projects" || projects.length > 0) && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Mobile/Tablet Search Input (desktop uses header search) */}
                  <div className="relative flex-1 lg:hidden">
                    <label htmlFor="mobile-project-search" className="sr-only">
                      Tìm kiếm dự án của bạn
                    </label>
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jetb-text-muted)]" />
                    <input
                      id="mobile-project-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm kiếm dự án của bạn..."
                      className="min-h-[42px] w-full rounded-xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-input)] py-2 pl-10 pr-9 text-sm text-[var(--jetb-text)] placeholder:text-[var(--jetb-text-muted)] focus:border-[var(--jetb-border-active)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--jetb-text-muted)] hover:text-[var(--jetb-text-heading)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {activeTab === "projects" && (
                    <div className="flex flex-wrap items-center gap-2.5 sm:ml-auto">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="projects-sort-select"
                          className="text-xs text-[var(--jetb-text-muted)]"
                        >
                          Sắp xếp:
                        </label>
                        <select
                          id="projects-sort-select"
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(e.target.value as ProjectSortKey)
                          }
                          className="min-h-[38px] rounded-xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-input)] px-3 py-1.5 text-xs font-medium text-[var(--jetb-text)] focus:border-[var(--jetb-border-active)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                        >
                          <option value="updated_desc">
                            Cập nhật gần nhất
                          </option>
                          <option value="name_asc">Tên dự án (A–Z)</option>
                        </select>
                      </div>

                      <div
                        role="group"
                        aria-label="Chế độ hiển thị danh sách dự án"
                        className="inline-flex rounded-xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-subtle)] p-1"
                      >
                        <button
                          type="button"
                          aria-label="Hiển thị dạng lưới"
                          aria-pressed={viewMode === "grid"}
                          onClick={() => setViewMode("grid")}
                          className={`rounded-lg p-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                            viewMode === "grid"
                              ? "bg-[var(--jetb-accent)] text-white"
                              : "text-[var(--jetb-text-muted)] hover:text-[var(--jetb-text-heading)]"
                          }`}
                        >
                          <LayoutGrid className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Hiển thị dạng danh sách"
                          aria-pressed={viewMode === "list"}
                          onClick={() => setViewMode("list")}
                          className={`rounded-lg p-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                            viewMode === "list"
                              ? "bg-[var(--jetb-accent)] text-white"
                              : "text-[var(--jetb-text-muted)] hover:text-[var(--jetb-text-heading)]"
                          }`}
                        >
                          <List className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action feedback (rename / delete errors & confirmations) */}
              {projectFeedback && (
                <div
                  role={projectFeedback.type === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    projectFeedback.type === "error"
                      ? "border-[var(--jetb-danger-border)] bg-[var(--jetb-danger-bg)] text-[var(--jetb-danger-text)]"
                      : "border-[var(--jetb-success-border)] bg-[var(--jetb-success-bg)] text-[var(--jetb-success-text)]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {projectFeedback.type === "error" ? (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    ) : (
                      <Check className="h-4 w-4 shrink-0" />
                    )}
                    {projectFeedback.message}
                  </span>
                  <button
                    type="button"
                    onClick={() => setProjectFeedback(null)}
                    aria-label="Đóng thông báo"
                    className="rounded-md p-1 opacity-80 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Empty / No-Match States */}
              {displayedProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--jetb-border-strong)] bg-[var(--jetb-surface-subtle)] px-6 py-12 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-2)] text-[var(--jetb-accent-ink)]">
                    {searchQuery.trim() ? (
                      <Search className="h-5 w-5" />
                    ) : (
                      <FolderKanban className="h-5 w-5" />
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--jetb-text-heading)]">
                    {searchQuery.trim()
                      ? `Không tìm thấy dự án nào khớp với "${searchQuery.trim()}"`
                      : "Chưa có dự án website nào"}
                  </h3>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--jetb-text-muted)]">
                    {searchQuery.trim()
                      ? "Hãy thử từ khóa khác hoặc xóa bộ lọc để xem toàn bộ dự án của bạn."
                      : "Tạo dự án mới từ ý tưởng hoặc chọn một mẫu khởi đầu để bắt đầu thiết kế."}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    {searchQuery.trim() ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--jetb-border-strong)] bg-[var(--jetb-surface)] px-4 py-2 text-xs font-semibold text-[var(--jetb-text-heading)] transition hover:bg-[var(--jetb-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                      >
                        <X className="h-4 w-4" />
                        Xóa tìm kiếm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCreateModal()}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--jetb-accent)] px-4 py-2 text-xs font-semibold text-white shadow-[var(--jetb-shadow-accent)] transition hover:bg-[var(--jetb-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                      >
                        <Plus className="h-4 w-4" />
                        Tạo dự án đầu tiên
                      </button>
                    )}
                  </div>
                </div>
              ) : viewMode === "list" && activeTab === "projects" ? (
                /* List View */
                <div className="divide-y divide-[var(--jetb-border)] overflow-hidden rounded-2xl border border-[var(--jetb-border)] bg-[var(--jetb-surface)]">
                  {displayedProjects.map((project) => {
                    const isDeleting = deletingProjectId === project.id;
                    const isConfirmingDelete = confirmDeleteId === project.id;
                    return (
                      <div
                        key={project.id}
                        className="flex flex-col gap-3 p-4 transition hover:bg-[var(--jetb-ghost-hover-bg)] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          {editingProjectId === project.id ? (
                            <input
                              type="text"
                              autoFocus
                              maxLength={100}
                              value={editingName}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) => setEditingName(e.target.value)}
                              onBlur={() =>
                                void commitCardRename(project.id, project.name)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void commitCardRename(
                                    project.id,
                                    project.name
                                  );
                                } else if (e.key === "Escape") {
                                  e.preventDefault();
                                  setEditingProjectId(null);
                                }
                              }}
                              aria-label="Đổi tên dự án"
                              className="w-full max-w-md rounded-lg border border-[var(--jetb-border-active)] bg-[var(--jetb-surface-input-focus)] px-2.5 py-1 text-sm font-semibold text-[var(--jetb-text-heading)] focus:outline-none"
                            />
                          ) : (
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/editor/${project.id}`}
                                className="truncate text-sm font-semibold text-[var(--jetb-text-heading)] hover:text-[var(--jetb-link)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                {project.name}
                              </Link>
                              {savingRenameId === project.id && (
                                <span className="text-[11px] text-[var(--jetb-accent-ink)]">
                                  Đang lưu...
                                </span>
                              )}
                            </div>
                          )}
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--jetb-text-muted)]">
                            <CalendarClock className="h-3.5 w-3.5" />
                            <span>
                              Cập nhật: {formatProjectDate(project.updatedAt)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isConfirmingDelete ? (
                            <>
                              <span className="text-xs text-[var(--jetb-danger-text)]">
                                Xóa dự án này?
                              </span>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() =>
                                  void handleDeleteProject(
                                    project.id,
                                    project.name
                                  )
                                }
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                              >
                                {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--jetb-border)] px-2.5 py-1 text-xs font-medium text-[var(--jetb-text-secondary)] hover:bg-[var(--jetb-ghost-hover-bg)]"
                              >
                                Hủy
                              </button>
                            </>
                          ) : (
                            <>
                              <Link
                                href={`/editor/${project.id}`}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--jetb-btn-secondary-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--jetb-btn-secondary-text)] transition hover:bg-[var(--jetb-btn-secondary-hover)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                Mở Editor
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  setEditingProjectId(project.id);
                                  setEditingName(project.name);
                                }}
                                aria-label={`Đổi tên dự án ${project.name}`}
                                title="Đổi tên dự án"
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--jetb-border)] text-[var(--jetb-text-secondary)] transition hover:border-[var(--jetb-border-strong)] hover:text-[var(--jetb-text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(project.id)}
                                aria-label={`Xóa dự án ${project.name}`}
                                title="Xóa dự án"
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--jetb-border)] text-[var(--jetb-text-muted)] transition hover:border-[var(--jetb-danger-border)] hover:bg-[var(--jetb-danger-bg)] hover:text-[var(--jetb-danger-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Grid View (4-col dense on Home matching mockup, 3-col spacious on Projects tab) */
                <div
                  className={`grid gap-4 ${
                    activeTab === "home"
                      ? "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                      : "sm:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {displayedProjects.map((project) => {
                    const isDeleting = deletingProjectId === project.id;
                    const isConfirmingDelete = confirmDeleteId === project.id;
                    const isHomeCompact = activeTab === "home";

                    return (
                      <article
                        key={project.id}
                        className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-card)] transition duration-200 hover:-translate-y-0.5 hover:border-[var(--jetb-border-strong)] hover:shadow-[var(--jetb-shadow-card)] motion-reduce:transform-none"
                      >
                        <Link
                          href={`/editor/${project.id}`}
                          aria-label={`Mở trình chỉnh sửa cho dự án ${project.name}`}
                          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--jetb-focus-ring)]"
                        >
                          <ProjectThumbnail project={project} theme={theme} />
                        </Link>

                        <div
                          className={`relative flex flex-1 flex-col justify-between ${
                            isHomeCompact && isSakura
                              ? "gap-1.5 px-3.5 pt-1 pb-3.5"
                              : isHomeCompact
                                ? "gap-2.5 p-3.5"
                                : "gap-3 p-4"
                          }`}
                        >
                          <div className="min-w-0">
                            {editingProjectId === project.id ? (
                              <input
                                type="text"
                                autoFocus
                                maxLength={100}
                                value={editingName}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) => setEditingName(e.target.value)}
                                onBlur={() =>
                                  void commitCardRename(
                                    project.id,
                                    project.name
                                  )
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitCardRename(
                                      project.id,
                                      project.name
                                    );
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    setEditingProjectId(null);
                                  }
                                }}
                                aria-label="Đổi tên dự án"
                                className="w-full rounded-lg border border-[var(--jetb-border-active)] bg-[var(--jetb-surface-input-focus)] px-2.5 py-1 text-sm font-semibold text-[var(--jetb-text-heading)] focus:outline-none"
                              />
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    setEditingProjectId(project.id);
                                    setEditingName(project.name);
                                  }}
                                  title="Bấm để đổi tên dự án"
                                  className="group/name flex min-w-0 items-center gap-1.5 rounded-md text-left text-sm font-semibold text-[var(--jetb-text-heading)] transition hover:text-[var(--jetb-link)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                                >
                                  <span className="truncate">
                                    {project.name}
                                  </span>
                                  <Pencil className="h-3 w-3 shrink-0 text-[var(--jetb-text-muted)] opacity-65 transition group-hover/name:opacity-100" />
                                </button>
                                {savingRenameId === project.id && (
                                  <span className="shrink-0 text-[11px] text-[var(--jetb-accent-ink)]">
                                    Đang lưu...
                                  </span>
                                )}
                              </div>
                            )}

                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--jetb-text-muted)]">
                              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                Cập nhật: {formatProjectDate(project.updatedAt)}
                              </span>
                            </p>
                          </div>

                          {isConfirmingDelete ? (
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--jetb-danger-border)] bg-[var(--jetb-danger-bg)] px-3 py-2">
                              <span className="text-xs font-medium text-[var(--jetb-danger-text)]">
                                Xóa vĩnh viễn?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--jetb-text-secondary)] hover:bg-[var(--jetb-ghost-hover-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() =>
                                    void handleDeleteProject(
                                      project.id,
                                      project.name
                                    )
                                  }
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-60"
                                >
                                  {isDeleting ? "Đang xóa..." : "Xóa"}
                                </button>
                              </div>
                            </div>
                          ) : isHomeCompact && isSakura ? (
                            <div className="pointer-events-none absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-xl border border-[var(--jetb-border)] bg-[var(--jetb-surface)]/95 p-1 opacity-0 shadow-sm backdrop-blur-sm transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                              <Link
                                href={`/editor/${project.id}`}
                                className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-[var(--jetb-btn-secondary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--jetb-btn-secondary-text)] transition hover:bg-[var(--jetb-btn-secondary-hover)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                Mở
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(project.id)}
                                aria-label={`Xóa dự án ${project.name}`}
                                title="Xóa dự án"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--jetb-text-muted)] transition hover:bg-[var(--jetb-danger-bg)] hover:text-[var(--jetb-danger-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2 border-t border-[var(--jetb-border)] pt-3">
                              <Link
                                href={`/editor/${project.id}`}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--jetb-btn-secondary-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--jetb-btn-secondary-text)] transition hover:bg-[var(--jetb-btn-secondary-hover)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                Mở Editor
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    setEditingProjectId(project.id);
                                    setEditingName(project.name);
                                  }}
                                  aria-label={`Đổi tên dự án ${project.name}`}
                                  title="Đổi tên dự án"
                                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--jetb-text-muted)] transition hover:bg-[var(--jetb-ghost-hover-bg)] hover:text-[var(--jetb-text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(project.id)}
                                  aria-label={`Xóa dự án ${project.name}`}
                                  title="Xóa dự án"
                                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--jetb-text-muted)] transition hover:bg-[var(--jetb-danger-bg)] hover:text-[var(--jetb-danger-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}

                  {/* Quick Create Dashed Tile in Projects Grid */}
                  {activeTab === "projects" && !searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => openCreateModal()}
                      className="flex min-h-[250px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--jetb-border-strong)] bg-[var(--jetb-surface-subtle)] p-6 text-center transition duration-200 hover:border-[var(--jetb-border-active)] hover:bg-[var(--jetb-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--jetb-border)] bg-[var(--jetb-surface-2)] text-[var(--jetb-accent-ink)]">
                        <Plus className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-[var(--jetb-text-heading)]">
                          Tạo dự án mới
                        </div>
                        <p className="mt-1 text-xs text-[var(--jetb-text-muted)]">
                          Khởi tạo từ mẫu có sẵn hoặc trang trống
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Mobile / Tablet Bottom Navigation Bar */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--jetb-border)] bg-[var(--jetb-mobile-nav-bg)] px-3 pt-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] backdrop-blur-lg transition-colors duration-300 lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveTab(item.key)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                  active
                    ? "border border-[var(--jetb-border-active)] bg-[var(--jetb-accent-soft)] text-[var(--jetb-nav-active-text)]"
                    : "border border-transparent text-[var(--jetb-text-muted)] hover:text-[var(--jetb-text-heading)]"
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[var(--jetb-accent-ink)]" : ""}`}
                  />
                  {typeof item.count === "number" && item.count > 0 && (
                    <span className="ml-1 rounded-full bg-[var(--jetb-ghost-hover-bg)] px-1.5 text-[10px] leading-4 text-[var(--jetb-text-secondary)]">
                      {item.count}
                    </span>
                  )}
                </span>
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Accessible Create Project Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--jetb-modal-backdrop)] p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeCreateModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-project-modal-title"
            className="jetb-glass w-full max-w-lg rounded-3xl p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="create-project-modal-title"
                  className="text-lg font-bold text-[var(--jetb-text-heading)]"
                >
                  Tạo dự án website mới
                </h2>
                <p className="mt-1 text-xs text-[var(--jetb-text-muted)]">
                  Đặt tên dự án và chọn mẫu khởi đầu để mở trình chỉnh sửa trực
                  quan.
                </p>
              </div>
              <button
                type="button"
                disabled={isCreating}
                onClick={closeCreateModal}
                aria-label="Đóng hộp thoại tạo dự án"
                className="rounded-lg p-1.5 text-[var(--jetb-text-muted)] transition hover:bg-[var(--jetb-ghost-hover-bg)] hover:text-[var(--jetb-text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleModalCreate} className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="modal-project-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--jetb-text-secondary)]"
                >
                  Tên website
                </label>
                <input
                  id="modal-project-name"
                  ref={modalNameInputRef}
                  type="text"
                  required
                  maxLength={100}
                  value={modalName}
                  onChange={(e) => {
                    setModalName(e.target.value);
                    if (modalError) setModalError(null);
                  }}
                  placeholder="VD: Studio Chụp Ảnh, Quán Cà Phê..."
                  className="min-h-[44px] w-full rounded-xl border border-[var(--jetb-border-strong)] bg-[var(--jetb-surface-input)] px-3.5 py-2.5 text-sm text-[var(--jetb-text-heading)] placeholder:text-[var(--jetb-text-muted)] focus:border-[var(--jetb-border-active)] focus:bg-[var(--jetb-surface-input-focus)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--jetb-text-secondary)]">
                  Mẫu khởi đầu
                </span>
                <div
                  role="group"
                  aria-label="Chọn mẫu khởi đầu trong hộp thoại"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {STARTER_TEMPLATES.map((tpl) => {
                    const Icon = tpl.icon;
                    const selected = selectedTemplate === tpl.key;
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSelectedTemplate(tpl.key)}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                          selected
                            ? "border-[var(--jetb-border-active)] bg-[var(--jetb-accent-soft)] text-[var(--jetb-nav-active-text)]"
                            : "border-[var(--jetb-border)] bg-[var(--jetb-surface-subtle)] text-[var(--jetb-text-secondary)] hover:border-[var(--jetb-border-strong)]"
                        }`}
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jetb-accent-ink)]" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-semibold">
                            <span className="truncate">{tpl.shortTitle}</span>
                            {selected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[var(--jetb-accent-ink)]" />
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--jetb-text-muted)]">
                            {tpl.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--jetb-danger-border)] bg-[var(--jetb-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--jetb-danger-text)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={closeCreateModal}
                  className="min-h-[42px] rounded-xl border border-[var(--jetb-border)] px-4 py-2 text-sm font-medium text-[var(--jetb-text-secondary)] transition hover:bg-[var(--jetb-ghost-hover-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--jetb-accent)] px-5 py-2 text-sm font-semibold text-white shadow-[var(--jetb-shadow-accent)] transition hover:bg-[var(--jetb-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-60"
                >
                  {creatingKey === "modal" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang tạo...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Tạo & Mở Editor
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

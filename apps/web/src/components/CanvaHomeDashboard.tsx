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

interface CanvaHomeDashboardProps {
  user: AuthUser;
  initialProjects: ProjectSummary[];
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
    fallbackClass: string;
    previewTitle: string;
    previewCaption: string;
    ctaLabel: string;
  }
> = {
  landing: {
    imageSrc: "/images/jetb/template-landing.webp",
    fallbackClass: "from-[#121e44] via-[#1c2f68] to-[#0c1633]",
    previewTitle: "Ra mắt sản phẩm mới",
    previewCaption: "Hero nổi bật & biểu mẫu đăng ký",
    ctaLabel: "Bắt đầu ngay",
  },
  portfolio: {
    imageSrc: "/images/jetb/template-portfolio.webp",
    fallbackClass: "from-[#14253a] via-[#1b3450] to-[#0e1b2c]",
    previewTitle: "Portfolio sáng tạo",
    previewCaption: "Giới thiệu & dự án nổi bật",
    ctaLabel: "Xem dự án",
  },
  business: {
    imageSrc: "/images/jetb/template-business.webp",
    fallbackClass: "from-[#0e223d] via-[#183960] to-[#0a1a30]",
    previewTitle: "Giải pháp doanh nghiệp",
    previewCaption: "Dịch vụ cốt lõi & nhận báo giá",
    ctaLabel: "Nhận tư vấn",
  },
};

function TemplateThumbnail({ templateKey }: { templateKey: TemplateKey }) {
  if (templateKey === "blank") {
    return (
      <div
        aria-hidden="true"
        className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border border-dashed border-sky-200/28 bg-[#091b30]/85 p-3"
      >
        <div className="flex flex-col items-center gap-1.5 text-[#9ab4d0]">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-200/22 bg-[#102642]">
            <Plus className="h-4 w-4 text-sky-100" />
          </span>
          <span className="text-[11px] font-medium text-[#b5cde6]">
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
      className={`relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-sky-200/20 bg-gradient-to-br ${visual.fallbackClass}`}
    >
      <Image
        src={visual.imageSrc}
        alt=""
        fill
        sizes="(min-width: 1280px) 340px, (min-width: 640px) 46vw, 92vw"
        className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
      />
      {/* Left readability scrim so real HTML preview typography stays razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(92deg, rgba(8,19,37,0.88) 0%, rgba(8,19,37,0.68) 46%, rgba(8,19,37,0.12) 82%, rgba(8,19,37,0.06) 100%)",
        }}
      />

      {/* Crisp mini-browser header + authentic Vietnamese layout preview */}
      <div className="relative z-10 flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-white/55" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/35" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
          </div>
          <div className="flex gap-1.5">
            <span className="h-1 w-4 rounded-full bg-white/35" />
            <span className="h-1 w-4 rounded-full bg-white/35" />
            <span className="h-1 w-4 rounded-full bg-white/25" />
          </div>
        </div>

        <div className="max-w-[66%] space-y-1.5">
          <div className="text-[12px] font-bold leading-snug text-white drop-shadow-xs">
            {visual.previewTitle}
          </div>
          <div className="text-[9.5px] leading-tight text-sky-100/80">
            {visual.previewCaption}
          </div>
          <div className="pt-0.5">
            <span className="inline-flex items-center rounded-full bg-[#366df5] px-2.5 py-0.5 text-[9px] font-semibold text-white shadow-xs">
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
}: {
  project: ProjectSummary;
}) {
  const meta = getProjectPreviewMeta(`${project.id}:${project.name}`);
  const preview = project.contentPreview;
  const hasRealContent = Boolean(preview && preview.sectionCount > 0);

  return (
    <div
      aria-hidden="true"
      className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--jetb-border)] bg-[#0a192e]"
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
          <span className="max-w-[68%] truncate rounded-full border border-sky-200/15 bg-[#071426]/85 px-2 py-0.5 text-[10px] font-medium text-[#9cb6d4]">
            /{project.slug}
          </span>
        </div>

        {/* Truthful miniature preview rendered from real saved Puck document content */}
        {hasRealContent && preview ? (
          <div className="mt-2 flex flex-1 flex-col justify-between overflow-hidden rounded-lg border border-sky-200/18 bg-[#0e2139]/95 p-2.5 shadow-sm transition-transform duration-200 group-hover:scale-[1.015] motion-reduce:transform-none">
            <div className="space-y-1">
              <div className="line-clamp-1 text-[11.5px] font-bold leading-snug text-white">
                {preview.headline ?? project.name}
              </div>
              {preview.subheadline && (
                <p className="line-clamp-2 text-[9.5px] leading-relaxed text-[#a8c2de]">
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
                <span className="h-2 w-12 rounded-full bg-sky-200/20" />
              )}

              <div className="flex items-center gap-1">
                {preview.blockTypes.slice(0, 2).map((bt, idx) => (
                  <span
                    key={`${bt}-${idx}`}
                    className="rounded border border-sky-200/15 bg-[#081628]/85 px-1.5 py-0.5 text-[8.5px] font-medium text-[#9eb8d6]"
                  >
                    {BLOCK_TYPE_LABELS[bt] ?? bt}
                  </span>
                ))}
                {preview.sectionCount > 2 && (
                  <span className="text-[8.5px] font-medium text-[#8ea9c7]">
                    +{preview.sectionCount - 2}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-sky-200/22 bg-[#0b1b30]/75 px-3 text-center">
            <span className="text-[11px] font-semibold text-slate-200">
              {preview ? "Trang trống" : project.name}
            </span>
            <span className="mt-0.5 text-[9.5px] text-[#8ea9c7]">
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
}: CanvaHomeDashboardProps) {
  const router = useRouter();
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
    <div className="jetb-studio-shell flex min-h-screen w-full overflow-x-clip">
      {/* Desktop Left Sidebar with Photorealistic Snow-Capped Alpine Peaks & Borealis Backdrop */}
      <aside
        aria-label="Thanh điều hướng JetB Studio"
        className="jetb-sidebar-aurora sticky top-0 hidden h-dvh self-start w-[264px] shrink-0 flex-col overflow-hidden border-r border-[#174563]/80 p-4 lg:flex xl:w-[268px]"
      >
        <SidebarMountainBackdrop />

        <div className="relative z-10 mb-6 px-1.5 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
          >
            <JetBBrandMark />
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
                className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                  active
                    ? "border border-[#6398f5]/65 bg-gradient-to-r from-[#2e5db8]/55 via-[#3b6ac9]/42 to-[#1d4382]/48 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_24px_-12px_rgba(46,101,245,0.85)]"
                    : "border border-transparent text-[var(--jetb-text-secondary)] hover:border-[var(--jetb-border)] hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#7db5ff]"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#a9cdff]" : "text-[var(--jetb-text-muted)]"
                  }`}
                />
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? "bg-[#4f75ff]/35 text-sky-100"
                        : "bg-white/[0.07] text-[var(--jetb-text-muted)]"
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
          <div className="flex items-center gap-3 rounded-2xl border border-[#244e78]/75 bg-[#091a30]/92 p-2.5 backdrop-blur-md">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#35b1f9] via-[#3c66ee] to-[#605ee5] text-sm font-bold text-white">
              {avatarLetter}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-100">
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
              className="rounded-lg p-2 text-[var(--jetb-text-muted)] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Seamless multi-layered Arctic Borealis sky behind header & Hero on Home tab */}
        {activeTab === "home" && <HeroAuroraSky />}

        {/* Top Header */}
        <header
          className={`sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 px-4 backdrop-blur-md sm:px-7 lg:px-8 xl:px-10 ${
            activeTab === "home"
              ? "border-b border-sky-200/[0.06] bg-[#07182a]/45"
              : "border-b border-[var(--jetb-border)] bg-[#07182a]/88"
          }`}
        >
          {/* Mobile Brand Mark */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setActiveTab("home")}
              className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
            >
              <JetBBrandMark />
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
                  className="w-full rounded-xl border border-[#2a547d]/70 bg-[#0c1f36]/80 py-2 pl-10 pr-16 text-sm text-slate-100 placeholder:text-[var(--jetb-text-muted)] transition focus:border-[var(--jetb-border-active)] focus:bg-[#102744] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--jetb-text-muted)] hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-[#2a547d]/70 bg-[#081729] px-1.5 py-0.5 text-[10px] font-medium text-[var(--jetb-text-muted)]"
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
          <div className="flex items-center gap-2.5">
            {activeTab === "projects" && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="jetb-cta-primary hidden items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:inline-flex"
              >
                <Plus className="h-4 w-4" />
                Tạo dự án mới
              </button>
            )}

            {activeTab !== "projects" && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="hidden items-center gap-1.5 rounded-xl border border-[#2a547d]/75 bg-[#0f233b]/80 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-[var(--jetb-border-strong)] hover:bg-[#153052] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:inline-flex"
              >
                <Plus className="h-3.5 w-3.5 text-[#7db5ff]" />
                Dự án mới
              </button>
            )}

            {/* Mobile Quick Create + Account Menu */}
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--jetb-border)] bg-[#10243d] px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-[var(--jetb-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] lg:hidden"
            >
              <Plus className="h-3.5 w-3.5 text-[#7db5ff]" />
              Tạo mới
            </button>

            <div className="relative lg:hidden">
              <button
                type="button"
                onClick={() => setShowMobileAccount((prev) => !prev)}
                aria-expanded={showMobileAccount}
                aria-haspopup="menu"
                aria-label="Mở menu tài khoản"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-200/30 bg-gradient-to-br from-[#35b1f9] via-[#3c66ee] to-[#605ee5] text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                    className="absolute right-0 top-11 z-40 w-56 rounded-2xl border border-[var(--jetb-border-strong)] bg-[#0b1c33]/96 p-3 shadow-[0_20px_44px_-12px_rgba(2,8,22,0.92)] backdrop-blur-xl"
                  >
                    <div className="border-b border-[var(--jetb-border)] pb-2.5">
                      <div className="truncate text-sm font-semibold text-white">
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
                      className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-200 transition hover:bg-red-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
              className="relative grid items-center gap-4 pt-0.5 pb-0.5 lg:grid-cols-[1.18fr_0.82fr] lg:gap-6 xl:grid-cols-[1.22fr_0.78fr]"
            >
              <div className="min-w-0 space-y-3">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d8e7f8]">
                    <Sparkles className="h-3.5 w-3.5 text-[#16c2b6]" />
                    Chào mừng trở lại, {user.name}
                  </p>
                  <h1
                    id="home-hero-heading"
                    className="text-2xl font-bold tracking-tight text-white sm:text-[32px] sm:leading-[1.15] xl:text-[37px]"
                  >
                    Bạn muốn tạo website gì hôm nay?
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-[#b2c9e2] xl:text-[15px]">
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
                      className="h-4 w-4 shrink-0 text-[#7db5ff]"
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
                      className="min-h-[42px] w-full bg-transparent text-sm text-white placeholder:text-[#a2bcd7] focus:outline-none"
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
                              ? "border-[#6398f5]/75 bg-[#2e65f5]/25 text-white"
                              : "border-[#25496d]/75 bg-[#0c1f36]/75 text-[var(--jetb-text-secondary)] hover:border-[var(--jetb-border-strong)] hover:text-white"
                          }`}
                        >
                          {selected && (
                            <Check className="h-3 w-3 text-[#7db5ff]" />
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
                    className="flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-500/12 px-3.5 py-2 text-xs font-medium text-red-200"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{createError}</span>
                  </div>
                )}
              </div>

              <HeroWinterConstructionArt />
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
                    className="text-base font-bold tracking-tight text-white sm:text-lg"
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
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#60a8fa] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                  >
                    Xem tất cả mẫu
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {activeTab === "templates" && createError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-500/12 px-3.5 py-2.5 text-xs font-medium text-red-200"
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
                          ? "border-[#6398f5]/75 bg-[#122843] shadow-[0_14px_30px_-16px_rgba(46,101,245,0.68)]"
                          : "border-[#214568]/80 bg-[#0e2138]/90 hover:-translate-y-0.5 hover:border-[var(--jetb-border-strong)] hover:bg-[#132b46] motion-reduce:transform-none"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(tpl.key)}
                        aria-pressed={isSelected}
                        className="w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                      >
                        <div className="relative">
                          <TemplateThumbnail templateKey={tpl.key} />
                          {isSelected && (
                            <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-[#7db5ff]/60 bg-[#0b1c34]/92 px-2 py-0.5 text-[10px] font-semibold text-sky-100">
                              <Check className="h-2.5 w-2.5 text-[#7db5ff]" />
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
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-sky-200/15 bg-[#0a182b] text-[#7db5ff]">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold text-slate-100">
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
                          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg bg-[#1a3457] px-2.5 py-1 text-[11px] font-semibold text-sky-100 transition hover:bg-[var(--jetb-accent)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-55"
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
                    <div className="text-sm font-semibold text-white">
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
                    className="text-base font-bold tracking-tight text-white sm:text-lg"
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
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#60a8fa] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                      className="min-h-[42px] w-full rounded-xl border border-[var(--jetb-border)] bg-[#0d192d] py-2 pl-10 pr-9 text-sm text-slate-100 placeholder:text-[var(--jetb-text-muted)] focus:border-[var(--jetb-border-active)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--jetb-text-muted)] hover:text-white"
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
                          className="min-h-[38px] rounded-xl border border-[var(--jetb-border)] bg-[#0d1a2f] px-3 py-1.5 text-xs font-medium text-slate-100 focus:border-[var(--jetb-border-active)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                        className="inline-flex rounded-xl border border-[var(--jetb-border)] bg-[#0c182c] p-1"
                      >
                        <button
                          type="button"
                          aria-label="Hiển thị dạng lưới"
                          aria-pressed={viewMode === "grid"}
                          onClick={() => setViewMode("grid")}
                          className={`rounded-lg p-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
                            viewMode === "grid"
                              ? "bg-[var(--jetb-accent)] text-white"
                              : "text-[var(--jetb-text-muted)] hover:text-white"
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
                              : "text-[var(--jetb-text-muted)] hover:text-white"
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
                      ? "border-red-400/35 bg-red-500/12 text-red-200"
                      : "border-emerald-400/30 bg-emerald-500/12 text-emerald-200"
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
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--jetb-border-strong)] bg-[var(--jetb-surface)]/70 px-6 py-12 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--jetb-border)] bg-[#0b1628] text-[#7da3ff]">
                    {searchQuery.trim() ? (
                      <Search className="h-5 w-5" />
                    ) : (
                      <FolderKanban className="h-5 w-5" />
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-white">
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
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--jetb-border-strong)] bg-[#132542] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1a3258] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                        className="flex flex-col gap-3 p-4 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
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
                              className="w-full max-w-md rounded-lg border border-[var(--jetb-border-active)] bg-[#091324] px-2.5 py-1 text-sm font-semibold text-white focus:outline-none"
                            />
                          ) : (
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/editor/${project.id}`}
                                className="truncate text-sm font-semibold text-slate-100 hover:text-[#84abff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                {project.name}
                              </Link>
                              {savingRenameId === project.id && (
                                <span className="text-[11px] text-[#84abff]">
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
                              <span className="text-xs text-red-200">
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
                                className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--jetb-border)] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10"
                              >
                                Hủy
                              </button>
                            </>
                          ) : (
                            <>
                              <Link
                                href={`/editor/${project.id}`}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#192f54] px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-[var(--jetb-accent)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--jetb-border)] text-[var(--jetb-text-secondary)] transition hover:border-[var(--jetb-border-strong)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(project.id)}
                                aria-label={`Xóa dự án ${project.name}`}
                                title="Xóa dự án"
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--jetb-border)] text-[var(--jetb-text-muted)] transition hover:border-red-400/40 hover:bg-red-500/12 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                        className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#214568]/80 bg-[#0e2138]/92 transition duration-200 hover:-translate-y-0.5 hover:border-[var(--jetb-border-strong)] hover:shadow-[var(--jetb-shadow-card)] motion-reduce:transform-none"
                      >
                        <Link
                          href={`/editor/${project.id}`}
                          aria-label={`Mở trình chỉnh sửa cho dự án ${project.name}`}
                          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--jetb-focus-ring)]"
                        >
                          <ProjectThumbnail project={project} />
                        </Link>

                        <div
                          className={`flex flex-1 flex-col justify-between ${
                            isHomeCompact ? "gap-2.5 p-3.5" : "gap-3 p-4"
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
                                className="w-full rounded-lg border border-[var(--jetb-border-active)] bg-[#091324] px-2.5 py-1 text-sm font-semibold text-white focus:outline-none"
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
                                  className="group/name flex min-w-0 items-center gap-1.5 rounded-md text-left text-sm font-semibold text-slate-100 transition hover:text-[#84abff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                                >
                                  <span className="truncate">
                                    {project.name}
                                  </span>
                                  <Pencil className="h-3 w-3 shrink-0 text-[var(--jetb-text-muted)] opacity-65 transition group-hover/name:opacity-100" />
                                </button>
                                {savingRenameId === project.id && (
                                  <span className="shrink-0 text-[11px] text-[#84abff]">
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
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-red-400/35 bg-red-500/12 px-3 py-2">
                              <span className="text-xs font-medium text-red-200">
                                Xóa vĩnh viễn?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                          ) : (
                            <div className="flex items-center justify-between gap-2 border-t border-[var(--jetb-border)] pt-3">
                              <Link
                                href={`/editor/${project.id}`}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#192f54] px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-[var(--jetb-accent)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--jetb-text-muted)] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(project.id)}
                                  aria-label={`Xóa dự án ${project.name}`}
                                  title="Xóa dự án"
                                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--jetb-text-muted)] transition hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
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
                      className="flex min-h-[250px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--jetb-border-strong)] bg-[#0c182c]/55 p-6 text-center transition duration-200 hover:border-[var(--jetb-border-active)] hover:bg-[#11223d]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-200/20 bg-[#152847] text-[#84abff]">
                        <Plus className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-white">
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
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--jetb-border)] bg-[#091324]/92 px-3 pt-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] backdrop-blur-lg lg:hidden"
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
                    ? "border border-[var(--jetb-border-active)] bg-[var(--jetb-accent-soft)] text-white"
                    : "border border-transparent text-[var(--jetb-text-muted)] hover:text-slate-200"
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#8eb2ff]" : ""}`}
                  />
                  {typeof item.count === "number" && item.count > 0 && (
                    <span className="ml-1 rounded-full bg-white/10 px-1.5 text-[10px] leading-4 text-sky-100">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#030812]/75 p-4 backdrop-blur-sm"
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
                  className="text-lg font-bold text-white"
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
                className="rounded-lg p-1.5 text-[var(--jetb-text-muted)] transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleModalCreate} className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="modal-project-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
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
                  className="min-h-[44px] w-full rounded-xl border border-[var(--jetb-border-strong)] bg-[#091324] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--jetb-text-muted)] focus:border-[var(--jetb-border-active)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-slate-200">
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
                            ? "border-[var(--jetb-border-active)] bg-[var(--jetb-accent-soft)] text-white"
                            : "border-[var(--jetb-border)] bg-[#0a1527]/85 text-[var(--jetb-text-secondary)] hover:border-[var(--jetb-border-strong)]"
                        }`}
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#84abff]" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-semibold">
                            <span className="truncate">{tpl.shortTitle}</span>
                            {selected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[#84abff]" />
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
                  className="flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-500/12 px-3 py-2 text-xs font-medium text-red-200"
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
                  className="min-h-[42px] rounded-xl border border-[var(--jetb-border)] px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-50"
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

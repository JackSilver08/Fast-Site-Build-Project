"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  FolderKanban,
  Home,
  LayoutTemplate,
  LogOut,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  UserCircle2,
  FilePlus2,
  ArrowUpRight,
  Pencil,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";

export interface ProjectSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  updatedAt: string;
}

interface CanvaHomeDashboardProps {
  user: AuthUser;
  initialProjects: ProjectSummary[];
}

type TemplateKey = "landing" | "portfolio" | "business" | "blank";

const STARTER_TEMPLATES: Array<{
  key: TemplateKey;
  title: string;
  subtitle: string;
  gradient: string;
  badge: string;
  icon: typeof Rocket;
}> = [
  {
    key: "landing",
    title: "Landing Page Sản Phẩm",
    subtitle: "Hero nổi bật, điểm mạnh và form đăng ký",
    gradient: "from-[#4f75ff] to-[#7c3aed]",
    badge: "Phổ biến",
    icon: Rocket,
  },
  {
    key: "portfolio",
    title: "Portfolio Cá Nhân",
    subtitle: "Giới thiệu bản thân, dự án và liên hệ",
    gradient: "from-[#0ea5e9] to-[#2563eb]",
    badge: "Sáng tạo",
    icon: UserCircle2,
  },
  {
    key: "business",
    title: "Website Doanh Nghiệp",
    subtitle: "Hồ sơ năng lực, dịch vụ & báo giá",
    gradient: "from-[#10b981] to-[#0284c7]",
    badge: "Dịch vụ",
    icon: Briefcase,
  },
  {
    key: "blank",
    title: "Trang Trống Tự Do",
    subtitle: "Bắt đầu từ canvas trắng, kéo thả theo ý bạn",
    gradient: "from-slate-700 to-slate-900",
    badge: "Tùy biến",
    icon: FilePlus2,
  },
];

export function CanvaHomeDashboard({
  user,
  initialProjects,
}: CanvaHomeDashboardProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"home" | "projects" | "templates">(
    "home"
  );
  const [quickTitle, setQuickTitle] = useState("");
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateKey>("landing");
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  async function createProject(
    name: string,
    template: TemplateKey,
    promptHint?: string
  ) {
    setError(null);
    setIsCreating(true);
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
      const data = (await res.json()) as {
        project?: ProjectSummary;
        error?: string;
      };
      if (!res.ok || !data.project) {
        setError(data.error ?? "Không thể tạo website mới");
        return;
      }
      router.push(`/editor/${data.project.id}`);
    } catch {
      setError("Lỗi kết nối máy chủ khi tạo dự án");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleQuickCreate(e: FormEvent) {
    e.preventDefault();
    const idea = quickTitle.trim();
    await createProject(
      idea || "Website mới của tôi",
      selectedTemplate,
      idea || undefined
    );
  }

  async function handleDeleteProject(projectId: string, projectName: string) {
    if (!window.confirm(`Bạn có chắc muốn xóa "${projectName}"?`)) {
      return;
    }
    const res = await fetch(`/api/v1/projects/${projectId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    }
  }

  async function commitCardRename(projectId: string, originalName: string) {
    const trimmed = editingName.trim();
    setEditingProjectId(null);
    if (!trimmed || trimmed === originalName) {
      return;
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, name: trimmed } : p))
    );
    const res = await fetch(`/api/v1/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    if (!res.ok) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, name: originalName } : p
        )
      );
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const avatarLetter = (user.name || user.username || "U")
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-[#f8f9fc] text-slate-900">
      {/* Left Sidebar (Canva-style) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white p-4 lg:flex">
        <div className="mb-5 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4f75ff] to-[#7c3aed] text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold leading-tight text-slate-900">
              AI Web Builder
            </div>
            <div className="text-[11px] text-slate-500">Visual Studio</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#4f75ff] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3d64f5]"
        >
          <Plus className="h-4 w-4" />
          Tạo thiết kế website
        </button>

        <nav className="flex-1 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "home"
                ? "bg-[#eef2ff] text-[#4f75ff]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Home className="h-4 w-4" />
            Trang chủ
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("projects")}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "projects"
                ? "bg-[#eef2ff] text-[#4f75ff]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FolderKanban className="h-4 w-4" />
            Dự án của bạn
            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {projects.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("templates")}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "templates"
                ? "bg-[#eef2ff] text-[#4f75ff]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <LayoutTemplate className="h-4 w-4" />
            Mẫu khởi đầu
          </button>
        </nav>

        {/* User profile + Logout */}
        <div className="mt-4 border-t border-slate-200 pt-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4f75ff] text-sm font-bold text-white">
              {avatarLetter}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-900">
                {user.name}
              </div>
              <div className="truncate text-xs text-slate-500">
                @{user.username ?? "creator"}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-8">
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm dự án hoặc website của bạn..."
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4f75ff] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4f75ff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3d64f5] lg:hidden"
            >
              <Plus className="h-4 w-4" />
              Tạo mới
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-8">
          {/* Canva-style Hero Banner */}
          {activeTab === "home" && (
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#eef2ff] via-[#f3e8ff] to-[#e0f2fe] p-6 shadow-sm sm:p-10">
              <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#4f75ff] shadow-xs">
                    <Sparkles className="h-3.5 w-3.5" />
                    Xin chào, {user.name}
                  </span>
                  <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                    Hôm nay bạn muốn xây dựng website gì?
                  </h1>
                  <p className="max-w-xl text-sm text-slate-600 sm:text-base">
                    Nhập tên dự án hoặc ý tưởng của bạn để tạo nhanh giao diện
                    kéo thả, chỉnh sửa trực quan và xuất mã nguồn ZIP.
                  </p>

                  <form
                    onSubmit={handleQuickCreate}
                    className="flex flex-col gap-3 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      placeholder="VD: Landing page quán cà phê, Portfolio cá nhân..."
                      className="flex-1 rounded-2xl border border-white/80 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-[#4f75ff] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isCreating}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4f75ff] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[#4f75ff]/20 transition hover:bg-[#3d64f5] disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" />
                      {isCreating ? "Đang tạo..." : "Tạo & Mở Editor"}
                    </button>
                  </form>

                  {error && (
                    <p className="text-xs font-medium text-red-600">{error}</p>
                  )}
                </div>

                <div className="hidden justify-end lg:flex">
                  <img
                    src="/images/builder-illustration.png"
                    alt="Minh họa tạo website"
                    className="h-56 w-auto object-contain drop-shadow-md"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Templates Strip */}
          {(activeTab === "home" || activeTab === "templates") && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Bắt đầu từ mẫu có sẵn
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {STARTER_TEMPLATES.map((tpl) => {
                  const Icon = tpl.icon;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      disabled={isCreating}
                      onClick={() =>
                        createProject(tpl.title, tpl.key, tpl.subtitle)
                      }
                      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#4f75ff]/50 hover:shadow-md disabled:opacity-60"
                    >
                      <div
                        className={`flex h-28 w-full items-center justify-between bg-gradient-to-br ${tpl.gradient} p-4 text-white`}
                      >
                        <Icon className="h-9 w-9 opacity-90 transition group-hover:scale-110" />
                        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs">
                          {tpl.badge}
                        </span>
                      </div>
                      <div className="p-4">
                        <div className="font-semibold text-slate-900 group-hover:text-[#4f75ff]">
                          {tpl.title}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {tpl.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Projects Grid */}
          {(activeTab === "home" || activeTab === "projects") && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Thiết kế gần đây của bạn
                </h2>
                <span className="text-xs text-slate-500">
                  {filteredProjects.length} dự án
                </span>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                  <FolderKanban className="mb-3 h-10 w-10 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">
                    {searchQuery
                      ? "Không tìm thấy dự án phù hợp"
                      : "Bạn chưa có dự án website nào"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#4f75ff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3d64f5]"
                  >
                    <Plus className="h-4 w-4" />
                    Tạo website đầu tiên
                  </button>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProjects.map((project) => (
                    <div
                      key={project.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-[#4f75ff]/50 hover:shadow-md"
                    >
                      <Link
                        href={`/editor/${project.id}`}
                        className="relative flex h-36 items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/70 p-4"
                      >
                        <div className="w-full max-w-[220px] rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition group-hover:scale-[1.02]">
                          <div className="mb-2 flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-red-400" />
                            <span className="h-2 w-2 rounded-full bg-amber-400" />
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          </div>
                          <div className="h-4 w-2/3 rounded bg-[#4f75ff]/20" />
                          <div className="mt-2 h-2 w-full rounded bg-slate-100" />
                          <div className="mt-1 h-2 w-4/5 rounded bg-slate-100" />
                        </div>
                        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-700 shadow-xs">
                          {project.status}
                        </span>
                      </Link>

                      <div className="flex items-center justify-between gap-2 p-4">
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
                              className="w-full rounded-md border border-[#4f75ff] bg-white px-2 py-0.5 text-sm font-semibold text-slate-900 outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProjectId(project.id);
                                setEditingName(project.name);
                              }}
                              title="Click để đổi tên dự án"
                              className="group/name flex max-w-full items-center gap-1.5 text-left font-semibold text-slate-900 hover:text-[#4f75ff]"
                            >
                              <span className="truncate">{project.name}</span>
                              <Pencil className="h-3 w-3 shrink-0 text-slate-400 opacity-0 transition group-hover/name:opacity-100" />
                            </button>
                          )}
                          <p className="text-xs text-slate-500">
                            Cập nhật:{" "}
                            {new Date(project.updatedAt).toLocaleDateString(
                              "vi-VN"
                            )}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Link
                            href={`/editor/${project.id}`}
                            title="Mở Editor"
                            className="rounded-lg p-2 text-slate-500 hover:bg-[#eef2ff] hover:text-[#4f75ff]"
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteProject(project.id, project.name)
                            }
                            title="Xóa dự án"
                            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Tạo dự án website mới
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Đặt tên và chọn mẫu khởi đầu phù hợp để mở Visual Editor.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void createProject(quickTitle, selectedTemplate);
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Tên website
                </label>
                <input
                  type="text"
                  required
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="VD: Studio Chụp Ảnh, Shop Thời Trang..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#4f75ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Mẫu khởi đầu
                </label>
                <select
                  value={selectedTemplate}
                  onChange={(e) =>
                    setSelectedTemplate(e.target.value as TemplateKey)
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#4f75ff] focus:outline-none"
                >
                  {STARTER_TEMPLATES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <p className="text-xs font-medium text-red-600">{error}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="rounded-xl bg-[#4f75ff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3d64f5] disabled:opacity-60"
                >
                  {isCreating ? "Đang tạo..." : "Tạo & Mở Editor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

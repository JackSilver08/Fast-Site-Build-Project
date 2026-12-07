"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/dist/index.css";
import { puckConfig } from "@builder/registry";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import {
  canLeaveEditorWithoutWarning,
  type EditorSaveStatus,
} from "@/lib/studio-helpers";
import { JetBBrandMark } from "./JetBBrandMark";

interface BuilderWorkspaceProps {
  projectId: string;
  projectName: string;
  documentId: string;
  initialData: Data;
}

export function BuilderWorkspace({
  projectId,
  projectName,
  documentId,
  initialData,
}: BuilderWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<Data>(initialData);
  const [title, setTitle] = useState(projectName);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(projectName);
  const [renameError, setRenameError] = useState<string | null>(null);

  const [saveStatus, setSaveStatus] = useState<EditorSaveStatus>("saved");
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showUnsavedLeaveGuard, setShowUnsavedLeaveGuard] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const renamePromiseRef = useRef<Promise<boolean> | null>(null);

  const latestDataRef = useRef<Data>(initialData);
  const lastSavedJsonRef = useRef<string>(JSON.stringify(initialData));
  const isDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const saveStatusRef = useRef<EditorSaveStatus>("saved");
  const queuedSaveRef = useRef(false);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateSaveStatus = useCallback((next: EditorSaveStatus) => {
    saveStatusRef.current = next;
    setSaveStatus(next);
  }, []);

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (maxWaitTimerRef.current) {
      clearTimeout(maxWaitTimerRef.current);
      maxWaitTimerRef.current = null;
    }
  }, []);

  const persistDocument = useCallback(
    async (options?: {
      keepalive?: boolean;
      note?: string;
    }): Promise<boolean> => {
      clearTimers();

      const currentJson = JSON.stringify(latestDataRef.current);
      if (currentJson === lastSavedJsonRef.current && !isSavingRef.current) {
        isDirtyRef.current = false;
        setSaveErrorMessage(null);
        updateSaveStatus("saved");
        return true;
      }

      if (isSavingRef.current && !options?.keepalive) {
        queuedSaveRef.current = true;
        if (inFlightSaveRef.current) {
          return inFlightSaveRef.current;
        }
        return false;
      }

      const snapshotData = latestDataRef.current;
      const snapshotJson = currentJson;

      isSavingRef.current = true;
      setSaveErrorMessage(null);
      updateSaveStatus("saving");

      const runSave = (async (): Promise<boolean> => {
        let succeeded = false;
        try {
          const res = await fetch(`/api/v1/documents/${documentId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            keepalive: options?.keepalive ?? false,
            body: JSON.stringify({
              dataJson: snapshotData as unknown as Record<string, unknown>,
              note: options?.note ?? "Autosave",
            }),
          });

          if (!res.ok) {
            const payload = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            setSaveErrorMessage(
              payload.error ?? "Máy chủ không thể lưu tài liệu."
            );
            updateSaveStatus("error");
            isDirtyRef.current = true;
            return false;
          }

          lastSavedJsonRef.current = snapshotJson;
          setLastSavedAt(new Date());
          setSaveErrorMessage(null);

          if (JSON.stringify(latestDataRef.current) === snapshotJson) {
            isDirtyRef.current = false;
            updateSaveStatus("saved");
            setShowUnsavedLeaveGuard(false);
            succeeded = true;
          } else {
            isDirtyRef.current = true;
            queuedSaveRef.current = true;
            succeeded = false;
          }
          return succeeded;
        } catch {
          setSaveErrorMessage("Mất kết nối tới máy chủ khi lưu.");
          updateSaveStatus("error");
          isDirtyRef.current = true;
          return false;
        } finally {
          isSavingRef.current = false;
          inFlightSaveRef.current = null;
          if (queuedSaveRef.current) {
            queuedSaveRef.current = false;
            void persistDocument();
          }
        }
      })();

      inFlightSaveRef.current = runSave;
      return runSave;
    },
    [clearTimers, documentId, updateSaveStatus]
  );

  const handleEditorChange = useCallback(
    (nextData: Data) => {
      setData(nextData);
      latestDataRef.current = nextData;

      const nextJson = JSON.stringify(nextData);
      if (nextJson === lastSavedJsonRef.current) {
        isDirtyRef.current = false;
        clearTimers();
        setSaveErrorMessage(null);
        updateSaveStatus("saved");
        return;
      }

      isDirtyRef.current = true;
      if (!isSavingRef.current) {
        updateSaveStatus("unsaved");
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void persistDocument();
      }, 500);

      if (!maxWaitTimerRef.current) {
        maxWaitTimerRef.current = setTimeout(() => {
          void persistDocument();
        }, 2000);
      }
    },
    [clearTimers, persistDocument, updateSaveStatus]
  );

  useEffect(() => {
    const flushOnBackground = () => {
      if (isDirtyRef.current) {
        void persistDocument({ keepalive: true, note: "Auto-flush on exit" });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushOnBackground();
      }
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const safe = canLeaveEditorWithoutWarning(
        isDirtyRef.current,
        isSavingRef.current,
        saveStatusRef.current
      );
      if (!safe) {
        flushOnBackground();
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("pagehide", flushOnBackground);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flushOnBackground);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clearTimers();
    };
  }, [clearTimers, persistDocument]);

  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  function startEditingTitle() {
    setRenameError(null);
    setDraftTitle(title);
    setIsEditingTitle(true);
  }

  function commitRename(nextRaw?: string): Promise<boolean> {
    const candidate = (nextRaw ?? draftTitle).trim();
    setIsEditingTitle(false);

    if (!candidate) {
      setDraftTitle(title);
      setRenameError("Tên dự án không được để trống.");
      return Promise.resolve(false);
    }

    if (candidate === title) {
      setDraftTitle(title);
      return Promise.resolve(true);
    }

    const previousTitle = title;
    setRenameError(null);
    setTitle(candidate);
    setDraftTitle(candidate);

    const reqPromise = fetch(`/api/v1/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ name: candidate }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setTitle(previousTitle);
          setDraftTitle(previousTitle);
          setRenameError(
            payload.error ?? "Không thể đổi tên dự án. Tên cũ đã được khôi phục."
          );
          return false;
        }
        return true;
      })
      .catch(() => {
        setTitle(previousTitle);
        setDraftTitle(previousTitle);
        setRenameError("Lỗi kết nối khi đổi tên dự án. Vui lòng thử lại.");
        return false;
      });

    renamePromiseRef.current = reqPromise;
    return reqPromise;
  }

  async function flushAllPendingChanges(): Promise<boolean> {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (inFlightSaveRef.current) {
        const inFlightOk = await inFlightSaveRef.current;
        if (!inFlightOk && saveStatusRef.current === "error") {
          return false;
        }
      }
      if (!isDirtyRef.current && saveStatusRef.current !== "error") {
        return true;
      }
      const saved = await persistDocument({ note: "Flush before exit" });
      if (!saved) {
        return false;
      }
    }
    return canLeaveEditorWithoutWarning(
      isDirtyRef.current,
      isSavingRef.current,
      saveStatusRef.current
    );
  }

  async function handleGoHome(forceDiscard = false) {
    if (isLeaving) return;
    if (forceDiscard) {
      clearTimers();
      isDirtyRef.current = false;
      setShowUnsavedLeaveGuard(false);
      router.push("/");
      router.refresh();
      return;
    }

    setIsLeaving(true);
    try {
      let renameOk = true;
      if (isEditingTitle) {
        renameOk = await commitRename();
      } else if (renamePromiseRef.current) {
        renameOk = await renamePromiseRef.current;
      }

      const docsSaved = await flushAllPendingChanges();
      const safeToLeave =
        renameOk &&
        docsSaved &&
        canLeaveEditorWithoutWarning(
          isDirtyRef.current,
          isSavingRef.current,
          saveStatusRef.current
        );

      if (!safeToLeave) {
        setShowUnsavedLeaveGuard(true);
        return;
      }

      setShowUnsavedLeaveGuard(false);
      router.push("/");
      router.refresh();
    } finally {
      setIsLeaving(false);
    }
  }

  const formattedSavedTime = lastSavedAt
    ? lastSavedAt.toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  return (
    <div className="jetb-studio-shell flex h-screen w-screen flex-col overflow-hidden bg-[var(--jetb-bg)]">
      {/* Unified JetB Studio Editor Topbar */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--jetb-border)] bg-[#0a1426] px-3 text-sm text-slate-200 sm:px-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-72 bg-[radial-gradient(ellipse_at_top_right,rgba(29,216,200,0.12),transparent_70%)]"
        />

        {/* Left: Brand, Home, Editable Project Title */}
        <div className="relative z-10 flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            disabled={isLeaving}
            onClick={() => void handleGoHome(false)}
            aria-label="JetB Studio — Về trang chủ"
            className="hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-60 md:inline-flex"
          >
            <JetBBrandMark />
          </button>

          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-[var(--jetb-border)] md:inline-block"
          />

          <button
            type="button"
            disabled={isLeaving}
            onClick={() => void handleGoHome(false)}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--jetb-border)] bg-[#102038] px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-[var(--jetb-border-strong)] hover:bg-[#162b4a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-60"
          >
            {isLeaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#84abff]" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5 text-[#84abff]" />
            )}
            <span className="hidden sm:inline">
              {isLeaving ? "Đang lưu..." : "Về Trang chủ"}
            </span>
          </button>

          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={draftTitle}
              maxLength={100}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={() => void commitRename()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void commitRename();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setDraftTitle(title);
                  setIsEditingTitle(false);
                }
              }}
              aria-label="Tên dự án"
              className="w-40 rounded-lg border border-[var(--jetb-border-active)] bg-[#091324] px-2.5 py-1 text-sm font-semibold text-white focus:outline-none sm:w-64"
            />
          ) : (
            <button
              type="button"
              onClick={startEditingTitle}
              title="Bấm để đổi tên dự án"
              className="group inline-flex min-w-0 max-w-[180px] items-center gap-1.5 rounded-lg px-2 py-1 text-left text-sm font-semibold text-white transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] sm:max-w-xs"
            >
              <span className="truncate">{title}</span>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--jetb-text-muted)] opacity-70 transition group-hover:opacity-100" />
            </button>
          )}
        </div>

        {/* Right: Explicit Save Status + AI Panel Toggle */}
        <div className="relative z-10 flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-1.5"
          >
            {saveStatus === "saving" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7da3ff]/30 bg-[#4f75ff]/12 px-2.5 py-1 text-xs font-medium text-sky-100">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#84abff]" />
                <span>Đang lưu...</span>
              </span>
            )}

            {saveStatus === "saved" && (
              <span
                title={
                  formattedSavedTime
                    ? `Đã lưu lúc ${formattedSavedTime}`
                    : "Tất cả thay đổi đã được lưu"
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Đã lưu</span>
              </span>
            )}

            {saveStatus === "unsaved" && (
              <button
                type="button"
                onClick={() => void persistDocument({ note: "Manual save" })}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
              >
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                <span>Chưa lưu</span>
              </button>
            )}

            {saveStatus === "error" && (
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/12 px-2.5 py-1 text-xs font-semibold text-red-200">
                  <AlertCircle className="h-3.5 w-3.5 text-red-300" />
                  <span>Lưu thất bại</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    isDirtyRef.current = true;
                    void persistDocument({ note: "Retry save" });
                  }}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                >
                  <RefreshCw className="h-3 w-3" />
                  Thử lại
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-expanded={showAiPanel}
            onClick={() => setShowAiPanel((prev) => !prev)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] ${
              showAiPanel
                ? "border-[var(--jetb-border-active)] bg-[var(--jetb-accent-soft)] text-white"
                : "border-[var(--jetb-border)] bg-[#102038] text-slate-200 hover:border-[var(--jetb-border-strong)] hover:text-white"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#84abff]" />
            <span className="hidden sm:inline">Trợ lý AI</span>
          </button>
        </div>
      </header>

      {/* Inline Rename Error Banner */}
      {renameError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-red-400/30 bg-red-950/80 px-4 py-2 text-xs font-medium text-red-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {renameError}
          </span>
          <button
            type="button"
            onClick={() => setRenameError(null)}
            aria-label="Đóng thông báo lỗi đổi tên"
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Unsaved-Change Leave Protection Banner */}
      {showUnsavedLeaveGuard && (
        <div
          role="alertdialog"
          aria-label="Cảnh báo thay đổi chưa được lưu"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/35 bg-[#1b1620] px-4 py-2.5 text-xs text-amber-100"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <strong>Chưa thể rời trang:</strong>{" "}
              {saveErrorMessage ??
                "Một số thay đổi mới nhất chưa được lưu lên máy chủ."}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isLeaving}
              onClick={() => void handleGoHome(false)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[var(--jetb-accent)] px-3 py-1 font-semibold text-white hover:bg-[var(--jetb-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)] disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lưu &amp; Về Trang chủ
            </button>
            <button
              type="button"
              onClick={() => setShowUnsavedLeaveGuard(false)}
              className="min-h-[32px] rounded-lg border border-white/20 px-3 py-1 font-medium text-slate-200 hover:bg-white/10"
            >
              Ở lại chỉnh sửa
            </button>
            <button
              type="button"
              onClick={() => void handleGoHome(true)}
              className="min-h-[32px] rounded-lg border border-red-400/35 px-3 py-1 font-medium text-red-200 hover:bg-red-500/15"
            >
              Rời đi không lưu
            </button>
          </div>
        </div>
      )}

      {/* Main Editor Body: Scoped JetB Dark Chrome + Neutral Bright Puck Canvas */}
      <div className="relative flex min-h-0 flex-1">
        <div className="jetb-puck-shell min-w-0 flex-1 overflow-hidden">
          <Puck
            config={puckConfig}
            data={data}
            headerTitle=""
            iframe={{
              enabled: true,
              waitForStyles: false,
              syncHostStyles: true,
            }}
            onChange={handleEditorChange}
            overrides={{
              headerActions: () => <></>,
            }}
          />
        </div>

        {/* Honest AI Assistant Status Drawer (collapsed by default) */}
        {showAiPanel && (
          <aside
            aria-label="Trợ lý AI"
            className="absolute inset-y-0 right-0 z-30 flex w-72 shrink-0 flex-col border-l border-[var(--jetb-border)] bg-[#0c172a] text-slate-100 shadow-2xl md:static md:w-80 md:shadow-none"
          >
            <div className="flex items-center justify-between border-b border-[var(--jetb-border)] px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#84abff]" />
                <span className="text-xs font-semibold tracking-wide text-slate-100">
                  Trợ lý AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAiPanel(false)}
                aria-label="Đóng bảng Trợ lý AI"
                className="rounded-lg p-1 text-[var(--jetb-text-muted)] transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="rounded-2xl border border-[var(--jetb-border)] bg-[#091324] p-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  Chưa khả dụng
                </span>
                <h2 className="mt-3 text-sm font-semibold text-white">
                  Trợ lý AI trong Editor đang được phát triển
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--jetb-text-secondary)]">
                  Tính năng chỉnh sửa trang bằng hội thoại AI chưa được kết nối
                  ở phiên bản hiện tại. Bạn có thể kéo thả thành phần và chỉnh
                  sửa nội dung trực tiếp trên khung thiết kế bên cạnh.
                </p>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

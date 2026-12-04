"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/dist/index.css";
import { puckConfig } from "@builder/registry";
import { AlertCircle, ArrowLeft, Pencil, Sparkles } from "lucide-react";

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
  const [saveError, setSaveError] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(true);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const renamePromiseRef = useRef<Promise<void> | null>(null);

  const latestDataRef = useRef<Data>(initialData);
  const lastSavedJsonRef = useRef<string>(JSON.stringify(initialData));
  const isDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const queuedSaveRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    async (options?: { keepalive?: boolean; note?: string }) => {
      clearTimers();

      if (!isDirtyRef.current) {
        return;
      }

      if (isSavingRef.current && !options?.keepalive) {
        queuedSaveRef.current = true;
        return;
      }

      const snapshotData = latestDataRef.current;
      const snapshotJson = JSON.stringify(snapshotData);
      if (snapshotJson === lastSavedJsonRef.current) {
        isDirtyRef.current = false;
        setSaveError(false);
        return;
      }

      isSavingRef.current = true;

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
          setSaveError(true);
          return;
        }

        lastSavedJsonRef.current = snapshotJson;
        setSaveError(false);

        if (JSON.stringify(latestDataRef.current) === snapshotJson) {
          isDirtyRef.current = false;
        } else {
          queuedSaveRef.current = true;
        }
      } catch {
        setSaveError(true);
      } finally {
        isSavingRef.current = false;
        if (queuedSaveRef.current) {
          queuedSaveRef.current = false;
          void persistDocument();
        }
      }
    },
    [clearTimers, documentId]
  );

  const handleEditorChange = useCallback(
    (nextData: Data) => {
      setData(nextData);
      latestDataRef.current = nextData;

      const nextJson = JSON.stringify(nextData);
      if (nextJson === lastSavedJsonRef.current) {
        isDirtyRef.current = false;
        clearTimers();
        setSaveError(false);
        return;
      }

      isDirtyRef.current = true;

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
    [clearTimers, persistDocument]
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

    window.addEventListener("pagehide", flushOnBackground);
    window.addEventListener("beforeunload", flushOnBackground);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flushOnBackground);
      window.removeEventListener("beforeunload", flushOnBackground);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushOnBackground();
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
    setDraftTitle(title);
    setIsEditingTitle(true);
  }

  function commitRename(nextRaw?: string) {
    const candidate = (nextRaw ?? draftTitle).trim();
    setIsEditingTitle(false);

    if (!candidate || candidate === title) {
      setDraftTitle(title);
      return;
    }

    const previousTitle = title;
    setTitle(candidate);
    setDraftTitle(candidate);

    const reqPromise = fetch(`/api/v1/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ name: candidate }),
    })
      .then((res) => {
        if (!res.ok) {
          setTitle(previousTitle);
        }
      })
      .catch(() => {
        setTitle(previousTitle);
      });

    renamePromiseRef.current = reqPromise;
  }

  async function handleGoHome() {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      if (isEditingTitle) {
        commitRename();
      }
      if (renamePromiseRef.current) {
        await renamePromiseRef.current;
      }
      if (isDirtyRef.current || isSavingRef.current) {
        await persistDocument({ note: "Flush before exit" });
      }
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-4 text-sm text-slate-200">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            disabled={isLeaving}
            onClick={() => void handleGoHome()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-60"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Trang chủ
          </button>

          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={draftTitle}
              maxLength={100}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={() => commitRename()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitRename();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setDraftTitle(title);
                  setIsEditingTitle(false);
                }
              }}
              aria-label="Tên dự án"
              className="w-56 rounded-md border border-[#4f75ff] bg-slate-800 px-2.5 py-1 text-sm font-semibold text-white outline-none sm:w-72"
            />
          ) : (
            <button
              type="button"
              onClick={startEditingTitle}
              title="Click để đổi tên dự án"
              className="group inline-flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-left font-semibold text-white transition hover:bg-slate-800"
            >
              <span className="truncate">{title}</span>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100" />
            </button>
          )}

          <span className="hidden rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400 sm:inline-block">
            {projectId.slice(0, 8)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {saveError && (
            <button
              type="button"
              onClick={() => {
                isDirtyRef.current = true;
                void persistDocument({ note: "Retry save" });
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-400 hover:bg-red-500/20"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              Lỗi lưu — Thử lại
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAiPanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#4f75ff]" />
            {showAiPanel ? "Ẩn AI Assistant" : "Mở AI Assistant"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 overflow-hidden">
          <Puck
            config={puckConfig}
            data={data}
            headerTitle={title}
            iframe={{ enabled: true, waitForStyles: false, syncHostStyles: true }}
            onChange={handleEditorChange}
            overrides={{
              headerActions: () => <></>,
            }}
          />
        </div>

        {showAiPanel && (
          <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900 text-slate-100">
            <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              AI Assistant & Build Timeline
            </div>
            <div className="flex-1 overflow-y-auto p-4 text-sm text-slate-300">
              <p className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs leading-relaxed">
                Khung gắn Assistant-UI, Website Plan Approval và Swarm Cursor
                Timeline (sẽ kết nối hoàn chỉnh ở Phase 4–6).
              </p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

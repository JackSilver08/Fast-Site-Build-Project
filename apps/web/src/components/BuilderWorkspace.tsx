"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Puck, type Data, type PuckAction } from "@puckeditor/core";
import "@puckeditor/core/dist/index.css";
import {
  DEFAULT_THEME_TOKENS,
  extractFlowTargetsFromDocument,
  GOOGLE_FONT_OPTIONS,
  PuckRender,
  puckConfig,
  setFlowEditorContext,
  type CanonicalPuckData,
  type PreviewRuntimeHandlers,
  type ThemeTokens,
} from "@builder/registry/puck";
import { FloatingComponentOverlay } from "@/components/editor/FloatingToolbar";
import { GroupedInspector } from "@/components/editor/GroupedInspector";
import { CanvasMarqueeSelection } from "@/components/editor/CanvasMarqueeSelection";
import { createCanvaPlugins } from "@/components/editor/CanvaLeftRail";
import { BsIcon } from "@/components/editor/bs-icons";
import {
  CanvasOverlayContext,
  useCanvasOverlay,
} from "@/components/editor/CanvasOverlayState";

export interface WorkspacePageItem {
  id: string;
  route: string;
  title: string;
  isHome: boolean;
  documentId: string;
  version: number;
  dataJson: Data;
}

interface BuilderWorkspaceProps {
  projectId: string;
  projectName: string;
  initialTheme?: Partial<ThemeTokens>;
  initialPages: WorkspacePageItem[];
}

const PUCK_IFRAME_CONFIG = {
  enabled: true,
  waitForStyles: false,
  syncHostStyles: true,
} as const;

// Rollout switch: keep the legacy Puck overlay available for an immediate,
// configuration-only rollback while Canvas Engine V2 is being adopted.
const CANVAS_ENGINE_V2_ENABLED = process.env.NEXT_PUBLIC_CANVAS_ENGINE_V2 !== "false";

const GOOGLE_FONTS_HREF = `https://fonts.googleapis.com/css2?${GOOGLE_FONT_OPTIONS.map(
  (f) => `family=${encodeURIComponent(f.value).replace(/%20/g, "+")}:wght@400;500;600;700;800`
).join("&")}&display=swap`;

const WorkspaceThemeContext = createContext<ThemeTokens>(DEFAULT_THEME_TOKENS);

function IframeThemeSync({
  document: iframeDoc,
  children,
}: {
  document?: Document;
  children: ReactNode;
}) {
  const theme = useContext(WorkspaceThemeContext);
  const { showGrid, libraryDragType, setLibraryDragType } = useCanvasOverlay();

  useEffect(() => {
    const doc = iframeDoc;
    if (!doc?.head) return;

    const fontLinkId = "canva-builder-google-fonts";
    if (!doc.getElementById(fontLinkId)) {
      const link = doc.createElement("link");
      link.id = fontLinkId;
      link.rel = "stylesheet";
      link.href = GOOGLE_FONTS_HREF;
      doc.head.appendChild(link);
    }

    const themeStyleId = "canva-builder-theme-tokens";
    let styleEl = doc.getElementById(themeStyleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = doc.createElement("style");
      styleEl.id = themeStyleId;
      doc.head.appendChild(styleEl);
    }

    const gridRules = showGrid
      ? `
      [data-freeform-frame], .canva-freeform-slot {
        background-image: linear-gradient(to right, rgba(99, 102, 241, 0.14) 1px, transparent 1px),
                          linear-gradient(to bottom, rgba(99, 102, 241, 0.14) 1px, transparent 1px) !important;
        background-size: 20px 20px !important;
      }`
      : "";

    styleEl.textContent = `
      :root {
        --primary-color: ${theme.primaryColor};
        --bg-color: ${theme.backgroundColor};
        --text-color: ${theme.textColor};
        --font-family: ${JSON.stringify(theme.fontFamily)}, system-ui, sans-serif;
        --radius: ${theme.borderRadius};
      }
      html {
        overflow-x: hidden !important;
        scrollbar-gutter: stable;
      }
      body {
        font-family: ${JSON.stringify(theme.fontFamily)}, system-ui, sans-serif;
        background-color: ${theme.backgroundColor};
        color: ${theme.textColor};
        overflow-x: hidden !important;
      }
      #frame-root {
        position: relative;
        padding-bottom: 64px;
      }
      .canva-freeform-slot { position: relative; isolation: isolate; }
      ${gridRules}
    `;
  }, [iframeDoc, theme, showGrid]);

  useEffect(() => {
    const doc = iframeDoc;
    const root = doc?.getElementById("frame-root");
    if (!doc || !root) return;
    const onDragOver = (event: DragEvent) => {
      if (!libraryDragType) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const onDrop = (event: DragEvent) => {
      if (!libraryDragType) return;
      event.preventDefault();
      doc.defaultView?.parent?.dispatchEvent(new CustomEvent("canva-library-drop", {
        detail: {
          type: libraryDragType,
          clientX: event.clientX,
          clientY: event.clientY,
        },
      }));
      setLibraryDragType(null);
    };
    root.addEventListener("dragover", onDragOver);
    root.addEventListener("drop", onDrop);
    return () => {
      root.removeEventListener("dragover", onDragOver);
      root.removeEventListener("drop", onDrop);
    };
  }, [iframeDoc, libraryDragType, setLibraryDragType]);

  return <>{children}</>;
}

interface CodePreviewBundle {
  htmlFiles: Array<{
    route: string;
    title: string;
    filePath: string;
    html: string;
  }>;
  css: string;
  js: string;
}

interface ToastItem {
  id: string;
  message: string;
  variant: "info" | "success" | "error";
}

export function BuilderWorkspace({
  projectId,
  projectName,
  initialTheme,
  initialPages,
}: BuilderWorkspaceProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<ThemeTokens>(() => ({
    ...DEFAULT_THEME_TOKENS,
    ...(initialTheme ?? {}),
  }));
  const themeSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestThemeRef = useRef<ThemeTokens>(theme);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const fontLinkId = "canva-host-google-fonts";
    if (!document.getElementById(fontLinkId)) {
      const link = document.createElement("link");
      link.id = fontLinkId;
      link.rel = "stylesheet";
      link.href = GOOGLE_FONTS_HREF;
      document.head.appendChild(link);
    }
  }, []);

  const persistThemeNow = useCallback(
    async (targetTheme: ThemeTokens, keepalive = false) => {
      try {
        await fetch(`/api/v1/projects/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          keepalive,
          body: JSON.stringify({ themeJson: targetTheme }),
        });
      } catch {
        // Silent retry happens on next theme change
      }
    },
    [projectId]
  );

  const handleUpdateTheme = useCallback(
    (nextTheme: ThemeTokens) => {
      setTheme(nextTheme);
      latestThemeRef.current = nextTheme;
      if (themeSaveTimerRef.current) {
        clearTimeout(themeSaveTimerRef.current);
      }
      themeSaveTimerRef.current = setTimeout(() => {
        void persistThemeNow(latestThemeRef.current);
      }, 450);
    },
    [persistThemeNow]
  );

  useEffect(() => {
    return () => {
      if (themeSaveTimerRef.current) {
        clearTimeout(themeSaveTimerRef.current);
      }
    };
  }, []);

  const canvaPlugins = useMemo(
    () =>
      createCanvaPlugins({
        projectId,
        theme,
        onChangeTheme: handleUpdateTheme,
      }),
    [projectId, theme, handleUpdateTheme]
  );

  const puckOverrides = useMemo(
    () => ({
      headerActions: () => <></>,
      fields: ({
        children,
        fields,
        itemSelector,
        isLoading,
      }: {
        children: ReactNode;
        fields: Partial<Record<string, ReactNode>>;
        itemSelector?: { index: number; zone?: string } | null;
        isLoading: boolean;
      }) => (
        <GroupedInspector
          fields={fields}
          itemSelector={itemSelector}
          isLoading={isLoading}
        >
          {children}
        </GroupedInspector>
      ),
      componentOverlay: (overlayProps: {
        children: ReactNode;
        hover: boolean;
        isSelected: boolean;
        componentId: string;
        componentType: string;
      }) => CANVAS_ENGINE_V2_ENABLED
        ? <FloatingComponentOverlay {...overlayProps} />
        : <>{overlayProps.children}</>,
      iframe: ({
        children,
        document: iframeDoc,
      }: {
        children: ReactNode;
        document?: Document;
      }) => (
        <IframeThemeSync document={iframeDoc}>
          {children}
          {CANVAS_ENGINE_V2_ENABLED && <CanvasMarqueeSelection />}
        </IframeThemeSync>
      ),
    }),
    []
  );
  const [pagesList, setPagesList] = useState<WorkspacePageItem[]>(initialPages);
  const homePage =
    initialPages.find((p) => p.isHome) ?? initialPages[0]!;

  const [activePageId, setActivePageId] = useState<string>(homePage.id);
  const activePage =
    pagesList.find((p) => p.id === activePageId) ?? pagesList[0]!;

  const [data, setData] = useState<Data>(activePage.dataJson);
  const [title, setTitle] = useState(projectName);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(projectName);
  const [saveError, setSaveError] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const [viewMode, setViewMode] = useState<"edit" | "preview" | "code">("edit");
  const [previewViewport, setPreviewViewport] = useState<
    "desktop" | "tablet" | "mobile"
  >("desktop");
  const [previewRoute, setPreviewRoute] = useState<string>(activePage.route);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);

  const [showNewPageModal, setShowNewPageModal] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageRoute, setNewPageRoute] = useState("/");
  const [pageError, setPageError] = useState<string | null>(null);
  const [isCreatingPage, setIsCreatingPage] = useState(false);

  const [codeBundle, setCodeBundle] = useState<CodePreviewBundle | null>(null);
  const [isLoadingCode, setIsLoadingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [selectedCodeTab, setSelectedCodeTab] = useState<string>("index.html");
  const [copiedTab, setCopiedTab] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [croppingId, setCroppingId] = useState<string | null>(null);
  const [selectedLayerIds, setSelectedLayerIds] = useState<string[]>([]);
  const [libraryDragType, setLibraryDragType] = useState<string | null>(null);

  const canvasOverlayValue = useMemo(
    () => ({
      snapEnabled,
      setSnapEnabled,
      showGrid,
      setShowGrid,
      croppingId,
      setCroppingId,
      selectedLayerIds,
      setSelectedLayerIds,
      libraryDragType,
      setLibraryDragType,
    }),
    [snapEnabled, showGrid, croppingId, selectedLayerIds, libraryDragType]
  );

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const renamePromiseRef = useRef<Promise<void> | null>(null);

  const activeDocIdRef = useRef<string>(activePage.documentId);
  const latestDataRef = useRef<Data>(activePage.dataJson);
  const lastSavedJsonRef = useRef<string>(JSON.stringify(activePage.dataJson));
  const isDirtyRef = useRef(false);
  const transientPuckActionRef = useRef(false);
  const isSavingRef = useRef(false);
  const queuedSaveRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flowSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncFlowContextNow = useCallback(
    (targetData: Data, pages: WorkspacePageItem[]) => {
      const { targets, modals } = extractFlowTargetsFromDocument(
        targetData as unknown as CanonicalPuckData
      );
      setFlowEditorContext({
        pages: pages.map((p) => ({
          id: p.id,
          route: p.route,
          title: p.title,
        })),
        targets,
        modals,
      });
    },
    []
  );

  const pushToast = useCallback(
    (message: string, variant: "info" | "success" | "error" = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    },
    []
  );

  // Initial sync & page-list sync without running per keystroke
  useEffect(() => {
    syncFlowContextNow(latestDataRef.current, pagesList);
  }, [activePageId, pagesList, syncFlowContextNow]);

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (maxWaitTimerRef.current) {
      clearTimeout(maxWaitTimerRef.current);
      maxWaitTimerRef.current = null;
    }
    if (flowSyncTimerRef.current) {
      clearTimeout(flowSyncTimerRef.current);
      flowSyncTimerRef.current = null;
    }
  }, []);

  const persistDocument = useCallback(
    async (options?: {
      keepalive?: boolean;
      note?: string;
      targetDocumentId?: string;
      targetData?: Data;
    }) => {
      clearTimers();

      if (!isDirtyRef.current && !options?.targetData) {
        return;
      }

      if (isSavingRef.current && !options?.keepalive) {
        queuedSaveRef.current = true;
        return;
      }

      const docId = options?.targetDocumentId ?? activeDocIdRef.current;
      const snapshotData = options?.targetData ?? latestDataRef.current;
      const snapshotJson = JSON.stringify(snapshotData);

      if (
        !options?.targetData &&
        snapshotJson === lastSavedJsonRef.current
      ) {
        isDirtyRef.current = false;
        setSaveError(false);
        return;
      }

      isSavingRef.current = true;

      try {
        const res = await fetch(`/api/v1/documents/${docId}`, {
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

        if (docId === activeDocIdRef.current) {
          lastSavedJsonRef.current = snapshotJson;
          if (JSON.stringify(latestDataRef.current) === snapshotJson) {
            isDirtyRef.current = false;
          } else {
            queuedSaveRef.current = true;
          }
        }
        setSaveError(false);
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
    [clearTimers]
  );

  const pagesListRef = useRef(pagesList);
  pagesListRef.current = pagesList;

  const syncSnapshotToReact = useCallback(() => {
    const latest = latestDataRef.current;
    setData(latest);
    setPagesList((prev) =>
      prev.map((p) =>
        p.id === activePageId ? { ...p, dataJson: latest } : p
      )
    );
    syncFlowContextNow(latest, pagesListRef.current);
  }, [activePageId, syncFlowContextNow]);

  const handleEditorChange = useCallback(
    (nextData: Data) => {
      latestDataRef.current = nextData;
      const isTransient = transientPuckActionRef.current;
      transientPuckActionRef.current = false;
      if (isTransient) return;
      isDirtyRef.current = true;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void persistDocument();
      }, 650);

      if (!maxWaitTimerRef.current) {
        maxWaitTimerRef.current = setTimeout(() => {
          void persistDocument();
        }, 2500);
      }

      if (flowSyncTimerRef.current) {
        clearTimeout(flowSyncTimerRef.current);
      }
      flowSyncTimerRef.current = setTimeout(() => {
        syncFlowContextNow(latestDataRef.current, pagesListRef.current);
      }, 1200);
    },
    [persistDocument, syncFlowContextNow]
  );

  const handlePuckAction = useCallback((action: PuckAction) => {
    transientPuckActionRef.current = action.recordHistory === false;
  }, []);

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

  async function handleSelectPage(nextPageId: string) {
    if (nextPageId === activePageId) return;
    syncSnapshotToReact();
    if (isDirtyRef.current || isSavingRef.current) {
      await persistDocument({ note: "Flush before switching page" });
    }
    const target = pagesListRef.current.find((p) => p.id === nextPageId);
    if (!target) return;

    activeDocIdRef.current = target.documentId;
    latestDataRef.current = target.dataJson;
    lastSavedJsonRef.current = JSON.stringify(target.dataJson);
    isDirtyRef.current = false;

    setActivePageId(target.id);
    setData(target.dataJson);
    setPreviewRoute(target.route);
  }

  async function handleCreatePage(e: React.FormEvent) {
    e.preventDefault();
    setPageError(null);
    setIsCreatingPage(true);

    try {
      const normalizedRoute = newPageRoute.startsWith("/")
        ? newPageRoute
        : `/${newPageRoute}`;
      const res = await fetch(`/api/v1/projects/${projectId}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPageTitle.trim(),
          route: normalizedRoute,
        }),
      });
      const json = (await res.json()) as {
        page?: WorkspacePageItem;
        error?: string;
      };
      if (!res.ok || !json.page) {
        setPageError(json.error ?? "Không thể tạo trang mới");
        return;
      }

      if (isDirtyRef.current || isSavingRef.current) {
        await persistDocument({ note: "Flush before new page" });
      }

      const created = json.page;
      setPagesList((prev) => [...prev, created]);
      activeDocIdRef.current = created.documentId;
      latestDataRef.current = created.dataJson;
      lastSavedJsonRef.current = JSON.stringify(created.dataJson);
      isDirtyRef.current = false;

      setActivePageId(created.id);
      setData(created.dataJson);
      setPreviewRoute(created.route);
      setShowNewPageModal(false);
      setNewPageTitle("");
      setNewPageRoute("/");
    } catch {
      setPageError("Lỗi kết nối khi tạo trang mới");
    } finally {
      setIsCreatingPage(false);
    }
  }

  async function handleDeletePage(page: WorkspacePageItem) {
    if (page.isHome) return;
    if (!window.confirm(`Xóa trang "${page.title}" (${page.route})?`)) return;

    const res = await fetch(
      `/api/v1/projects/${projectId}/pages?pageId=${page.id}`,
      { method: "DELETE" }
    );
    if (!res.ok) return;

    const remaining = pagesList.filter((p) => p.id !== page.id);
    setPagesList(remaining);
    if (activePageId === page.id && remaining[0]) {
      await handleSelectPage(remaining[0].id);
    }
  }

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
        if (!res.ok) setTitle(previousTitle);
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
      if (themeSaveTimerRef.current) {
        clearTimeout(themeSaveTimerRef.current);
        themeSaveTimerRef.current = null;
        await persistThemeNow(latestThemeRef.current, true);
      }
      if (isDirtyRef.current || isSavingRef.current) {
        await persistDocument({ note: "Flush before exit" });
      }
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  async function openCodeView() {
    syncSnapshotToReact();
    setViewMode("code");
    setIsLoadingCode(true);
    setCodeError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/code-preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activeDocumentId: activePage.documentId,
          activeData: latestDataRef.current,
          activeTheme: theme,
        }),
      });
      if (!res.ok) {
        let message = `Lỗi biên dịch (HTTP ${res.status})`;
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson.error) message = errJson.error;
        } catch {
          // ignore non-JSON body
        }
        setCodeError(message);
        return;
      }
      const bundle = (await res.json()) as CodePreviewBundle;
      setCodeBundle(bundle);
      const defaultFile = bundle.htmlFiles[0]?.filePath ?? "index.html";
      setSelectedCodeTab((prev) => {
        if (prev === "css/style.css" || prev === "js/main.js") return prev;
        return bundle.htmlFiles.some((f) => f.filePath === prev)
          ? prev
          : defaultFile;
      });
    } catch (err) {
      setCodeError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối tới máy chủ biên dịch mã nguồn"
      );
    } finally {
      setIsLoadingCode(false);
    }
  }

  async function handleExportZip() {
    if (isExporting) return;
    setExportError(null);
    setIsExporting(true);

    try {
      if (themeSaveTimerRef.current) {
        clearTimeout(themeSaveTimerRef.current);
        themeSaveTimerRef.current = null;
        await persistThemeNow(latestThemeRef.current);
      }
      if (isDirtyRef.current || isSavingRef.current) {
        await persistDocument({ note: "Flush before export" });
      }

      const startRes = await fetch(`/api/v1/projects/${projectId}/exports`, {
        method: "POST",
      });
      const startJson = (await startRes.json()) as {
        exportJob?: { id: string };
        error?: string;
      };
      if (!startRes.ok || !startJson.exportJob) {
        setExportError(startJson.error ?? "Không thể khởi tạo Export ZIP");
        return;
      }

      const jobId = startJson.exportJob.id;
      for (let i = 0; i < 45; i++) {
        await new Promise((r) => setTimeout(r, 800));
        const pollRes = await fetch(
          `/api/v1/projects/${projectId}/exports/${jobId}`
        );
        if (!pollRes.ok) continue;
        const pollJson = (await pollRes.json()) as {
          exportJob: { status: string; errorMessage?: string };
          downloadUrl: string | null;
        };

        if (pollJson.exportJob.status === "COMPLETED" && pollJson.downloadUrl) {
          const link = document.createElement("a");
          link.href = pollJson.downloadUrl;
          link.download = "";
          document.body.appendChild(link);
          link.click();
          link.remove();
          pushToast("Đã đóng gói xong mã nguồn ZIP!", "success");
          return;
        }
        if (pollJson.exportJob.status === "FAILED") {
          setExportError(
            pollJson.exportJob.errorMessage ?? "Export thất bại"
          );
          return;
        }
      }

      setExportError(
        "Export mất quá nhiều thời gian — hãy đảm bảo Worker đang chạy."
      );
    } catch {
      setExportError("Lỗi kết nối khi xuất ZIP");
    } finally {
      setIsExporting(false);
    }
  }

  // Interactive Preview Sandbox handlers
  const previewHandlers: PreviewRuntimeHandlers = useMemo(
    () => ({
      currentRoute: previewRoute,
      onReload: () => {
        if (previewScrollRef.current) {
          previewScrollRef.current.scrollTo({ top: 0, behavior: "instant" });
        }
        setPreviewRefreshKey((k) => k + 1);
        pushToast("Đã tải lại trang trong khung Preview", "info");
      },
      onNavigate: (route) => {
        const target = pagesList.find((p) => p.route === route);
        if (target) {
          setPreviewRoute(target.route);
          if (previewScrollRef.current) {
            previewScrollRef.current.scrollTo({ top: 0, behavior: "instant" });
          }
          pushToast(`Đã chuyển tới trang ${target.title}`, "info");
        } else {
          pushToast(`Không tìm thấy trang có route "${route}"`, "error");
        }
      },
      onShowToast: (msg, variant) => {
        pushToast(msg, variant);
      },
      onOpenModal: (modalId) => {
        const modal = previewScrollRef.current?.querySelector<HTMLElement>(
          `[data-modal-id="${modalId}"]`
        );
        if (modal) {
          modal.classList.remove("hidden");
          modal.setAttribute("data-open", "true");
        }
      },
      onCloseModal: (modalId) => {
        const modal = previewScrollRef.current?.querySelector<HTMLElement>(
          `[data-modal-id="${modalId}"]`
        );
        if (modal) {
          modal.classList.add("hidden");
          modal.removeAttribute("data-open");
        }
      },
    }),
    [pagesList, previewRoute, pushToast]
  );

  // Wire Modal close buttons inside Preview Sandbox
  useEffect(() => {
    if (viewMode !== "preview") return;
    const container = previewScrollRef.current;
    if (!container) return;

    const onContainerClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      const closeBtn = target?.closest<HTMLElement>("[data-modal-close]");
      if (closeBtn) {
        const modalId = closeBtn.getAttribute("data-modal-close");
        if (modalId) previewHandlers.onCloseModal?.(modalId);
      }
    };

    container.addEventListener("click", onContainerClick);
    return () => container.removeEventListener("click", onContainerClick);
  }, [previewHandlers, viewMode, previewRefreshKey]);

  const activePreviewPage =
    pagesList.find((p) => p.route === previewRoute) ?? activePage;

  const activeCodeText = useMemo(() => {
    if (!codeBundle) return "";
    if (selectedCodeTab === "css/style.css") return codeBundle.css;
    if (selectedCodeTab === "js/main.js") return codeBundle.js;
    const found = codeBundle.htmlFiles.find(
      (f) => f.filePath === selectedCodeTab
    );
    return found?.html ?? "";
  }, [codeBundle, selectedCodeTab]);

  return (
    <div className="jetb-studio-shell jetb-puck-shell flex h-screen w-screen flex-col overflow-hidden bg-slate-950">
      {/* Top Builder Header (compact Canva-like toolbar) */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 text-xs text-slate-200">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            disabled={isLeaving}
            onClick={() => void handleGoHome()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-60"
          >
            <BsIcon name="arrow-left" className="h-3.5 w-3.5" />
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
              className="w-40 rounded-md border border-[#4f75ff] bg-slate-800 px-2 py-0.5 text-xs font-semibold text-white outline-none sm:w-56"
            />
          ) : (
            <button
              type="button"
              onClick={startEditingTitle}
              title="Nhấp để đổi tên dự án"
              className="group inline-flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <span className="max-w-[140px] truncate sm:max-w-[200px]">
                {title}
              </span>
              <BsIcon name="pencil" className="h-3 w-3 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100" />
            </button>
          )}

          {/* Multi-Page Switcher */}
          <div className="hidden items-center gap-1 border-l border-slate-700/80 pl-2 md:flex">
            <select
              value={activePage.id}
              onChange={(e) => void handleSelectPage(e.target.value)}
              aria-label="Chọn trang"
              className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 focus:border-[#4f75ff] focus:outline-none"
            >
              {pagesList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.route})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowNewPageModal(true)}
              title="Thêm trang mới"
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <BsIcon name="file-earmark-plus" className="h-3.5 w-3.5" />
              Trang
            </button>
            {!activePage.isHome && (
              <button
                type="button"
                onClick={() => void handleDeletePage(activePage)}
                title="Xóa trang này"
                className="rounded-md p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-400"
              >
                <BsIcon name="trash" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Center/Right: Mode Switcher + Export + AI */}
        <div className="flex items-center gap-1.5">
          {saveError && (
            <button
              type="button"
              onClick={() => {
                isDirtyRef.current = true;
                void persistDocument({ note: "Retry save" });
              }}
              className="inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-400 hover:bg-red-500/20"
            >
              <BsIcon name="exclamation-circle" className="h-3.5 w-3.5" />
              Thử lại
            </button>
          )}

          {viewMode === "edit" && (
            <div className="hidden items-center gap-0.5 rounded-lg border border-slate-700/80 bg-slate-950 p-0.5 text-[11px] sm:flex">
              <button
                type="button"
                onClick={() => setShowGrid((prev) => !prev)}
                title="Bật/tắt lưới căn chỉnh (20px) trong khung tự do"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  showGrid
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <BsIcon name="grid-3x3" className="h-3 w-3" />
                Lưới
              </button>
              <button
                type="button"
                onClick={() => setSnapEnabled((prev) => !prev)}
                title="Bật/tắt đường căn & bắt dính thông minh khi kéo"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  snapEnabled
                    ? "bg-pink-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <BsIcon name="magnet" className="h-3 w-3" />
                Snap
              </button>
            </div>
          )}

          {/* Segmented Mode Switcher: Edit | Preview | Code */}
          <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-950 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode("edit")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                viewMode === "edit"
                  ? "bg-[#4f75ff] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <BsIcon name="pencil" className="h-3 w-3" />
              Thiết kế
            </button>
            <button
              type="button"
              onClick={() => {
                syncSnapshotToReact();
                setPreviewRoute(activePage.route);
                setViewMode("preview");
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                viewMode === "preview"
                  ? "bg-[#4f75ff] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <BsIcon name="eye" className="h-3 w-3" />
              Xem trước
            </button>
            <button
              type="button"
              onClick={() => void openCodeView()}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                viewMode === "code"
                  ? "bg-[#4f75ff] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <BsIcon name="code-slash" className="h-3 w-3" />
              Code
            </button>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportZip()}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
          >
            <BsIcon name="download" className="h-3 w-3" />
            {isExporting ? "Đóng gói..." : "Tải ZIP"}
          </button>

          <button
            type="button"
            onClick={() => setShowAiPanel((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
          >
            <BsIcon name="stars" className="h-3 w-3 text-[#4f75ff]" />
            <span className="hidden lg:inline">AI</span>
          </button>
        </div>
      </header>

      {exportError && (
        <div className="flex items-center justify-between bg-red-600 px-4 py-1.5 text-xs font-medium text-white">
          <span>Lỗi Export ZIP: {exportError}</span>
          <button type="button" onClick={() => setExportError(null)}>
            <BsIcon name="x-lg" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Stage */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="builder-puck-stage relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
          {viewMode === "edit" && (
            <WorkspaceThemeContext.Provider value={theme}>
              <CanvasOverlayContext.Provider value={canvasOverlayValue}>
                <Puck
                  key={activePage.documentId}
                  config={puckConfig}
                  data={data}
                  height="100%"
                  headerTitle={`${activePage.title} (${activePage.route})`}
                  plugins={canvaPlugins}
                  iframe={PUCK_IFRAME_CONFIG}
                  onChange={handleEditorChange}
                  onAction={handlePuckAction}
                  overrides={puckOverrides}
                />
              </CanvasOverlayContext.Provider>
            </WorkspaceThemeContext.Provider>
          )}

          {viewMode === "preview" && (
            <div className="flex h-full flex-col bg-slate-900">
              {/* Preview Toolbar */}
              <div className="flex h-11 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-4 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                    Đang xem: {activePreviewPage.title} ({activePreviewPage.route})
                  </span>
                  <button
                    type="button"
                    onClick={() => previewHandlers.onReload?.()}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                      <BsIcon name="arrow-clockwise" className="h-3 w-3" />
                      Tải lại
                    </button>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("desktop")}
                      title="Desktop"
                      className={`rounded p-1 ${
                        previewViewport === "desktop"
                          ? "bg-slate-800 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <BsIcon name="display" className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("tablet")}
                      title="Tablet"
                      className={`rounded p-1 ${
                        previewViewport === "tablet"
                          ? "bg-slate-800 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <BsIcon name="tablet" className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("mobile")}
                      title="Mobile"
                      className={`rounded p-1 ${
                        previewViewport === "mobile"
                          ? "bg-slate-800 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <BsIcon name="phone" className="h-3.5 w-3.5" />
                    </button>
                </div>
              </div>

              {/* Preview Canvas */}
              <div
                ref={previewScrollRef}
                className="relative min-h-0 flex-1 overflow-auto bg-slate-800/70 p-4 sm:p-6"
              >
                <div
                  key={`${activePreviewPage.id}-${previewRefreshKey}`}
                  style={{
                    fontFamily: `${JSON.stringify(theme.fontFamily)}, system-ui, sans-serif`,
                    backgroundColor: theme.backgroundColor,
                    color: theme.textColor,
                  }}
                  className={`mx-auto min-h-full overflow-hidden rounded-xl shadow-2xl transition-all ${
                    previewViewport === "mobile"
                      ? "max-w-[390px]"
                      : previewViewport === "tablet"
                        ? "max-w-[768px]"
                        : "w-full max-w-6xl"
                  }`}
                >
                  <PuckRender
                    config={puckConfig}
                    data={
                      activePreviewPage.id === activePage.id
                        ? data
                        : activePreviewPage.dataJson
                    }
                    metadata={{ previewHandlers }}
                  />
                </div>

                {/* Live Toast Overlay in Preview */}
                {toasts.length > 0 && (
                  <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2">
                    {toasts.map((t) => (
                      <div
                        key={t.id}
                        className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
                          t.variant === "success"
                            ? "bg-emerald-600"
                            : t.variant === "error"
                              ? "bg-red-600"
                              : "bg-blue-600"
                        }`}
                      >
                        {t.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {viewMode === "code" && (
            <div className="flex h-full flex-col bg-slate-950 text-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {codeBundle?.htmlFiles.map((hf) => (
                    <button
                      key={hf.filePath}
                      type="button"
                      onClick={() => setSelectedCodeTab(hf.filePath)}
                      className={`rounded-md px-3 py-1 text-xs font-medium ${
                        selectedCodeTab === hf.filePath
                          ? "bg-[#4f75ff] text-white"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {hf.filePath}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedCodeTab("css/style.css")}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      selectedCodeTab === "css/style.css"
                        ? "bg-[#4f75ff] text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    css/style.css
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCodeTab("js/main.js")}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      selectedCodeTab === "js/main.js"
                        ? "bg-[#4f75ff] text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    js/main.js
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLoadingCode}
                    onClick={() => void openCodeView()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                  >
                      <BsIcon
                        name="arrow-clockwise"
                        className={`h-3.5 w-3.5 ${isLoadingCode ? "animate-spin" : ""}`}
                      />
                      Biên dịch lại
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(activeCodeText);
                        setCopiedTab(true);
                        setTimeout(() => setCopiedTab(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      {copiedTab ? (
                        <>
                          <BsIcon name="check" className="h-3.5 w-3.5 text-emerald-400" />
                          Đã chép
                        </>
                      ) : (
                        <>
                          <BsIcon name="clipboard" className="h-3.5 w-3.5" />
                          Sao chép
                        </>
                      )}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
                {isLoadingCode ? (
                  <div className="text-slate-400">
                    Đang biên dịch mã nguồn HTML / CSS / JavaScript...
                  </div>
                ) : codeError ? (
                  <div className="space-y-3 rounded-xl border border-red-500/40 bg-red-950/40 p-4 text-red-200">
                    <div className="font-semibold">
                      Không thể biên dịch mã nguồn:
                    </div>
                    <pre className="whitespace-pre-wrap break-words text-[11px] text-red-300">
                      {codeError}
                    </pre>
                    <button
                      type="button"
                      onClick={() => void openCodeView()}
                      className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                    >
                      Thử biên dịch lại
                    </button>
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <code>{activeCodeText}</code>
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>

        {showAiPanel && (
          <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900 text-slate-100">
            <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              AI Assistant & Build Timeline
            </div>
            <div className="flex-1 overflow-y-auto p-4 text-sm text-slate-300">
              <p className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs leading-relaxed">
                Khung gắn Assistant-UI, Website Plan Approval và Swarm Cursor
                Timeline (sẽ kết nối hoàn chỉnh ở Phase 4 của lộ trình).
              </p>
            </div>
          </aside>
        )}
      </div>

      {/* Create New Page Modal */}
      {showNewPageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold">Thêm trang mới</h3>
            <p className="mt-1 text-xs text-slate-500">
              Tạo trang con (ví dụ: Giới thiệu, Dịch vụ, Liên hệ) để gắn vào Flow chuyển trang.
            </p>

            <form onSubmit={handleCreatePage} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tên trang
                </label>
                <input
                  type="text"
                  required
                  value={newPageTitle}
                  onChange={(e) => setNewPageTitle(e.target.value)}
                  placeholder="VD: Giới thiệu"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#4f75ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Đường dẫn (Route)
                </label>
                <input
                  type="text"
                  required
                  value={newPageRoute}
                  onChange={(e) => setNewPageRoute(e.target.value)}
                  placeholder="/about"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#4f75ff] focus:outline-none"
                />
              </div>

              {pageError && (
                <p className="text-xs font-medium text-red-600">{pageError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewPageModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isCreatingPage}
                  className="rounded-xl bg-[#4f75ff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3d64f5] disabled:opacity-60"
                >
                  {isCreatingPage ? "Đang tạo..." : "Tạo trang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

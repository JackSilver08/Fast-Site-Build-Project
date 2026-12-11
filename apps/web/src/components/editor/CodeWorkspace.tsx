"use client";

import { useEffect, useMemo, useState } from "react";
import { BsIcon, type BsIconName } from "./bs-icons";

export interface CodeWorkspaceFile {
  path: string;
  content: string;
  kind: "html" | "css" | "javascript";
  title?: string;
}

interface CodeWorkspaceProps {
  files: CodeWorkspaceFile[];
  activePath: string;
  onSelectFile: (path: string) => void;
  loading: boolean;
  error: string | null;
  copied: boolean;
  onRebuild: () => void;
  onCopy: () => void;
  onRetry: () => void;
}

function fileIcon(kind: CodeWorkspaceFile["kind"]): BsIconName {
  if (kind === "css") return "palette";
  if (kind === "javascript") return "code-slash";
  return "file-earmark-text";
}

function folderFor(filePath: string): string {
  const parts = filePath.split("/");
  return parts.length > 1 ? parts.slice(0, -1).join("/") : "";
}

export function CodeWorkspace({
  files,
  activePath,
  onSelectFile,
  loading,
  error,
  copied,
  onRebuild,
  onCopy,
  onRetry,
}: CodeWorkspaceProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    pages: true,
    css: true,
    js: true,
  });
  const [openPaths, setOpenPaths] = useState<string[]>([]);
  const openFiles = openPaths
    .map((path) => files.find((file) => file.path === path))
    .filter((file): file is CodeWorkspaceFile => Boolean(file));
  const activeFile = openFiles.find((file) => file.path === activePath);
  const lines = activeFile?.content.split("\n") ?? [];
  const folders = useMemo(
    () => Array.from(new Set(files.map((file) => folderFor(file.path)).filter(Boolean))).sort(),
    [files],
  );
  const rootFiles = files.filter((file) => !folderFor(file.path));
  const toggleFolder = (folder: string) => {
    setExpandedFolders((current) => ({ ...current, [folder]: !current[folder] }));
  };
  const selectFile = (path: string) => {
    setOpenPaths((current) => current.includes(path) ? current : [...current, path]);
    onSelectFile(path);
  };
  const closeFile = (path: string) => {
    setOpenPaths((current) => {
      const index = current.indexOf(path);
      const next = current.filter((item) => item !== path);
      if (activePath === path) onSelectFile(next[index - 1] ?? next[index] ?? "");
      return next;
    });
  };

  useEffect(() => {
    const available = new Set(files.map((file) => file.path));
    setOpenPaths((current) => current.filter((path) => available.has(path)));
  }, [files]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#080d1b] text-slate-200">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-[#0c1427] px-4 py-2">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <BsIcon name="code-slash" className="h-4 w-4 text-[#7f9cff]" />
          <span className="font-semibold text-white">Mã nguồn</span>
          <span className="hidden text-slate-500 sm:inline">/ website</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={loading} onClick={onRebuild} className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
            <BsIcon name="arrow-clockwise" className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Biên dịch lại
          </button>
          <button type="button" disabled={!activeFile || loading} onClick={onCopy} className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 disabled:opacity-50">
            <BsIcon name={copied ? "check" : "clipboard"} className={`h-3.5 w-3.5 ${copied ? "text-emerald-400" : ""}`} />
            {copied ? "Đã chép" : "Sao chép"}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-[#0b1222] md:flex md:flex-col">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Explorer
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-medium tracking-normal text-slate-500">{files.length} files</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">website</div>
            {rootFiles.map((file) => (
              <FileRow key={file.path} file={file} active={file.path === activePath} depth={0} onSelect={selectFile} />
            ))}
            {folders.map((folder) => {
              const folderFiles = files.filter((file) => folderFor(file.path) === folder);
              const open = expandedFolders[folder] ?? true;
              return (
                <div key={folder}>
                  <button type="button" onClick={() => toggleFolder(folder)} className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-xs text-slate-300 hover:bg-slate-800/70">
                    <BsIcon name={open ? "chevron-down" : "chevron-right"} className="h-3 w-3 text-slate-500" />
                    <BsIcon name={open ? "folder2-open" : "folder"} className="h-3.5 w-3.5 text-sky-400" />
                    <span>{folder}/</span>
                  </button>
                  {open && folderFiles.map((file) => (
                    <FileRow key={file.path} file={file} active={file.path === activePath} depth={1} onSelect={selectFile} />
                  ))}
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-800 px-4 py-3 text-[10px] leading-relaxed text-slate-500">
            Mã được sinh tự động từ thiết kế hiện tại.
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col bg-[#0a1020]">
          <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-800 bg-[#0c1427] px-3 pt-2">
            {openFiles.map((file) => (
              <div key={file.path} className={`group inline-flex shrink-0 items-center rounded-t-md border border-b-0 text-xs ${file.path === activePath ? "border-slate-800 bg-[#0a1020] text-white" : "border-transparent text-slate-500"}`}>
                <button type="button" onClick={() => selectFile(file.path)} className="inline-flex items-center gap-1.5 px-3 py-2 hover:text-slate-300">
                  <BsIcon name={fileIcon(file.kind)} className={`h-3.5 w-3.5 ${file.kind === "css" ? "text-sky-400" : file.kind === "javascript" ? "text-amber-300" : "text-orange-300"}`} />
                  <span>{file.path}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Đóng ${file.path}`}
                  title="Đóng tệp"
                  onClick={() => closeFile(file.path)}
                  className="mr-1 inline-flex h-5 w-5 items-center justify-center rounded text-slate-500 opacity-70 hover:bg-slate-700 hover:text-white group-hover:opacity-100"
                >
                  <BsIcon name="x-lg" className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
            {openFiles.length === 0 && <span className="px-3 py-2 text-xs text-slate-600">Chọn tệp trong Explorer để mở</span>}
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            {loading ? (
              <div className="p-6 text-sm text-slate-400">Đang biên dịch mã nguồn HTML / CSS / JavaScript...</div>
            ) : error ? (
              <div className="m-5 space-y-3 rounded-xl border border-red-500/40 bg-red-950/40 p-4 text-red-200">
                <div className="font-semibold">Không thể biên dịch mã nguồn</div>
                <pre className="whitespace-pre-wrap break-words text-[11px] text-red-300">{error}</pre>
                <button type="button" onClick={onRetry} className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500">Thử biên dịch lại</button>
              </div>
            ) : activeFile ? (
              <div className="flex min-w-max font-mono text-[12px] leading-6">
                <div className="sticky left-0 select-none border-r border-slate-800 bg-[#0c1427] px-3 py-4 text-right text-slate-600">
                  {lines.map((_, index) => <div key={index}>{index + 1}</div>)}
                </div>
                <pre className="m-0 px-5 py-4 text-slate-200"><code>{activeFile.content}</code></pre>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-sm text-slate-500">Chọn một tệp trong Explorer để xem mã nguồn.</div>
            )}
          </div>
          <div className="flex shrink-0 items-center justify-between border-t border-slate-800 bg-[#0c1427] px-4 py-1.5 text-[10px] text-slate-500">
            <span>{activeFile?.path ?? "-"}</span>
            <span>{activeFile ? `${lines.length} dòng` : ""}</span>
          </div>
        </main>
      </div>
    </div>
  );
}

function FileRow({ file, active, depth, onSelect }: { file: CodeWorkspaceFile; active: boolean; depth: number; onSelect: (path: string) => void }) {
  return (
    <button type="button" onClick={() => onSelect(file.path)} className={`flex w-full items-center gap-2 py-1.5 pr-3 text-left text-xs transition ${active ? "bg-[#233b80] text-white" : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"}`} style={{ paddingLeft: `${20 + depth * 18}px` }}>
      <BsIcon name={fileIcon(file.kind)} className={`h-3.5 w-3.5 ${file.kind === "css" ? "text-sky-400" : file.kind === "javascript" ? "text-amber-300" : "text-orange-300"}`} />
      <span className="truncate">{file.path.split("/").at(-1)}</span>
    </button>
  );
}

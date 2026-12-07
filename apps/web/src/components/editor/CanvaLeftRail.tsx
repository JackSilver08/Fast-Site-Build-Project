"use client";

import { useEffect, useRef, useState } from "react";
import { createUsePuck, useGetPuck, type Plugin } from "@puckeditor/core";
import { ComponentLibraryPanel } from "./ComponentLibraryPanel";
import { LayersPanel } from "./LayersPanel";
import { GOOGLE_FONT_OPTIONS, type ThemeTokens } from "@builder/registry";
import { BsIcon } from "./bs-icons";

const usePuckSelect = createUsePuck();

interface TextPresetItem {
  id: string;
  label: string;
  previewText: string;
  previewClass: string;
  componentType: "Heading" | "TextBlock" | "Button" | "Badge";
  props: Record<string, unknown>;
}

const TEXT_PRESETS: TextPresetItem[] = [
  {
    id: "h1-display",
    label: "Tiêu đề lớn (H1)",
    previewText: "Tiêu đề nổi bật",
    previewClass: "text-xl font-extrabold text-slate-900",
    componentType: "Heading",
    props: {
      text: "Tạo dấu ấn thương hiệu ngay từ giây đầu tiên",
      level: "h1",
      size: "2xl",
      align: "center",
      visualStyle: {
        fontSize: 44,
        fontWeight: "800",
        lineHeight: 1.15,
        textAlign: "center",
      },
    },
  },
  {
    id: "h2-section",
    label: "Tiêu đề mục (H2)",
    previewText: "Tiêu đề phân mục",
    previewClass: "text-base font-bold text-slate-800",
    componentType: "Heading",
    props: {
      text: "Giải pháp tối ưu dành cho đội ngũ hiện đại",
      level: "h2",
      size: "xl",
      align: "left",
      visualStyle: {
        fontSize: 30,
        fontWeight: "700",
        lineHeight: 1.25,
      },
    },
  },
  {
    id: "body-copy",
    label: "Đoạn văn mô tả",
    previewText: "Nội dung chi tiết rõ ràng, dễ đọc...",
    previewClass: "text-xs text-slate-600 leading-relaxed",
    componentType: "TextBlock",
    props: {
      text: "Mô tả ngắn gọn giá trị cốt lõi, lợi ích sản phẩm và điểm khác biệt nổi bật để thuyết phục khách truy cập.",
      align: "left",
      visualStyle: {
        fontSize: 16,
        lineHeight: 1.65,
      },
    },
  },
  {
    id: "badge-pill",
    label: "Nhãn nổi bật (Badge)",
    previewText: "MỚI RA MẮT",
    previewClass:
      "inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700",
    componentType: "Badge",
    props: {
      text: "Phiên bản mới nhất 2026",
      tone: "blue",
    },
  },
  {
    id: "primary-cta",
    label: "Nút kêu gọi hành động",
    previewText: "Bắt đầu miễn phí",
    previewClass:
      "inline-block rounded-lg bg-[#4f75ff] px-3 py-1.5 text-xs font-semibold text-white",
    componentType: "Button",
    props: {
      label: "Bắt đầu miễn phí",
      variant: "primary",
      size: "md",
      visualStyle: {
        borderRadius: 12,
        fontWeight: "600",
      },
    },
  },
];

const BRAND_PALETTES: Array<{
  id: string;
  name: string;
  tokens: ThemeTokens;
}> = [
  {
    id: "saas-blue",
    name: "SaaS Modern (Xanh - Trắng)",
    tokens: {
      primaryColor: "#4f75ff",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily: "Inter",
      borderRadius: "12px",
    },
  },
  {
    id: "dark-indigo",
    name: "Dark Tech Studio",
    tokens: {
      primaryColor: "#6366f1",
      backgroundColor: "#0f172a",
      textColor: "#f8fafc",
      fontFamily: "Space Grotesk",
      borderRadius: "12px",
    },
  },
  {
    id: "emerald-clean",
    name: "Fintech Xanh Ngọc",
    tokens: {
      primaryColor: "#059669",
      backgroundColor: "#f8fafc",
      textColor: "#0f172a",
      fontFamily: "Be Vietnam Pro",
      borderRadius: "10px",
    },
  },
  {
    id: "editorial-gold",
    name: "Editorial Sang Trọng",
    tokens: {
      primaryColor: "#b45309",
      backgroundColor: "#fffbeb",
      textColor: "#1c1917",
      fontFamily: "Playfair Display",
      borderRadius: "6px",
    },
  },
];

function useCanvasInserter() {
  const getPuck = useGetPuck();

  return (componentType: string, overrideProps?: Record<string, unknown>) => {
    const { appState, dispatch } = getPuck();
    const selectedId = appState.ui.itemSelector
      ? (() => {
          const sel = appState.ui.itemSelector;
          const zoneKey = sel.zone ?? "root:default-zone";
          const list =
            zoneKey === "root:default-zone"
              ? appState.data.content
              : appState.data.zones?.[zoneKey];
          return list?.[sel.index]?.props?.id;
        })()
      : undefined;

    const newId = `${componentType}-${Math.random().toString(36).slice(2, 9)}`;

    // If inserting into root top-level, insert right after the selected top-level block or append
    let destinationZone = "root:default-zone";
    let destinationIndex = appState.data.content.length;

    if (
      appState.ui.itemSelector &&
      appState.ui.itemSelector.zone === "root:default-zone" &&
      selectedId
    ) {
      destinationIndex = appState.ui.itemSelector.index + 1;
    }

    dispatch({
      type: "insert",
      componentType,
      destinationIndex,
      destinationZone,
      id: newId,
    });

    if (overrideProps) {
      queueMicrotask(() => {
        const latest = getPuck().getItemById(newId);
        if (!latest) return;
        dispatch({
          type: "replace",
          destinationIndex,
          destinationZone,
          data: {
            ...latest,
            props: {
              ...latest.props,
              ...overrideProps,
              id: newId,
            },
          },
          ui: {
            itemSelector: { index: destinationIndex, zone: destinationZone },
          },
        });
      });
    }
  };
}

function TextPresetsPanel() {
  const insertOnCanvas = useCanvasInserter();

  return (
    <div className="space-y-3 p-3">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Chèn nhanh chữ & nút
        </h4>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Nhấn 1 lần để thêm vào trang, sau đó nháy đúp vào chữ để sửa trực tiếp.
        </p>
      </div>

      <div className="space-y-2">
        {TEXT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => insertOnCanvas(preset.componentType, preset.props)}
            className="group flex w-full flex-col gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-400 hover:bg-blue-50/30 hover:shadow-xs"
          >
            <div className="flex w-full items-center justify-between text-[10px] font-medium text-slate-400">
              <span>{preset.label}</span>
              <BsIcon name="plus-lg" className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600" />
            </div>
            <div className={preset.previewClass}>{preset.previewText}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function BrandThemePanel({
  theme,
  onChangeTheme,
}: {
  theme: ThemeTokens;
  onChangeTheme: (next: ThemeTokens) => void;
}) {
  const updateField = <K extends keyof ThemeTokens>(
    key: K,
    val: ThemeTokens[K]
  ) => {
    onChangeTheme({ ...theme, [key]: val });
  };

  return (
    <div className="space-y-4 p-3 text-xs">
      <div>
        <h4 className="font-bold uppercase tracking-wider text-slate-700">
          Bộ nhận diện thương hiệu
        </h4>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Tùy chỉnh font chữ và bảng màu đồng bộ toàn website (HTML & CSS).
        </p>
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-semibold text-slate-600">
          Bảng màu gợi ý (1-click)
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {BRAND_PALETTES.map((pal) => {
            const active =
              theme.primaryColor === pal.tokens.primaryColor &&
              theme.fontFamily === pal.tokens.fontFamily;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => onChangeTheme(pal.tokens)}
                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-blue-500 bg-blue-50/70"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="font-semibold text-slate-800">{pal.name}</div>
                  <div className="text-[10px] text-slate-500">
                    Font: {pal.tokens.fontFamily}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {[
                    pal.tokens.primaryColor,
                    pal.tokens.backgroundColor,
                    pal.tokens.textColor,
                  ].map((hex, i) => (
                    <span
                      key={i}
                      className="h-4 w-4 rounded-full border border-slate-300"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-slate-200 pt-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Font chữ mặc định (Google Fonts)
          </label>
          <select
            value={theme.fontFamily}
            onChange={(e) => updateField("fontFamily", e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {GOOGLE_FONT_OPTIONS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-slate-600">
              Màu chủ đạo
            </span>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
              <input
                type="color"
                value={theme.primaryColor}
                onChange={(e) => updateField("primaryColor", e.target.value)}
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-slate-600">
                {theme.primaryColor}
              </span>
            </div>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-slate-600">
              Nền trang
            </span>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
              <input
                type="color"
                value={theme.backgroundColor}
                onChange={(e) => updateField("backgroundColor", e.target.value)}
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-slate-600">
                {theme.backgroundColor}
              </span>
            </div>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-slate-600">
              Màu chữ
            </span>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
              <input
                type="color"
                value={theme.textColor}
                onChange={(e) => updateField("textColor", e.target.value)}
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-slate-600">
                {theme.textColor}
              </span>
            </div>
          </label>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Bo góc nút & thẻ mặc định
          </label>
          <div className="grid grid-cols-4 gap-1">
            {[
              { label: "Vuông", value: "0px" },
              { label: "Nhẹ", value: "8px" },
              { label: "Vừa", value: "12px" },
              { label: "Tròn", value: "9999px" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateField("borderRadius", opt.value)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                  theme.borderRadius === opt.value
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface UploadedAsset {
  id: string;
  mimeType: string;
  sizeBytes: number;
  originalSizeBytes?: number;
  convertedToWebp?: boolean;
  url: string;
}

function MediaLibraryPanel({ projectId }: { projectId: string }) {
  const [assetsList, setAssetsList] = useState<UploadedAsset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const insertOnCanvas = useCanvasInserter();
  const getPuck = useGetPuck();
  const selectedType = usePuckSelect((s) => s.selectedItem?.type ?? null);
  const selectedSelector = usePuckSelect((s) => s.appState.ui.itemSelector ?? null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    fetch(`/api/v1/projects/${projectId}/assets`)
      .then((res) => (res.ok ? res.json() : { assets: [] }))
      .then((json: { assets?: UploadedAsset[] }) => {
        if (!cancelled && Array.isArray(json.assets)) {
          setAssetsList(json.assets);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const handleUpload = async (file: File) => {
    setErrorMsg(null);
    setUploadNote(null);
    setIsUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/v1/projects/${projectId}/assets`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as {
        asset?: UploadedAsset;
        error?: string;
      };
      if (!res.ok || !json.asset) {
        setErrorMsg(json.error ?? "Tải ảnh thất bại");
        return;
      }
      const uploaded = json.asset;
      setAssetsList((prev) => [uploaded, ...prev]);
      if (uploaded.originalSizeBytes && uploaded.originalSizeBytes > uploaded.sizeBytes) {
        const origKb = Math.max(1, Math.round(uploaded.originalSizeBytes / 1024));
        const nextKb = Math.max(1, Math.round(uploaded.sizeBytes / 1024));
        const savedPct = Math.round(
          ((uploaded.originalSizeBytes - uploaded.sizeBytes) / uploaded.originalSizeBytes) * 100
        );
        setUploadNote(`Đã tối ưu sang WebP: ${origKb}KB → ${nextKb}KB (-${savedPct}%)`);
      } else {
        setUploadNote(
          `Đã chuyển sang WebP (${Math.max(1, Math.round(uploaded.sizeBytes / 1024))}KB)`
        );
      }
    } catch {
      setErrorMsg("Lỗi kết nối khi tải ảnh lên");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const canAttachToSelected =
    selectedType === "ImageBlock" && Boolean(selectedSelector);

  const canSetBlockBackground =
    Boolean(selectedType) && selectedType !== "ImageBlock" && Boolean(selectedSelector);

  const handleUseAsset = (
    asset: UploadedAsset,
    mode: "insert-flow" | "insert-front" | "set-background" = "insert-flow"
  ) => {
    const { appState, dispatch, selectedItem } = getPuck();
    const itemSelector = appState.ui.itemSelector;
    if (mode === "set-background" && selectedItem && itemSelector) {
      const targetZone = itemSelector.zone ?? "root:default-zone";
      const currProps = (selectedItem.props ?? {}) as Record<string, unknown>;
      const currVisual = (currProps.visualStyle ?? {}) as Record<string, unknown>;
      dispatch({
        type: "replace",
        destinationIndex: itemSelector.index,
        destinationZone: targetZone,
        data: {
          ...selectedItem,
          props: {
            ...currProps,
            id: String(currProps.id ?? selectedItem.props.id),
            visualStyle: {
              ...currVisual,
              backgroundImage: asset.url,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundOverlay:
                typeof currVisual.backgroundOverlay === "string"
                  ? currVisual.backgroundOverlay
                  : "rgba(15, 23, 42, 0.45)",
            },
          },
        },
        ui: { itemSelector },
      });
      return;
    }

    if (canAttachToSelected && selectedItem && itemSelector) {
      const targetZone = itemSelector.zone ?? "root:default-zone";
      dispatch({
        type: "replace",
        destinationIndex: itemSelector.index,
        destinationZone: targetZone,
        data: {
          ...selectedItem,
          props: {
            ...selectedItem.props,
            src: asset.url,
          },
        },
        ui: { itemSelector },
      });
      return;
    }

    insertOnCanvas("ImageBlock", {
      src: asset.url,
      alt: "Hình ảnh dự án",
      layerMode: mode === "insert-front" ? "front" : "flow",
      widthPercent: mode === "insert-front" ? 55 : 100,
    });
  };

  return (
    <div className="space-y-3 p-3 text-xs">
      <div>
        <h4 className="font-bold uppercase tracking-wider text-slate-700">
          Kho ảnh WebP & Tải lên
        </h4>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {canAttachToSelected
            ? "Nhấn vào ảnh để thay trực tiếp vào ImageBlock đang chọn."
            : canSetBlockBackground
              ? `Đang chọn "${selectedType}": có thể đặt ảnh làm nền hoặc chèn lớp nổi.`
              : "Mọi định dạng (PNG, JPG, GIF, SVG, HEIC...) tự chuyển thành WebP nhẹ."}
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUpload(f);
        }}
        className="hidden"
      />

      <button
        type="button"
        disabled={isUploading}
        onClick={() => fileInputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 px-3 py-3 text-xs font-semibold text-blue-700 transition hover:border-blue-500 hover:bg-blue-50 disabled:opacity-60"
      >
        {isUploading ? (
          <>
            <BsIcon name="arrow-clockwise" className="h-4 w-4 animate-spin" />
            Đang nén sang WebP...
          </>
        ) : (
          <>
            <BsIcon name="upload" className="h-4 w-4" />
            Tải ảnh bất kỳ → WebP (≤ 15MB)
          </>
        )}
      </button>

      {uploadNote && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700">
          {uploadNote}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="py-6 text-center text-[11px] text-slate-400">
          Đang tải thư viện ảnh...
        </div>
      ) : assetsList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-6 text-center text-[11px] text-slate-400">
          Chưa có ảnh nào. Hãy tải ảnh đầu tiên của bạn lên.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {assetsList.map((asset) => (
            <div
              key={asset.id}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    handleUseAsset(
                      asset,
                      canSetBlockBackground ? "set-background" : "insert-flow"
                    )
                  }
                  className="block w-full text-left"
                  title={
                    canAttachToSelected
                      ? "Thay ảnh trong khối đang chọn"
                      : canSetBlockBackground
                        ? "Đặt làm nền khối đang chọn"
                        : "Chèn ảnh vào canvas"
                  }
                >
                  <img
                    src={asset.url}
                    alt="Asset thumbnail"
                    className="h-24 w-full object-cover transition group-hover:scale-105"
                  />
                </button>
                <span className="pointer-events-none absolute top-1 left-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                  {asset.mimeType.includes("webp") ? "WEBP" : "IMG"} •{" "}
                  {Math.max(1, Math.round(asset.sizeBytes / 1024))}KB
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 px-2 py-1 text-[10px] text-slate-500">
                {canSetBlockBackground ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleUseAsset(asset, "set-background")}
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Làm nền
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseAsset(asset, "insert-flow")}
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      + Khối
                    </button>
                  </>
                ) : canAttachToSelected ? (
                  <button
                    type="button"
                    onClick={() => handleUseAsset(asset, "insert-flow")}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Thay ảnh
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleUseAsset(asset, "insert-flow")}
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      + Chèn
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseAsset(asset, "insert-front")}
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      Nổi
                    </button>
                  </>
                )}
                <button
                  type="button"
                  title="Sao chép URL ảnh"
                  onClick={() => {
                    void navigator.clipboard.writeText(asset.url);
                    setCopiedId(asset.id);
                    setTimeout(() => setCopiedId(null), 1200);
                  }}
                  className="rounded p-0.5 hover:bg-slate-100"
                >
                  {copiedId === asset.id ? (
                    <BsIcon name="check" className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <BsIcon name="copy" className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function createCanvaPlugins({
  projectId,
  theme,
  onChangeTheme,
}: {
  projectId: string;
  theme: ThemeTokens;
  onChangeTheme: (next: ThemeTokens) => void;
}): Plugin[] {
  return [
    {
      name: "blocks",
      label: "Thành phần",
      icon: <BsIcon name="grid" className="h-4 w-4" />,
      render: () => <ComponentLibraryPanel />,
    },
    {
      name: "text-presets",
      label: "Văn bản",
      icon: <BsIcon name="type" className="h-4 w-4" />,
      render: () => <TextPresetsPanel />,
    },
    {
      name: "brand-theme",
      label: "Thương hiệu",
      icon: <BsIcon name="palette" className="h-4 w-4" />,
      render: () => (
        <BrandThemePanel theme={theme} onChangeTheme={onChangeTheme} />
      ),
    },
    {
      name: "media-upload",
      label: "Ảnh",
      icon: <BsIcon name="image" className="h-4 w-4" />,
      render: () => <MediaLibraryPanel projectId={projectId} />,
    },
    {
      name: "outline",
      label: "Lớp",
      icon: <BsIcon name="layers" className="h-4 w-4" />,
      render: () => <LayersPanel />,
    },
  ];
}

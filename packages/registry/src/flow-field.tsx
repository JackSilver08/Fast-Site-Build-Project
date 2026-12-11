"use client";

import React, { useEffect, useState } from "react";
import type { CustomField } from "@puckeditor/core";
import type { ActionStep, InteractionFlow } from "./flow-schema";
import type {
  FlowEditorContextData,
  FlowEditorPageOption,
  FlowEditorTargetOption,
} from "./types";

export type {
  FlowEditorContextData,
  FlowEditorPageOption,
  FlowEditorTargetOption,
};

function ZapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 text-amber-500">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
      <path d="M3 6h18M8 6V4h8v2m-1 0v14H9V6h6z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

let currentFlowContext: FlowEditorContextData = {
  pages: [{ id: "home", route: "/", title: "Trang chủ" }],
  targets: [],
  modals: [],
};

const contextListeners = new Set<() => void>();

export function setFlowEditorContext(next: FlowEditorContextData): void {
  currentFlowContext = next;
  contextListeners.forEach((fn) => fn());
}

function useFlowEditorContext(): FlowEditorContextData {
  const [, setTick] = useState(0);
  useEffect(() => {
    const listener = () => setTick((n) => n + 1);
    contextListeners.add(listener);
    return () => {
      contextListeners.delete(listener);
    };
  }, []);
  return currentFlowContext;
}

type PresetKind =
  | "none"
  | "reload_page"
  | "navigate_internal"
  | "navigate_external"
  | "scroll_to"
  | "open_modal"
  | "show_toast";

function detectPreset(flows: InteractionFlow[]): PresetKind {
  const first = flows[0]?.steps[0];
  if (!first) return "none";
  if (first.type === "reload_page") return "reload_page";
  if (first.type === "navigate") {
    return first.params.targetType === "external_url"
      ? "navigate_external"
      : "navigate_internal";
  }
  if (first.type === "scroll_to") return "scroll_to";
  if (first.type === "open_modal") return "open_modal";
  if (first.type === "show_toast") return "show_toast";
  return "none";
}

function makeStepId(): string {
  return `step-${Math.random().toString(36).slice(2, 8)}`;
}

function makeFlowId(): string {
  return `flow-${Math.random().toString(36).slice(2, 8)}`;
}

function FlowEditorControl({
  value,
  onChange,
}: {
  value: InteractionFlow[] | undefined;
  onChange: (next: InteractionFlow[]) => void;
}) {
  const ctx = useFlowEditorContext();
  const flows = Array.isArray(value) ? value : [];
  const primaryFlow = flows[0];
  const preset = detectPreset(flows);

  function updatePrimaryFlow(nextFlow: InteractionFlow | null) {
    if (!nextFlow) {
      onChange([]);
      return;
    }
    onChange([nextFlow, ...flows.slice(1)]);
  }

  function handlePresetChange(nextPreset: PresetKind) {
    if (nextPreset === "none") {
      onChange([]);
      return;
    }

    const flowId = primaryFlow?.id ?? makeFlowId();
    const stepId = makeStepId();
    let step: ActionStep;

    switch (nextPreset) {
      case "reload_page":
        step = {
          id: stepId,
          type: "reload_page",
          params: { scrollToTop: true },
        };
        break;
      case "navigate_internal":
        step = {
          id: stepId,
          type: "navigate",
          params: {
            targetType: "internal_page",
            route: ctx.pages[0]?.route ?? "/",
          },
        };
        break;
      case "navigate_external":
        step = {
          id: stepId,
          type: "navigate",
          params: {
            targetType: "external_url",
            url: "https://",
            newTab: true,
          },
        };
        break;
      case "scroll_to":
        step = {
          id: stepId,
          type: "scroll_to",
          params: {
            targetElementId: ctx.targets[0]?.id ?? "contact",
            behavior: "smooth",
          },
        };
        break;
      case "open_modal":
        step = {
          id: stepId,
          type: "open_modal",
          params: {
            modalId: ctx.modals[0]?.modalId ?? "popup-1",
          },
        };
        break;
      case "show_toast":
        step = {
          id: stepId,
          type: "show_toast",
          params: {
            message: "Thao tác thành công!",
            variant: "success",
          },
        };
        break;
    }

    updatePrimaryFlow({
      id: flowId,
      trigger: "click",
      preventDefault: true,
      steps: [step],
    });
  }

  function updateStep(stepIndex: number, updater: (prev: ActionStep) => ActionStep) {
    if (!primaryFlow) return;
    const nextSteps = primaryFlow.steps.map((s, idx) =>
      idx === stepIndex ? updater(s) : s
    );
    updatePrimaryFlow({ ...primaryFlow, steps: nextSteps });
  }

  function addExtraStep() {
    const newStep: ActionStep = {
      id: makeStepId(),
      type: "show_toast",
      params: { message: "Đã thực hiện hành động", variant: "info" },
    };
    if (!primaryFlow) {
      updatePrimaryFlow({
        id: makeFlowId(),
        trigger: "click",
        preventDefault: true,
        steps: [newStep],
      });
      return;
    }
    updatePrimaryFlow({
      ...primaryFlow,
      steps: [...primaryFlow.steps, newStep],
    });
  }

  function removeStep(stepIndex: number) {
    if (!primaryFlow) return;
    const nextSteps = primaryFlow.steps.filter((_, idx) => idx !== stepIndex);
    if (nextSteps.length === 0) {
      onChange([]);
      return;
    }
    updatePrimaryFlow({ ...primaryFlow, steps: nextSteps });
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
          <ZapIcon />
          Flow khi Click
        </span>
        {flows.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-slate-400 hover:text-red-600"
          >
            Xóa flow
          </button>
        )}
      </div>

      {/* Tier 1: Quick Preset */}
      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-600">
          Hành động chính
        </label>
        <select
          value={preset}
          onChange={(e) => handlePresetChange(e.target.value as PresetKind)}
          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
        >
          <option value="none">Không có hành động</option>
          <option value="reload_page">Tải lại trang (Reload)</option>
          <option value="navigate_internal">Chuyển trang trong Website</option>
          <option value="navigate_external">Mở liên kết ngoài (URL)</option>
          <option value="scroll_to">Cuộn mượt tới mục trên trang</option>
          <option value="open_modal">Mở Popup / Modal</option>
          <option value="show_toast">Hiện thông báo Toast</option>
        </select>
      </div>

      {/* Tier 2: Action Chain Details */}
      {primaryFlow && primaryFlow.steps.length > 0 && (
        <div className="space-y-2 border-t border-slate-200 pt-2">
          <div className="text-[11px] font-medium text-slate-500">
            Chuỗi bước thực thi ({primaryFlow.steps.length})
          </div>

          {primaryFlow.steps.map((step, idx) => (
            <div
              key={step.id}
              className="space-y-2 rounded-md border border-slate-200 bg-white p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <select
                  value={step.type}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    updateStep(idx, () => {
                      if (nextType === "reload_page") {
                        return {
                          id: step.id,
                          type: "reload_page",
                          params: { scrollToTop: true },
                        };
                      }
                      if (nextType === "navigate") {
                        return {
                          id: step.id,
                          type: "navigate",
                          params: {
                            targetType: "internal_page",
                            route: ctx.pages[0]?.route ?? "/",
                          },
                        };
                      }
                      if (nextType === "scroll_to") {
                        return {
                          id: step.id,
                          type: "scroll_to",
                          params: {
                            targetElementId: ctx.targets[0]?.id ?? "contact",
                            behavior: "smooth",
                          },
                        };
                      }
                      if (nextType === "open_modal") {
                        return {
                          id: step.id,
                          type: "open_modal",
                          params: { modalId: ctx.modals[0]?.modalId ?? "popup-1" },
                        };
                      }
                      if (nextType === "close_modal") {
                        return {
                          id: step.id,
                          type: "close_modal",
                          params: { modalId: ctx.modals[0]?.modalId ?? "popup-1" },
                        };
                      }
                      if (nextType === "toggle_element") {
                        return {
                          id: step.id,
                          type: "toggle_element",
                          params: {
                            targetElementId: ctx.targets[0]?.id ?? "",
                            mode: "toggle",
                          },
                        };
                      }
                      return {
                        id: step.id,
                        type: "show_toast",
                        params: {
                          message: "Hoàn thành!",
                          variant: "success",
                        },
                      };
                    });
                  }}
                  className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800"
                >
                  <option value="reload_page">Reload trang</option>
                  <option value="navigate">Điều hướng trang / URL</option>
                  <option value="scroll_to">Cuộn tới mục</option>
                  <option value="open_modal">Mở Modal</option>
                  <option value="close_modal">Đóng Modal</option>
                  <option value="toggle_element">Ẩn/Hiện phần tử</option>
                  <option value="show_toast">Hiện thông báo</option>
                </select>

                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  title="Xóa bước"
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <TrashIcon />
                </button>
              </div>

              {step.type === "reload_page" && (
                <label className="flex items-center gap-2 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={step.params.scrollToTop !== false}
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: { scrollToTop: e.target.checked },
                      }))
                    }
                  />
                  Cuộn về đầu trang trước khi reload
                </label>
              )}

              {step.type === "navigate" && (
                <div className="space-y-1.5">
                  <select
                    value={step.params.targetType}
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: {
                          ...step.params,
                          targetType: e.target.value as
                            | "internal_page"
                            | "external_url",
                        },
                      }))
                    }
                    className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                  >
                    <option value="internal_page">Trang trong website</option>
                    <option value="external_url">URL bên ngoài</option>
                  </select>

                  {step.params.targetType === "internal_page" ? (
                    <select
                      value={step.params.route ?? "/"}
                      onChange={(e) =>
                        updateStep(idx, () => ({
                          ...step,
                          params: {
                            ...step.params,
                            route: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                    >
                      {ctx.pages.map((p) => (
                        <option key={p.id} value={p.route}>
                          {p.title} ({p.route})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-1">
                      <input
                        type="url"
                        value={step.params.url ?? ""}
                        placeholder="https://example.com"
                        onChange={(e) =>
                          updateStep(idx, () => ({
                            ...step,
                            params: {
                              ...step.params,
                              url: e.target.value,
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                      />
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          checked={Boolean(step.params.newTab)}
                          onChange={(e) =>
                            updateStep(idx, () => ({
                              ...step,
                              params: {
                                ...step.params,
                                newTab: e.target.checked,
                              },
                            }))
                          }
                        />
                        Mở ở tab mới
                      </label>
                    </div>
                  )}
                </div>
              )}

              {step.type === "scroll_to" && (
                <div>
                  <select
                    value={step.params.targetElementId}
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: {
                          ...step.params,
                          targetElementId: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                  >
                    {ctx.targets.length === 0 && (
                      <option value="contact">#contact</option>
                    )}
                    {ctx.targets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} (#{t.id})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(step.type === "open_modal" || step.type === "close_modal") && (
                <div>
                  {ctx.modals.length > 0 ? (
                    <select
                      value={step.params.modalId}
                      onChange={(e) =>
                        updateStep(idx, () => ({
                          ...step,
                          params: { modalId: e.target.value },
                        }))
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                    >
                      {ctx.modals.map((m) => (
                        <option key={m.modalId} value={m.modalId}>
                          {m.title} ({m.modalId})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={step.params.modalId}
                      placeholder="ID Modal (vd: popup-1)"
                      onChange={(e) =>
                        updateStep(idx, () => ({
                          ...step,
                          params: { modalId: e.target.value },
                        }))
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                    />
                  )}
                </div>
              )}

              {step.type === "toggle_element" && (
                <div className="space-y-1">
                  <select
                    value={step.params.targetElementId}
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: {
                          ...step.params,
                          targetElementId: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                  >
                    {ctx.targets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} (#{t.id})
                      </option>
                    ))}
                  </select>
                  <select
                    value={step.params.mode}
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: {
                          ...step.params,
                          mode: e.target.value as "show" | "hide" | "toggle",
                        },
                      }))
                    }
                    className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                  >
                    <option value="toggle">Đảo trạng thái (Toggle)</option>
                    <option value="show">Hiện phần tử</option>
                    <option value="hide">Ẩn phần tử</option>
                  </select>
                </div>
              )}

              {step.type === "show_toast" && (
                <div className="space-y-1">
                  <input
                    type="text"
                    value={step.params.message}
                    placeholder="Nội dung thông báo..."
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: {
                          ...step.params,
                          message: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                  />
                  <select
                    value={step.params.variant}
                    onChange={(e) =>
                      updateStep(idx, () => ({
                        ...step,
                        params: {
                          ...step.params,
                          variant: e.target.value as "info" | "success" | "error",
                        },
                      }))
                    }
                    className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                  >
                    <option value="info">Thông tin (Xanh dương)</option>
                    <option value="success">Thành công (Xanh lá)</option>
                    <option value="error">Cảnh báo (Đỏ)</option>
                  </select>
                </div>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={addExtraStep}
            className="inline-flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600"
          >
            <PlusIcon />
            Thêm bước nối tiếp
          </button>
        </div>
      )}
    </div>
  );
}

export function createFlowEditorField(
  label = "Tương tác (Flow)"
): CustomField<InteractionFlow[]> {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => (
      <FlowEditorControl value={value} onChange={onChange} />
    ),
  };
}

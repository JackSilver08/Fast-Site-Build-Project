"use client";

import type { MouseEvent } from "react";
import type { PuckContext } from "@puckeditor/core";
import type { ActionStep, InteractionFlow } from "./flow-schema";

export interface PreviewRuntimeHandlers {
  currentRoute?: string;
  onReload?: () => void;
  onNavigate?: (route: string) => void;
  onShowToast?: (message: string, variant: "info" | "success" | "error") => void;
  onOpenModal?: (modalId: string) => void;
  onCloseModal?: (modalId: string) => void;
}

export function getPreviewHandlers(
  puck?: PuckContext
): PreviewRuntimeHandlers | null {
  const meta = puck?.metadata as
    | { previewHandlers?: PreviewRuntimeHandlers }
    | undefined;
  return meta?.previewHandlers ?? null;
}

function shouldRunCondition(
  flow: InteractionFlow,
  handlers: PreviewRuntimeHandlers | null
): boolean {
  if (!flow.condition || flow.condition.kind === "always") return true;
  if (flow.condition.kind === "current_route_equals") {
    return (handlers?.currentRoute ?? "/") === flow.condition.route;
  }
  return true;
}

async function runActionSteps(
  steps: ActionStep[],
  handlers: PreviewRuntimeHandlers | null,
  ownerDoc: Document
): Promise<void> {
  for (const step of steps) {
    switch (step.type) {
      case "reload_page": {
        if (step.params.scrollToTop !== false) {
          ownerDoc.defaultView?.scrollTo({ top: 0, behavior: "instant" });
        }
        if (handlers?.onReload) {
          handlers.onReload();
        } else {
          ownerDoc.defaultView?.location.reload();
        }
        return;
      }

      case "navigate": {
        if (step.params.targetType === "internal_page") {
          const targetRoute = step.params.route || "/";
          if (handlers?.onNavigate) {
            handlers.onNavigate(targetRoute);
          }
          return;
        }
        const url = step.params.url;
        if (url && /^https?:\/\//i.test(url)) {
          if (step.params.newTab) {
            ownerDoc.defaultView?.open(url, "_blank", "noopener,noreferrer");
          } else if (ownerDoc.defaultView) {
            ownerDoc.defaultView.location.href = url;
          }
        }
        return;
      }

      case "scroll_to": {
        const el = ownerDoc.getElementById(step.params.targetElementId);
        if (el) {
          el.scrollIntoView({
            behavior: step.params.behavior ?? "smooth",
            block: "start",
          });
        }
        break;
      }

      case "toggle_element": {
        const el = ownerDoc.getElementById(step.params.targetElementId);
        if (el) {
          const isHidden = el.style.display === "none" || el.hasAttribute("hidden");
          if (step.params.mode === "hide" || (step.params.mode === "toggle" && !isHidden)) {
            el.style.display = "none";
          } else {
            el.style.display = "";
            el.removeAttribute("hidden");
          }
        }
        break;
      }

      case "open_modal": {
        if (handlers?.onOpenModal) {
          handlers.onOpenModal(step.params.modalId);
        } else {
          const modal = ownerDoc.querySelector<HTMLElement>(
            `[data-modal-id="${step.params.modalId}"]`
          );
          if (modal) {
            modal.classList.remove("hidden");
            modal.setAttribute("data-open", "true");
          }
        }
        break;
      }

      case "close_modal": {
        if (handlers?.onCloseModal) {
          handlers.onCloseModal(step.params.modalId);
        } else {
          const modal = ownerDoc.querySelector<HTMLElement>(
            `[data-modal-id="${step.params.modalId}"]`
          );
          if (modal) {
            modal.classList.add("hidden");
            modal.removeAttribute("data-open");
          }
        }
        break;
      }

      case "switch_tab": {
        const container = ownerDoc.getElementById(step.params.tabsElementId);
        if (container) {
          const btns = container.querySelectorAll<HTMLButtonElement>("[data-tab-btn]");
          btns[step.params.tabIndex]?.click();
        }
        break;
      }

      case "show_toast": {
        handlers?.onShowToast?.(
          step.params.message,
          step.params.variant ?? "info"
        );
        break;
      }

      case "http_request": {
        try {
          const res = await fetch(step.params.url, {
            method: step.params.method ?? "POST",
          });
          if (res.ok && step.params.onSuccess) {
            await runActionSteps(step.params.onSuccess, handlers, ownerDoc);
          } else if (!res.ok && step.params.onError) {
            await runActionSteps(step.params.onError, handlers, ownerDoc);
          }
        } catch {
          if (step.params.onError) {
            await runActionSteps(step.params.onError, handlers, ownerDoc);
          }
        }
        break;
      }
    }
  }
}

/**
 * Handles click events safely across Edit Mode (never executes) and Preview Sandbox.
 */
export function handleElementClickFlow(
  e: MouseEvent<HTMLElement>,
  flows: InteractionFlow[] | undefined,
  puck?: PuckContext
): void {
  // Rule 2.2B: Never trigger reload or navigate inside Edit Mode
  if (puck?.isEditing) {
    e.preventDefault();
    return;
  }

  if (!flows || flows.length === 0) return;
  const handlers = getPreviewHandlers(puck);
  if (!handlers) return; // Export SSR doesn't run React client events; main.js handles it

  const matchingFlows = flows.filter(
    (f) => f.trigger === "click" && shouldRunCondition(f, handlers)
  );
  if (matchingFlows.length === 0) return;

  if (matchingFlows.some((f) => f.preventDefault !== false)) {
    e.preventDefault();
  }

  const ownerDoc = e.currentTarget.ownerDocument;
  void (async () => {
    for (const flow of matchingFlows) {
      await runActionSteps(flow.steps, handlers, ownerDoc);
    }
  })();
}

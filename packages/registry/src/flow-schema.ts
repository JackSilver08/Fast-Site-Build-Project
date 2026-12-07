import { z } from "zod";

export const FlowTriggerSchema = z.enum([
  "click",
  "double_click",
  "mouse_enter",
  "submit",
  "page_load",
]);

export type FlowTrigger = z.infer<typeof FlowTriggerSchema>;

export const FlowConditionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("always") }),
  z.object({
    kind: z.literal("current_route_equals"),
    route: z.string().min(1),
  }),
  z.object({
    kind: z.literal("state_equals"),
    key: z.string().min(1),
    value: z.union([z.string(), z.boolean(), z.number()]),
  }),
]);

export type FlowCondition = z.infer<typeof FlowConditionSchema>;

const BaseStepSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    type: z.literal("reload_page"),
    params: z.object({
      scrollToTop: z.boolean().optional(),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("navigate"),
    params: z.object({
      targetType: z.enum(["internal_page", "external_url"]),
      route: z.string().optional(),
      url: z.string().optional(),
      newTab: z.boolean().optional(),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("scroll_to"),
    params: z.object({
      targetElementId: z.string().min(1),
      behavior: z.enum(["smooth", "auto"]).optional(),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("toggle_element"),
    params: z.object({
      targetElementId: z.string().min(1),
      mode: z.enum(["show", "hide", "toggle"]),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("open_modal"),
    params: z.object({
      modalId: z.string().min(1),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("close_modal"),
    params: z.object({
      modalId: z.string().min(1),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("switch_tab"),
    params: z.object({
      tabsElementId: z.string().min(1),
      tabIndex: z.number().int().min(0),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("show_toast"),
    params: z.object({
      message: z.string().min(1).max(240),
      variant: z.enum(["info", "success", "error"]).default("info"),
    }),
  }),
]);

export type BasicActionStep = z.infer<typeof BaseStepSchema>;

export const HttpRequestStepSchema = z.object({
  id: z.string().min(1),
  type: z.literal("http_request"),
  params: z.object({
    url: z.string().min(1).max(500),
    method: z.enum(["GET", "POST"]).default("POST"),
    bodyFromForm: z.boolean().optional(),
    onSuccess: z.array(BaseStepSchema).optional(),
    onError: z.array(BaseStepSchema).optional(),
  }),
});

export const ActionStepSchema = z.union([BaseStepSchema, HttpRequestStepSchema]);

export type ActionStep = z.infer<typeof ActionStepSchema>;

export const InteractionFlowSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(100).optional(),
  trigger: FlowTriggerSchema.default("click"),
  condition: FlowConditionSchema.optional(),
  preventDefault: z.boolean().optional(),
  steps: z.array(ActionStepSchema).min(1).max(12),
});

export type InteractionFlow = z.infer<typeof InteractionFlowSchema>;

export const InteractionFlowsArraySchema = z
  .array(InteractionFlowSchema)
  .max(10)
  .default([]);

export function describeFlowsBadge(flows?: InteractionFlow[]): string | null {
  if (!flows || flows.length === 0) return null;
  const firstStep = flows[0]?.steps[0];
  if (!firstStep) return null;

  switch (firstStep.type) {
    case "reload_page":
      return "Reload trang";
    case "navigate":
      return firstStep.params.targetType === "internal_page"
        ? `→ ${firstStep.params.route || "/"}`
        : `↗ URL`;
    case "scroll_to":
      return `↓ #${firstStep.params.targetElementId.slice(0, 12)}`;
    case "open_modal":
      return `Mở Popup`;
    case "close_modal":
      return `Đóng Popup`;
    case "toggle_element":
      return `Ẩn/Hiện`;
    case "switch_tab":
      return `Đổi Tab`;
    case "show_toast":
      return `Thông báo`;
    case "http_request":
      return `API ${firstStep.params.method}`;
  }
}

import type { PuckAction, PuckApi } from "@puckeditor/core";
import type { ElementFrame } from "@builder/registry";

export interface PuckFrameAdapterApi extends Pick<PuckApi, "getItemById" | "getSelectorForId" | "dispatch"> {}

export function createPuckFrameAction(
  api: PuckFrameAdapterApi,
  componentId: string,
  frame: ElementFrame,
  options: { recordHistory?: boolean } = {},
): PuckAction | null {
  const item = api.getItemById(componentId);
  const selector = api.getSelectorForId(componentId);
  if (!item || !selector) return null;
  const props = (item.props ?? {}) as Record<string, unknown>;
  return {
    type: "replace",
    destinationIndex: selector.index,
    destinationZone: selector.zone,
    data: {
      ...item,
      props: { ...props, id: componentId, frame },
    },
    ui: { itemSelector: { index: selector.index, zone: selector.zone } },
    ...(options.recordHistory === undefined ? {} : { recordHistory: options.recordHistory }),
  };
}

export function commitPuckFrame(
  api: PuckFrameAdapterApi,
  componentId: string,
  frame: ElementFrame,
): boolean {
  const action = createPuckFrameAction(api, componentId, frame, { recordHistory: true });
  if (!action) return false;
  api.dispatch(action);
  return true;
}

export function previewPuckFrame(
  api: PuckFrameAdapterApi,
  componentId: string,
  frame: ElementFrame,
): boolean {
  const action = createPuckFrameAction(api, componentId, frame, { recordHistory: false });
  if (!action) return false;
  api.dispatch(action);
  return true;
}

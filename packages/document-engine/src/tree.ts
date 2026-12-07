import { randomUUID } from "node:crypto";
import {
  getComponentDefinition,
  type CanonicalBlock,
  type CanonicalPuckData,
  type FlowEditorTargetOption,
} from "@builder/registry";

export const MAX_TREE_DEPTH = 6;

export interface TreeNodeMatch {
  block: CanonicalBlock;
  parentArray: CanonicalBlock[];
  index: number;
  depth: number;
}

function getSlotFieldsForBlock(block: CanonicalBlock): string[] {
  const def = getComponentDefinition(block.type);
  if (def?.slotFields && def.slotFields.length > 0) {
    return def.slotFields;
  }
  // Fallback detection for any array of Puck component blocks inside props
  const detected: string[] = [];
  for (const [key, value] of Object.entries(block.props ?? {})) {
    if (
      Array.isArray(value) &&
      value.length > 0 &&
      typeof value[0] === "object" &&
      value[0] !== null &&
      "type" in value[0] &&
      "props" in value[0]
    ) {
      detected.push(key);
    }
  }
  return detected;
}

export function walkDocumentBlocks(
  data: CanonicalPuckData,
  visitor: (block: CanonicalBlock, depth: number) => void
): void {
  const visitList = (list: unknown, depth: number) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || typeof item !== "object" || !("type" in item)) continue;
      const block = item as CanonicalBlock;
      visitor(block, depth);
      const slotFields = getSlotFieldsForBlock(block);
      for (const slotKey of slotFields) {
        visitList(block.props?.[slotKey], depth + 1);
      }
    }
  };

  visitList(data.content, 1);
}

export function countDocumentNodes(data: CanonicalPuckData): {
  totalNodes: number;
  maxDepth: number;
} {
  let totalNodes = 0;
  let maxDepth = 0;
  walkDocumentBlocks(data, (_block, depth) => {
    totalNodes += 1;
    if (depth > maxDepth) maxDepth = depth;
  });
  return { totalNodes, maxDepth };
}

export function findBlockInTree(
  content: CanonicalBlock[],
  elementId: string,
  depth = 1
): TreeNodeMatch | null {
  for (let i = 0; i < content.length; i++) {
    const block = content[i];
    if (!block) continue;
    if (block.props?.id === elementId) {
      return { block, parentArray: content, index: i, depth };
    }
    const slotFields = getSlotFieldsForBlock(block);
    for (const slotKey of slotFields) {
      const slotList = block.props?.[slotKey];
      if (Array.isArray(slotList)) {
        const nested = findBlockInTree(
          slotList as CanonicalBlock[],
          elementId,
          depth + 1
        );
        if (nested) return nested;
      }
    }
  }
  return null;
}

export function cloneBlockWithFreshIds(block: CanonicalBlock): CanonicalBlock {
  const copy = structuredClone(block);
  const assignFreshIds = (node: CanonicalBlock) => {
    node.props = {
      ...node.props,
      id: `${node.type.toLowerCase()}-${randomUUID().slice(0, 8)}`,
    };
    const slotFields = getSlotFieldsForBlock(node);
    for (const slotKey of slotFields) {
      const slotList = node.props?.[slotKey];
      if (Array.isArray(slotList)) {
        for (const child of slotList as CanonicalBlock[]) {
          assignFreshIds(child);
        }
      }
    }
  };
  assignFreshIds(copy);
  return copy;
}

export function extractEditorTargetsAndModals(data: CanonicalPuckData): {
  targets: FlowEditorTargetOption[];
  modals: Array<{ modalId: string; title: string }>;
} {
  const targets: FlowEditorTargetOption[] = [];
  const modals: Array<{ modalId: string; title: string }> = [];

  walkDocumentBlocks(data, (block) => {
    const id = block.props?.id;
    if (!id) return;
    const def = getComponentDefinition(block.type);
    const labelProp =
      (block.props.headline as string | undefined) ||
      (block.props.sectionTitle as string | undefined) ||
      (block.props.title as string | undefined) ||
      (block.props.text as string | undefined) ||
      (block.props.label as string | undefined) ||
      def?.label ||
      block.type;

    targets.push({
      id,
      type: block.type,
      label: `${String(labelProp).slice(0, 34)}`,
    });

    if (block.type === "ModalDialog") {
      modals.push({
        modalId: String(block.props.modalId || id),
        title: String(block.props.title || "Popup"),
      });
    }
  });

  return { targets, modals };
}

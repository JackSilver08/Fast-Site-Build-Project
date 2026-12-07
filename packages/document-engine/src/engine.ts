import { randomUUID } from "node:crypto";
import {
  getComponentDefinition,
  type CanonicalBlock,
  type CanonicalPuckData,
} from "@builder/registry";
import {
  AddElementPayloadSchema,
  DeleteElementPayloadSchema,
  DuplicateElementPayloadSchema,
  MoveElementPayloadSchema,
  OperationEnvelopeSchema,
  ReplaceSectionPayloadSchema,
  UpdateElementPayloadSchema,
  type OperationEnvelope,
} from "./operations";
import {
  cloneBlockWithFreshIds,
  countDocumentNodes,
  findBlockInTree,
  MAX_TREE_DEPTH,
} from "./tree";

export const MAX_DOCUMENT_BLOCKS = 250;

export interface ApplyOperationResult {
  status: "applied" | "conflict" | "rejected";
  nextDocument?: CanonicalPuckData;
  nextVersion?: number;
  error?: string;
}

export function applyDocumentOperation(
  currentDocument: CanonicalPuckData,
  currentVersion: number,
  rawEnvelope: unknown
): ApplyOperationResult {
  const parsedEnvelope = OperationEnvelopeSchema.safeParse(rawEnvelope);
  if (!parsedEnvelope.success) {
    return {
      status: "rejected",
      error: `Invalid operation envelope: ${parsedEnvelope.error.message}`,
    };
  }

  const envelope: OperationEnvelope = parsedEnvelope.data;

  // Enforce optimistic concurrency control to protect human edits from silent AI overwrites
  if (envelope.base_version !== currentVersion) {
    return {
      status: "conflict",
      error: `Version conflict: expected ${currentVersion}, got ${envelope.base_version}`,
    };
  }

  const content: CanonicalBlock[] = Array.isArray(currentDocument.content)
    ? (structuredClone(currentDocument.content) as CanonicalBlock[])
    : [];

  const stats = countDocumentNodes({ ...currentDocument, content });

  switch (envelope.operation) {
    case "add_element": {
      if (stats.totalNodes >= MAX_DOCUMENT_BLOCKS) {
        return {
          status: "rejected",
          error: `Document exceeds max block limit (${MAX_DOCUMENT_BLOCKS})`,
        };
      }

      const payload = AddElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const def = getComponentDefinition(payload.data.component_type);
      if (!def) {
        return {
          status: "rejected",
          error: `Unknown component_type: ${payload.data.component_type}`,
        };
      }

      const validProps = def.propsSchema.safeParse(payload.data.props);
      if (!validProps.success) {
        return {
          status: "rejected",
          error: `Invalid props for ${def.type}: ${validProps.error.message}`,
        };
      }

      const elementId =
        typeof validProps.data.id === "string" && validProps.data.id.length > 0
          ? validProps.data.id
          : `${def.type.toLowerCase()}-${randomUUID().slice(0, 8)}`;

      const block: CanonicalBlock = {
        type: def.type,
        props: { ...validProps.data, id: elementId },
      };

      if (payload.data.parent_id) {
        const parentMatch = findBlockInTree(content, payload.data.parent_id);
        if (!parentMatch) {
          return {
            status: "rejected",
            error: `Parent element not found: ${payload.data.parent_id}`,
          };
        }
        if (parentMatch.depth >= MAX_TREE_DEPTH) {
          return {
            status: "rejected",
            error: `Nesting exceeds max depth (${MAX_TREE_DEPTH})`,
          };
        }
        const parentDef = getComponentDefinition(parentMatch.block.type);
        const targetSlot =
          payload.data.slot_name ?? parentDef?.slotFields?.[0] ?? "content";
        if (parentDef?.slotFields && !parentDef.slotFields.includes(targetSlot)) {
          return {
            status: "rejected",
            error: `Invalid slot '${targetSlot}' for ${parentMatch.block.type}`,
          };
        }
        if (
          parentDef?.allowedChildren &&
          !parentDef.allowedChildren.includes(def.type)
        ) {
          return {
            status: "rejected",
            error: `${def.type} is not allowed inside ${parentMatch.block.type}`,
          };
        }

        const existingSlot = Array.isArray(parentMatch.block.props[targetSlot])
          ? (parentMatch.block.props[targetSlot] as CanonicalBlock[])
          : [];
        const insertAt =
          payload.data.position !== undefined
            ? Math.min(payload.data.position, existingSlot.length)
            : existingSlot.length;
        existingSlot.splice(insertAt, 0, block);
        parentMatch.block.props[targetSlot] = existingSlot;
      } else {
        const insertAt =
          payload.data.position !== undefined
            ? Math.min(payload.data.position, content.length)
            : content.length;
        content.splice(insertAt, 0, block);
      }
      break;
    }

    case "update_element": {
      const payload = UpdateElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const match = findBlockInTree(content, payload.data.element_id);
      if (!match) {
        return {
          status: "rejected",
          error: `Element not found: ${payload.data.element_id}`,
        };
      }

      const def = getComponentDefinition(match.block.type);
      if (!def) {
        return {
          status: "rejected",
          error: `Unknown component: ${match.block.type}`,
        };
      }

      const mergedProps = {
        ...match.block.props,
        ...payload.data.patch,
        id: match.block.props.id,
      };
      const validProps = def.propsSchema.safeParse(mergedProps);
      if (!validProps.success) {
        return { status: "rejected", error: validProps.error.message };
      }

      match.parentArray[match.index] = {
        type: match.block.type,
        props: { ...validProps.data, id: match.block.props.id },
      };
      break;
    }

    case "move_element": {
      const payload = MoveElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const match = findBlockInTree(content, payload.data.element_id);
      if (!match) {
        return { status: "rejected", error: "Element not found" };
      }

      const [item] = match.parentArray.splice(match.index, 1);
      if (!item) {
        return { status: "rejected", error: "Failed to remove element" };
      }

      if (payload.data.new_parent_id) {
        const targetParent = findBlockInTree(content, payload.data.new_parent_id);
        if (!targetParent) {
          return { status: "rejected", error: "Target parent not found" };
        }
        const targetDef = getComponentDefinition(targetParent.block.type);
        const slotName =
          payload.data.slot_name ?? targetDef?.slotFields?.[0] ?? "content";
        const slotArr = Array.isArray(targetParent.block.props[slotName])
          ? (targetParent.block.props[slotName] as CanonicalBlock[])
          : [];
        const targetIdx = Math.min(payload.data.position, slotArr.length);
        slotArr.splice(targetIdx, 0, item);
        targetParent.block.props[slotName] = slotArr;
      } else {
        const targetIdx = Math.min(payload.data.position, content.length);
        content.splice(targetIdx, 0, item);
      }
      break;
    }

    case "delete_element": {
      const payload = DeleteElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const match = findBlockInTree(content, payload.data.element_id);
      if (!match) {
        return { status: "rejected", error: "Element not found" };
      }

      match.parentArray.splice(match.index, 1);
      break;
    }

    case "duplicate_element": {
      if (stats.totalNodes >= MAX_DOCUMENT_BLOCKS) {
        return { status: "rejected", error: "Document block limit reached" };
      }
      const payload = DuplicateElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const match = findBlockInTree(content, payload.data.element_id);
      if (!match) {
        return { status: "rejected", error: "Element not found" };
      }

      const clone = cloneBlockWithFreshIds(match.block);
      const insertAt = payload.data.target_position ?? match.index + 1;
      match.parentArray.splice(
        Math.min(insertAt, match.parentArray.length),
        0,
        clone
      );
      break;
    }

    case "replace_section": {
      const payload = ReplaceSectionPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const match = findBlockInTree(content, payload.data.section_id);
      if (!match) {
        return { status: "rejected", error: "Section not found" };
      }

      const def = getComponentDefinition(payload.data.component_type);
      if (!def) {
        return { status: "rejected", error: "Unknown component_type" };
      }

      const validProps = def.propsSchema.safeParse(payload.data.props);
      if (!validProps.success) {
        return { status: "rejected", error: validProps.error.message };
      }

      match.parentArray[match.index] = {
        type: def.type,
        props: { ...validProps.data, id: payload.data.section_id },
      };
      break;
    }

    case "update_theme": {
      break;
    }
  }

  return {
    status: "applied",
    nextDocument: {
      ...currentDocument,
      content: content as CanonicalPuckData["content"],
    },
    nextVersion: currentVersion + 1,
  };
}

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

export const MAX_DOCUMENT_BLOCKS = 150;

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

  switch (envelope.operation) {
    case "add_element": {
      if (content.length >= MAX_DOCUMENT_BLOCKS) {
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

      const insertAt =
        payload.data.position !== undefined
          ? Math.min(payload.data.position, content.length)
          : content.length;

      content.splice(insertAt, 0, block);
      break;
    }

    case "update_element": {
      const payload = UpdateElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const idx = content.findIndex(
        (b) => b.props?.id === payload.data.element_id
      );
      if (idx === -1) {
        return {
          status: "rejected",
          error: `Element not found: ${payload.data.element_id}`,
        };
      }

      const existing = content[idx]!;
      const def = getComponentDefinition(existing.type);
      if (!def) {
        return { status: "rejected", error: `Unknown component: ${existing.type}` };
      }

      const mergedProps = {
        ...existing.props,
        ...payload.data.patch,
        id: existing.props.id,
      };
      const validProps = def.propsSchema.safeParse(mergedProps);
      if (!validProps.success) {
        return { status: "rejected", error: validProps.error.message };
      }

      content[idx] = { type: existing.type, props: { ...validProps.data, id: existing.props.id } };
      break;
    }

    case "move_element": {
      const payload = MoveElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const fromIdx = content.findIndex(
        (b) => b.props?.id === payload.data.element_id
      );
      if (fromIdx === -1) {
        return { status: "rejected", error: "Element not found" };
      }

      const [item] = content.splice(fromIdx, 1);
      const targetIdx = Math.min(payload.data.position, content.length);
      content.splice(targetIdx, 0, item!);
      break;
    }

    case "delete_element": {
      const payload = DeleteElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const idx = content.findIndex(
        (b) => b.props?.id === payload.data.element_id
      );
      if (idx === -1) {
        return { status: "rejected", error: "Element not found" };
      }

      content.splice(idx, 1);
      break;
    }

    case "duplicate_element": {
      if (content.length >= MAX_DOCUMENT_BLOCKS) {
        return { status: "rejected", error: "Document block limit reached" };
      }
      const payload = DuplicateElementPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const idx = content.findIndex(
        (b) => b.props?.id === payload.data.element_id
      );
      if (idx === -1) {
        return { status: "rejected", error: "Element not found" };
      }

      const clone = structuredClone(content[idx]!);
      clone.props.id = `${clone.type.toLowerCase()}-${randomUUID().slice(0, 8)}`;
      const insertAt = payload.data.target_position ?? idx + 1;
      content.splice(Math.min(insertAt, content.length), 0, clone);
      break;
    }

    case "replace_section": {
      const payload = ReplaceSectionPayloadSchema.safeParse(envelope.payload);
      if (!payload.success) {
        return { status: "rejected", error: payload.error.message };
      }

      const idx = content.findIndex(
        (b) => b.props?.id === payload.data.section_id
      );
      if (idx === -1) {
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

      content[idx] = {
        type: def.type,
        props: { ...validProps.data, id: payload.data.section_id },
      };
      break;
    }

    case "update_theme": {
      // Theme updates are stored on project.themeJson and/or root.props; bump document version safely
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

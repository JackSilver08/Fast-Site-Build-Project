import {
  CANVAS_SCHEMA_VERSION,
  type CanvasDocument,
  type CanvasNode,
  type FlowContainerLayout,
} from "./model.ts";

export class CanvasValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Invalid canvas document: ${issues.join("; ")}`);
    this.name = "CanvasValidationError";
    this.issues = issues;
  }
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

function validateContainerLayout(
  layout: FlowContainerLayout,
  path: string,
  issues: string[]
): void {
  if (!["stack", "row", "grid"].includes(layout.display)) {
    issues.push(`${path}.display is invalid`);
  }
  if (!isFiniteNumber(layout.gap) || layout.gap < 0) {
    issues.push(`${path}.gap must be a non-negative number`);
  }
  if (!isFiniteNumber(layout.padding) || layout.padding < 0) {
    issues.push(`${path}.padding must be a non-negative number`);
  }
  if (!["start", "center", "end", "stretch"].includes(layout.align)) {
    issues.push(`${path}.align is invalid`);
  }
  if (!["start", "center", "end", "between"].includes(layout.justify)) {
    issues.push(`${path}.justify is invalid`);
  }
  if (
    layout.display === "grid" &&
    (!Number.isInteger(layout.columns) || (layout.columns ?? 0) < 1)
  ) {
    issues.push(`${path}.columns must be a positive integer for grid layout`);
  }
}

function validateNode(node: CanvasNode, path: string, issues: string[]): void {
  if (typeof node.id !== "string" || node.id.length === 0) {
    issues.push(`${path}.id must be a non-empty string`);
  }
  if (typeof node.type !== "string" || node.type.length === 0) {
    issues.push(`${path}.type must be a non-empty string`);
  }
  if (!node.props || typeof node.props !== "object" || Array.isArray(node.props)) {
    issues.push(`${path}.props must be an object`);
  }
  if (!Array.isArray(node.childIds)) {
    issues.push(`${path}.childIds must be an array`);
  } else if (new Set(node.childIds).size !== node.childIds.length) {
    issues.push(`${path}.childIds contains duplicates`);
  }
  if (typeof node.visible !== "boolean") {
    issues.push(`${path}.visible must be boolean`);
  }
  if (typeof node.locked !== "boolean") {
    issues.push(`${path}.locked must be boolean`);
  }

  if (node.layout?.mode === "freeform") {
    const frame = node.layout.frame;
    for (const key of ["x", "y", "width", "height", "rotation", "zIndex"] as const) {
      if (!isFiniteNumber(frame?.[key])) {
        issues.push(`${path}.layout.frame.${key} must be finite`);
      }
    }
    if (isFiniteNumber(frame?.width) && frame.width <= 0) {
      issues.push(`${path}.layout.frame.width must be greater than zero`);
    }
    if (isFiniteNumber(frame?.height) && frame.height <= 0) {
      issues.push(`${path}.layout.frame.height must be greater than zero`);
    }
  } else if (node.layout?.mode === "flow") {
    for (const key of ["grow", "shrink"] as const) {
      const value = node.layout[key];
      if (value !== undefined && (!isFiniteNumber(value) || value < 0)) {
        issues.push(`${path}.layout.${key} must be non-negative`);
      }
    }
    const basis = node.layout.basis;
    if (
      basis !== undefined &&
      typeof basis !== "string" &&
      !isFiniteNumber(basis)
    ) {
      issues.push(`${path}.layout.basis must be a string or finite number`);
    }
  } else {
    issues.push(`${path}.layout.mode is invalid`);
  }

  if (node.containerLayout) {
    validateContainerLayout(node.containerLayout, `${path}.containerLayout`, issues);
  }
}

export function validateCanvasDocument(document: CanvasDocument): string[] {
  const issues: string[] = [];
  if (!document || typeof document !== "object") {
    return ["document must be an object"];
  }
  if (document.schemaVersion !== CANVAS_SCHEMA_VERSION) {
    issues.push(`schemaVersion must be ${CANVAS_SCHEMA_VERSION}`);
  }
  if (typeof document.id !== "string" || document.id.length === 0) {
    issues.push("id must be a non-empty string");
  }
  if (typeof document.title !== "string") {
    issues.push("title must be a string");
  }
  if (!isFiniteNumber(document.page?.width) || document.page.width <= 0) {
    issues.push("page.width must be greater than zero");
  }
  if (!isFiniteNumber(document.page?.height) || document.page.height <= 0) {
    issues.push("page.height must be greater than zero");
  }
  for (const breakpoint of ["tablet", "mobile"] as const) {
    const height = document.page?.responsiveHeights?.[breakpoint];
    if (height !== undefined && (!isFiniteNumber(height) || height <= 0)) {
      issues.push(`page.responsiveHeights.${breakpoint} must be greater than zero`);
    }
  }
  if (typeof document.page?.background !== "string") {
    issues.push("page.background must be a string");
  }
  if (document.page?.contentLayout) {
    validateContainerLayout(document.page.contentLayout, "page.contentLayout", issues);
  }

  const rootsAreValid = Array.isArray(document.rootIds);
  if (!rootsAreValid) issues.push("rootIds must be an array");
  if (
    !document.nodes ||
    typeof document.nodes !== "object" ||
    Array.isArray(document.nodes)
  ) {
    issues.push("nodes must be an object map");
    return issues;
  }

  const keys = Object.keys(document.nodes);
  for (const id of keys) {
    const node = document.nodes[id];
    if (!node || typeof node !== "object") {
      issues.push(`nodes.${id} must be a node object`);
      continue;
    }
    if (node.id !== id) {
      issues.push(`nodes.${id}.id does not match its map key`);
    }
    validateNode(node, `nodes.${id}`, issues);
  }

  if (!rootsAreValid) return issues;
  if (new Set(document.rootIds).size !== document.rootIds.length) {
    issues.push("rootIds contains duplicates");
  }

  const visited = new Set<string>();
  const active = new Set<string>();
  const visit = (id: string, expectedParentId: string | null): void => {
    if (active.has(id)) {
      issues.push(`cycle detected at node ${id}`);
      return;
    }
    if (visited.has(id)) {
      issues.push(`node ${id} is referenced more than once`);
      return;
    }
    const node = document.nodes[id];
    if (!node || typeof node !== "object") {
      issues.push(`referenced node ${id} does not exist`);
      return;
    }
    if (node.parentId !== expectedParentId) {
      issues.push(`node ${id} has an inconsistent parentId`);
    }
    visited.add(id);
    active.add(id);
    if (Array.isArray(node.childIds)) {
      for (const childId of node.childIds) visit(childId, id);
    }
    active.delete(id);
  };

  for (const id of document.rootIds) visit(id, null);
  for (const id of keys) {
    if (!visited.has(id)) issues.push(`node ${id} is orphaned`);
  }
  return issues;
}

export function assertCanvasDocument(document: CanvasDocument): void {
  const issues = validateCanvasDocument(document);
  if (issues.length > 0) throw new CanvasValidationError(issues);
}

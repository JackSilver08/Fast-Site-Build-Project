import type { FlowContainerLayout } from "./model.ts";

export interface FlowMeasure {
  id: string;
  width: number;
  height: number;
  grow?: number;
  shrink?: number;
  basis?: number;
}

export interface FlowLayoutResult extends FlowMeasure {
  x: number;
  y: number;
}

function distributeJustify(
  available: number,
  occupied: number,
  count: number,
  justify: FlowContainerLayout["justify"],
): { offset: number; gap: number } {
  const remaining = Math.max(0, available - occupied);
  if (justify === "center") return { offset: remaining / 2, gap: 0 };
  if (justify === "end") return { offset: remaining, gap: 0 };
  if (justify === "between" && count > 1) return { offset: 0, gap: remaining / (count - 1) };
  return { offset: 0, gap: 0 };
}

/** Deterministic editor measurements for Flow containers; the browser remains the final layout authority. */
export function layoutFlowChildren(
  container: FlowContainerLayout,
  children: FlowMeasure[],
  availableWidth: number,
): FlowLayoutResult[] {
  const padding = Math.max(0, container.padding);
  const width = Math.max(0, availableWidth - padding * 2);
  if (children.length === 0) return [];
  if (container.display === "grid") {
    const columns = Math.max(1, Math.floor(container.columns ?? 1));
    const cellWidth = Math.max(0, (width - container.gap * (columns - 1)) / columns);
    const rowHeights: number[] = [];
    children.forEach((child, index) => {
      const row = Math.floor(index / columns);
      rowHeights[row] = Math.max(rowHeights[row] ?? 0, child.height);
    });
    return children.map((child, index) => ({
      ...child,
      x: padding + (index % columns) * (cellWidth + container.gap),
      y: padding + rowHeights.slice(0, Math.floor(index / columns)).reduce((sum, height) => sum + height + container.gap, 0),
      width: cellWidth,
    }));
  }
  const isRow = container.display === "row";
  const mainSize = isRow ? width : Number.POSITIVE_INFINITY;
  const baseSizes = children.map((child) => Math.max(0, child.basis ?? (isRow ? child.width : child.height)));
  const occupied = baseSizes.reduce((sum, size) => sum + size, 0) + container.gap * Math.max(0, children.length - 1);
  const growTotal = children.reduce((sum, child) => sum + Math.max(0, child.grow ?? 0), 0);
  const extra = Number.isFinite(mainSize) ? Math.max(0, mainSize - occupied) : 0;
  const sizes = baseSizes.map((size, index) => size + (growTotal > 0 ? extra * Math.max(0, children[index]!.grow ?? 0) / growTotal : 0));
  const justified = distributeJustify(mainSize, sizes.reduce((sum, size) => sum + size, 0) + container.gap * Math.max(0, children.length - 1), children.length, container.justify);
  let cursor = padding + justified.offset;
  return children.map((child, index) => {
    const main = sizes[index]!;
    const cross = isRow ? child.height : child.width;
    const crossAvailable = isRow ? Math.max(0, 0) : width;
    const alignOffset = container.align === "center" ? Math.max(0, (crossAvailable - cross) / 2) : container.align === "end" ? Math.max(0, crossAvailable - cross) : 0;
    const result = {
      ...child,
      x: isRow ? cursor : padding + alignOffset,
      y: isRow ? padding + alignOffset : cursor,
      width: isRow ? main : child.width,
      height: isRow ? child.height : main,
    };
    cursor += main + container.gap + justified.gap;
    return result;
  });
}

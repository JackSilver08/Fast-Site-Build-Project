import type { ElementFrame, ElementLayerMeta } from "./style-schema";
import { getBlockSlotKeys } from "./tree-utils";
import type { CanonicalBlock, CanonicalPuckData } from "./types";

export interface LayerNode {
  id: string;
  type: string;
  name: string;
  parentId: string | null;
  zoneCompound: string;
  slotKey: string | null;
  index: number;
  siblingCount: number;
  depth: number;
  isFreeformChild: boolean;
  hidden: boolean;
  locked: boolean;
  children: LayerNode[];
}

const DEFAULT_VIETNAMESE_NAMES: Record<string, string> = {
  HeaderNavbar: "Thanh đầu trang",
  NavLink: "Nút điều hướng",
  Footer: "Chân trang",
  Container: "Khung chứa nội dung",
  FlexBox: "Bố cục ngang/dọc",
  Columns: "Chia cột",
  FreeformFrame: "Khung thiết kế tự do",
  GroupBlock: "Nhóm đối tượng",
  HeroSection: "Phần giới thiệu nổi bật",
  FeaturesSection: "Giới thiệu tính năng",
  PricingSection: "Bảng giá",
  Button: "Nút bấm",
  Heading: "Tiêu đề",
  TextBlock: "Đoạn văn bản",
  ImageBlock: "Hình ảnh",
  ShapeBlock: "Hình khối",
  IconBlock: "Biểu tượng",
  VideoBlock: "Video",
  Spacer: "Khoảng cách trống",
  Divider: "Đường kẻ phân cách",
  ContactForm: "Biểu mẫu liên hệ",
  ModalDialog: "Cửa sổ bật lên",
  TabsSection: "Tab chuyển nội dung",
  AccordionSection: "Nội dung thu gọn/mở rộng",
  Badge: "Nhãn nội dung",
  Testimonial: "Đánh giá khách hàng",
  Card: "Thẻ nội dung",
};

export function getDefaultLayerName(block: CanonicalBlock): string {
  const layerMeta = block.props?.layer as ElementLayerMeta | undefined;
  if (layerMeta?.name && layerMeta.name.trim()) {
    return layerMeta.name.trim();
  }
  const candidate =
    (typeof block.props?.headline === "string" && block.props.headline) ||
    (typeof block.props?.sectionTitle === "string" && block.props.sectionTitle) ||
    (typeof block.props?.title === "string" && block.props.title) ||
    (typeof block.props?.text === "string" && block.props.text) ||
    (typeof block.props?.content === "string" && block.props.content) ||
    (typeof block.props?.label === "string" && block.props.label) ||
    (typeof block.props?.brandText === "string" && block.props.brandText) ||
    (typeof block.props?.alt === "string" && block.props.alt) ||
    "";

  const baseTypeLabel = DEFAULT_VIETNAMESE_NAMES[block.type] ?? block.type;
  const trimmed = candidate.trim();
  if (!trimmed) return baseTypeLabel;
  return trimmed.length > 26 ? `${trimmed.slice(0, 26)}…` : trimmed;
}

export function buildLayerTree(data: CanonicalPuckData): LayerNode[] {
  const buildList = (
    list: unknown,
    parentId: string | null,
    parentType: string | null,
    slotKey: string | null,
    depth: number
  ): LayerNode[] => {
    if (!Array.isArray(list)) return [];
    const zoneCompound = parentId && slotKey ? `${parentId}:${slotKey}` : "root:default-zone";
    const isFreeformChild =
      parentType === "FreeformFrame" || parentType === "GroupBlock";

    const nodes: LayerNode[] = [];
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!raw || typeof raw !== "object" || !("type" in raw)) continue;
      const block = raw as CanonicalBlock;
      const id = String(block.props?.id ?? `${block.type}-${i}`);
      const layerMeta = block.props?.layer as ElementLayerMeta | undefined;

      const children: LayerNode[] = [];
      for (const childSlotKey of getBlockSlotKeys(block)) {
        const nested = buildList(
          block.props?.[childSlotKey],
          id,
          block.type,
          childSlotKey,
          depth + 1
        );
        children.push(...nested);
      }

      nodes.push({
        id,
        type: block.type,
        name: getDefaultLayerName(block),
        parentId,
        zoneCompound,
        slotKey,
        index: i,
        siblingCount: list.length,
        depth,
        isFreeformChild,
        hidden: Boolean(layerMeta?.hidden),
        locked: Boolean(layerMeta?.locked),
        children,
      });
    }
    return nodes;
  };

  return buildList(data.content, null, null, null, 0);
}

export function findLayerNode(tree: LayerNode[], id: string): LayerNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    const found = findLayerNode(node.children, id);
    if (found) return found;
  }
  return null;
}

function mapSiblingListInData(
  data: CanonicalPuckData,
  zoneCompound: string,
  transform: (list: CanonicalBlock[]) => CanonicalBlock[]
): CanonicalPuckData {
  if (zoneCompound === "root:default-zone") {
    return {
      ...data,
      content: transform([...(data.content ?? [])]),
    };
  }

  const colonIdx = zoneCompound.indexOf(":");
  if (colonIdx === -1) return data;
  const parentId = zoneCompound.slice(0, colonIdx);
  const slotKey = zoneCompound.slice(colonIdx + 1);

  const mapBlocks = (list: CanonicalBlock[]): [CanonicalBlock[], boolean] => {
    let changed = false;
    const nextList = list.map((block) => {
      if (block.props?.id === parentId) {
        const currentSlot = Array.isArray(block.props?.[slotKey])
          ? (block.props[slotKey] as CanonicalBlock[])
          : [];
        changed = true;
        return {
          ...block,
          props: {
            ...block.props,
            [slotKey]: transform([...currentSlot]),
          },
        };
      }
      for (const k of getBlockSlotKeys(block)) {
        const arr = block.props?.[k];
        if (Array.isArray(arr)) {
          const [updatedChildren, hit] = mapBlocks(arr as CanonicalBlock[]);
          if (hit) {
            changed = true;
            return {
              ...block,
              props: {
                ...block.props,
                [k]: updatedChildren,
              },
            };
          }
        }
      }
      return block;
    });
    return [nextList, changed];
  };

  const [nextContent, didChange] = mapBlocks([...(data.content ?? [])]);
  if (!didChange) return data;
  return {
    ...data,
    content: nextContent,
  };
}

export function reorderSiblingInData(
  data: CanonicalPuckData,
  opts: { zoneCompound: string; fromIndex: number; toIndex: number }
): CanonicalPuckData {
  const { zoneCompound, fromIndex, toIndex } = opts;
  if (fromIndex === toIndex) return data;

  return mapSiblingListInData(data, zoneCompound, (list) => {
    if (
      fromIndex < 0 ||
      fromIndex >= list.length ||
      toIndex < 0 ||
      toIndex >= list.length
    ) {
      return list;
    }
    const [moved] = list.splice(fromIndex, 1);
    if (!moved) return list;
    list.splice(toIndex, 0, moved);
    return list;
  });
}

export function updateBlockPropsInData(
  data: CanonicalPuckData,
  id: string,
  updater: (props: Record<string, unknown>) => Record<string, unknown>
): CanonicalPuckData {
  const mapList = (list: CanonicalBlock[]): [CanonicalBlock[], boolean] => {
    let changed = false;
    const next = list.map((block) => {
      if (block.props?.id === id) {
        changed = true;
        const nextProps = updater((block.props ?? {}) as Record<string, unknown>);
        return {
          ...block,
          props: {
            ...nextProps,
            id,
          },
        };
      }
      for (const k of getBlockSlotKeys(block)) {
        const arr = block.props?.[k];
        if (Array.isArray(arr)) {
          const [nextChildren, hit] = mapList(arr as CanonicalBlock[]);
          if (hit) {
            changed = true;
            return {
              ...block,
              props: {
                ...block.props,
                [k]: nextChildren,
              },
            };
          }
        }
      }
      return block;
    });
    return [next, changed];
  };

  const [nextContent, didChange] = mapList([...(data.content ?? [])]);
  if (!didChange) return data;
  return {
    ...data,
    content: nextContent,
  };
}

export function updateLayerMetaInData(
  data: CanonicalPuckData,
  id: string,
  patch: Partial<ElementLayerMeta>
): CanonicalPuckData {
  return updateBlockPropsInData(data, id, (props) => ({
    ...props,
    layer: {
      ...((props.layer as ElementLayerMeta | undefined) ?? {}),
      ...patch,
    },
  }));
}

export function cloneBlockIdsForLayer(
  block: CanonicalBlock,
  idFactory: (type: string) => string
): CanonicalBlock {
  const cloneNode = (node: CanonicalBlock, isTop: boolean): CanonicalBlock => {
    const newId = idFactory(node.type);
    const propsCopy: Record<string, unknown> = { ...(node.props ?? {}), id: newId };
    if (isTop && propsCopy.frame && typeof propsCopy.frame === "object") {
      const f = propsCopy.frame as ElementFrame;
      if (typeof f.x === "number" || typeof f.y === "number") {
        propsCopy.frame = {
          ...f,
          x: typeof f.x === "number" ? f.x + 20 : f.x,
          y: typeof f.y === "number" ? f.y + 20 : f.y,
        };
      }
    }
    for (const slotKey of getBlockSlotKeys(node)) {
      const arr = node.props?.[slotKey];
      if (Array.isArray(arr)) {
        propsCopy[slotKey] = (arr as CanonicalBlock[]).map((c) =>
          cloneNode(c, false)
        );
      }
    }
    return {
      ...node,
      props: propsCopy as CanonicalBlock["props"],
    };
  };

  return cloneNode(block, true);
}

export function duplicateBlockInData(
  data: CanonicalPuckData,
  id: string,
  idFactory: (type: string) => string = (t) =>
    `${t}-${Math.random().toString(36).slice(2, 9)}`
): { data: CanonicalPuckData; newId: string | null } {
  const tree = buildLayerTree(data);
  const node = findLayerNode(tree, id);
  if (!node) return { data, newId: null };

  let newId: string | null = null;
  const nextData = mapSiblingListInData(data, node.zoneCompound, (list) => {
    const source = list[node.index];
    if (!source) return list;
    const cloned = cloneBlockIdsForLayer(source, idFactory);
    newId = String(cloned.props.id);
    list.splice(node.index + 1, 0, cloned);
    return list;
  });

  return { data: nextData, newId };
}

export function removeBlockInData(
  data: CanonicalPuckData,
  id: string
): CanonicalPuckData {
  const tree = buildLayerTree(data);
  const node = findLayerNode(tree, id);
  if (!node) return data;

  return mapSiblingListInData(data, node.zoneCompound, (list) => {
    list.splice(node.index, 1);
    return list;
  });
}

export function groupSiblingsInData(
  data: CanonicalPuckData,
  selectedIds: string[],
  idFactory: (type: string) => string = (t) =>
    `${t}-${Math.random().toString(36).slice(2, 9)}`
): { data: CanonicalPuckData; groupId: string | null } {
  const uniqueIds = Array.from(new Set(selectedIds));
  if (uniqueIds.length < 2) return { data, groupId: null };

  const tree = buildLayerTree(data);
  const nodes = uniqueIds
    .map((id) => findLayerNode(tree, id))
    .filter((n): n is LayerNode => Boolean(n));

  if (nodes.length !== uniqueIds.length) return { data, groupId: null };
  const firstZone = nodes[0]!.zoneCompound;
  if (!nodes.every((n) => n.zoneCompound === firstZone)) {
    return { data, groupId: null };
  }

  const isInsideFreeform = nodes[0]!.isFreeformChild;
  const idSet = new Set(uniqueIds);
  const groupId = idFactory("GroupBlock");

  const nextData = mapSiblingListInData(data, firstZone, (list) => {
    const picked: CanonicalBlock[] = [];
    let insertAt = list.length;

    const remaining: CanonicalBlock[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i]!;
      if (idSet.has(String(item.props?.id))) {
        if (picked.length === 0) insertAt = i;
        picked.push(item);
      } else {
        remaining.push(item);
      }
    }

    if (picked.length < 2) return list;

    let groupFrame: ElementFrame | undefined;
    let groupChildren = picked;

    if (isInsideFreeform) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const child of picked) {
        const f = (child.props?.frame as ElementFrame | undefined) ?? {};
        const x = f.x ?? 24;
        const y = f.y ?? 24;
        const w = f.w ?? 260;
        const h = f.h ?? 80;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + w);
        maxY = Math.max(maxY, y + h);
      }
      if (!Number.isFinite(minX)) minX = 24;
      if (!Number.isFinite(minY)) minY = 24;
      const groupW = Math.max(80, Math.round(maxX - minX));
      const groupH = Math.max(60, Math.round(maxY - minY));

      groupFrame = { x: Math.round(minX), y: Math.round(minY), w: groupW, h: groupH, rotate: 0 };
      groupChildren = picked.map((child) => {
        const f = (child.props?.frame as ElementFrame | undefined) ?? {};
        return {
          ...child,
          props: {
            ...child.props,
            frame: {
              ...f,
              x: Math.round((f.x ?? minX) - minX),
              y: Math.round((f.y ?? minY) - minY),
            },
          },
        };
      });
    }

    const groupBlock: CanonicalBlock = {
      type: "GroupBlock",
      props: {
        id: groupId,
        mode: isInsideFreeform ? "freeform" : "stack",
        layer: { name: `Nhóm (${picked.length} lớp)` },
        ...(groupFrame ? { frame: groupFrame } : {}),
        items: groupChildren,
      },
    };

    const clampedIndex = Math.min(insertAt, remaining.length);
    remaining.splice(clampedIndex, 0, groupBlock);
    return remaining;
  });

  return { data: nextData, groupId };
}

export function ungroupBlockInData(
  data: CanonicalPuckData,
  groupId: string
): { data: CanonicalPuckData; childIds: string[] } {
  const tree = buildLayerTree(data);
  const groupNode = findLayerNode(tree, groupId);
  if (!groupNode || groupNode.type !== "GroupBlock") {
    return { data, childIds: [] };
  }

  const childIds: string[] = [];
  const nextData = mapSiblingListInData(data, groupNode.zoneCompound, (list) => {
    const idx = list.findIndex((b) => b.props?.id === groupId);
    if (idx === -1) return list;
    const groupBlock = list[idx]!;
    const groupFrame = (groupBlock.props?.frame as ElementFrame | undefined) ?? {};
    const children = Array.isArray(groupBlock.props?.items)
      ? (groupBlock.props.items as CanonicalBlock[])
      : [];

    const restored = children.map((child) => {
      childIds.push(String(child.props?.id ?? ""));
      if (groupNode.isFreeformChild) {
        const cf = (child.props?.frame as ElementFrame | undefined) ?? {};
        return {
          ...child,
          props: {
            ...child.props,
            frame: {
              ...cf,
              x: Math.round((cf.x ?? 0) + (groupFrame.x ?? 0)),
              y: Math.round((cf.y ?? 0) + (groupFrame.y ?? 0)),
            },
          },
        };
      }
      return child;
    });

    list.splice(idx, 1, ...restored);
    return list;
  });

  return { data: nextData, childIds };
}

import type {
  CanonicalBlock,
  CanonicalPuckData,
  FlowEditorTargetOption,
} from "./types";

const KNOWN_SLOT_KEYS = [
  "navItems",
  "links",
  "content",
  "items",
  "col1",
  "col2",
  "col3",
  "extraActions",
  "body",
];

export function getBlockSlotKeys(block: CanonicalBlock): string[] {
  const keys = new Set<string>();
  for (const key of KNOWN_SLOT_KEYS) {
    if (Array.isArray(block.props?.[key])) {
      keys.add(key);
    }
  }
  for (const [key, value] of Object.entries(block.props ?? {})) {
    if (
      Array.isArray(value) &&
      value.length > 0 &&
      typeof value[0] === "object" &&
      value[0] !== null &&
      "type" in value[0] &&
      "props" in value[0]
    ) {
      keys.add(key);
    }
  }
  return Array.from(keys);
}

export function walkPuckBlocks(
  data: CanonicalPuckData,
  visitor: (block: CanonicalBlock, depth: number) => void
): void {
  const visitList = (list: unknown, depth: number) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || typeof item !== "object" || !("type" in item)) continue;
      const block = item as CanonicalBlock;
      visitor(block, depth);
      for (const slotKey of getBlockSlotKeys(block)) {
        visitList(block.props?.[slotKey], depth + 1);
      }
    }
  };

  visitList(data.content, 1);
}

export function extractFlowTargetsFromDocument(data: CanonicalPuckData): {
  targets: FlowEditorTargetOption[];
  modals: Array<{ modalId: string; title: string }>;
} {
  const targets: FlowEditorTargetOption[] = [];
  const modals: Array<{ modalId: string; title: string }> = [];

  walkPuckBlocks(data, (block) => {
    const id = block.props?.id;
    if (!id) return;
    const labelProp =
      (block.props.headline as string | undefined) ||
      (block.props.sectionTitle as string | undefined) ||
      (block.props.title as string | undefined) ||
      (block.props.text as string | undefined) ||
      (block.props.label as string | undefined) ||
      block.type;

    targets.push({
      id,
      type: block.type,
      label: String(labelProp).slice(0, 36),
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

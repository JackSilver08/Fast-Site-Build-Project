import type { Slot } from "@puckeditor/core";
import { z } from "zod";
import { InteractionFlowsArraySchema } from "./flow-schema";
import { ElementVisualStyleSchema } from "./style-schema";
import type { ComponentCatalogEntry } from "./types";

export const SlotArraySchema = z
  .array(z.any())
  .default([]) as unknown as z.ZodType<Slot, z.ZodTypeDef, any>;

export const FormFieldItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  label: z.string().min(1).max(100),
  type: z.enum(["text", "email", "tel", "textarea", "select", "checkbox"]),
  placeholder: z.string().max(200).optional(),
  required: z.boolean().optional(),
  optionsText: z.string().max(400).optional(),
});
export type FormFieldDefinition = z.infer<typeof FormFieldItemSchema>;

export const DEFAULT_CONTACT_FORM_FIELDS: FormFieldDefinition[] = [
  {
    id: "field-name",
    name: "name",
    label: "Họ và tên",
    type: "text",
    placeholder: "Nguyễn Văn A",
    required: true,
  },
  {
    id: "field-email",
    name: "email",
    label: "Email hoặc số điện thoại",
    type: "email",
    placeholder: "email@domain.com",
    required: true,
  },
  {
    id: "field-message",
    name: "message",
    label: "Nội dung tư vấn",
    type: "textarea",
    placeholder: "Mô tả nhu cầu của bạn...",
    required: false,
  },
];

export const NavLinkPropsSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1).max(60),
  href: z.string().max(300).default("#"),
  variant: z.enum(["link", "pill", "outline"]).default("link"),
  visualStyle: ElementVisualStyleSchema.optional(),
  interactions: InteractionFlowsArraySchema,
});
export type NavLinkProps = z.infer<typeof NavLinkPropsSchema>;

export const HeaderNavbarPropsSchema = z.object({
  id: z.string().optional(),
  brandText: z.string().min(1).max(80),
  layout: z.enum(["left-right", "left-center", "stacked"]).default("left-right"),
  sticky: z.boolean().default(true),
  themeTone: z.enum(["light", "dark"]).default("light"),
  visualStyle: ElementVisualStyleSchema.optional(),
  navItems: SlotArraySchema,
  slotManager: z.any().optional(),
});
export type HeaderNavbarProps = z.infer<typeof HeaderNavbarPropsSchema>;

export const FooterPropsSchema = z.object({
  id: z.string().optional(),
  brandName: z.string().min(1).max(80),
  copyright: z.string().max(180),
  visualStyle: ElementVisualStyleSchema.optional(),
  links: SlotArraySchema,
  slotManager: z.any().optional(),
});
export type FooterProps = z.infer<typeof FooterPropsSchema>;

export const ContainerPropsSchema = z.object({
  id: z.string().optional(),
  maxWidth: z.enum(["4xl", "6xl", "full"]).default("6xl"),
  paddingY: z.enum(["sm", "md", "lg"]).default("md"),
  backgroundTone: z.enum(["white", "slate", "dark"]).default("white"),
  visualStyle: ElementVisualStyleSchema.optional(),
  content: SlotArraySchema,
});
export type ContainerProps = z.infer<typeof ContainerPropsSchema>;

export const FlexBoxPropsSchema = z.object({
  id: z.string().optional(),
  direction: z.enum(["row", "column"]).default("row"),
  wrap: z.enum(["wrap", "nowrap"]).default("wrap"),
  justify: z.enum(["start", "center", "between", "end"]).default("start"),
  align: z.enum(["start", "center", "end", "stretch"]).default("center"),
  gap: z.number().min(0).max(80).default(16),
  visualStyle: ElementVisualStyleSchema.optional(),
  items: SlotArraySchema,
  slotManager: z.any().optional(),
});
export type FlexBoxProps = z.infer<typeof FlexBoxPropsSchema>;

export const ColumnsPropsSchema = z.object({
  id: z.string().optional(),
  columnCount: z.enum(["2", "3"]).optional(),
  layoutRatio: z
    .enum(["50-50", "33-67", "67-33", "33-33-33", "25-50-25"])
    .default("50-50"),
  gap: z.enum(["sm", "md", "lg"]).default("md"),
  visualStyle: ElementVisualStyleSchema.optional(),
  col1: SlotArraySchema,
  col2: SlotArraySchema,
  col3: SlotArraySchema,
});
export type ColumnsProps = z.infer<typeof ColumnsPropsSchema>;

export const ButtonPropsSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1).max(60),
  variant: z.enum(["primary", "secondary", "outline"]).default("primary"),
  size: z.enum(["sm", "md", "lg"]).default("md"),
  align: z.enum(["left", "center", "right"]).default("left"),
  visualStyle: ElementVisualStyleSchema.optional(),
  interactions: InteractionFlowsArraySchema,
});
export type ButtonProps = z.infer<typeof ButtonPropsSchema>;

export const HeadingPropsSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1).max(160),
  level: z.enum(["h1", "h2", "h3"]).default("h2"),
  align: z.enum(["left", "center", "right"]).default("left"),
  visualStyle: ElementVisualStyleSchema.optional(),
});
export type HeadingProps = z.infer<typeof HeadingPropsSchema>;

export const TextBlockPropsSchema = z.object({
  id: z.string().optional(),
  content: z.string().min(1).max(2000),
  align: z.enum(["left", "center", "right"]).default("left"),
  visualStyle: ElementVisualStyleSchema.optional(),
});
export type TextBlockProps = z.infer<typeof TextBlockPropsSchema>;

export const ImageBlockPropsSchema = z.object({
  id: z.string().optional(),
  src: z.string().min(1).max(500),
  alt: z.string().max(200),
  rounded: z.enum(["none", "md", "xl"]).default("xl"),
  layerMode: z.enum(["flow", "front", "behind", "background"]).default("flow"),
  anchor: z
    .enum(["center", "top-left", "top-right", "bottom-left", "bottom-right"])
    .default("center"),
  widthPercent: z.number().min(10).max(100).default(100),
  opacity: z.number().min(10).max(100).default(100),
  caption: z.string().max(200).optional(),
  visualStyle: ElementVisualStyleSchema.optional(),
});
export type ImageBlockProps = z.infer<typeof ImageBlockPropsSchema>;

export const SpacerPropsSchema = z.object({
  id: z.string().optional(),
  height: z.enum(["sm", "md", "lg", "xl"]).default("md"),
});
export type SpacerProps = z.infer<typeof SpacerPropsSchema>;

export const DividerPropsSchema = z.object({
  id: z.string().optional(),
  lineStyle: z.enum(["solid", "dashed"]).default("solid"),
});
export type DividerProps = z.infer<typeof DividerPropsSchema>;

export const HeroPropsSchema = z.object({
  id: z.string().optional(),
  headline: z.string().min(1).max(160),
  subheadline: z.string().max(400),
  ctaText: z.string().min(1).max(60),
  ctaHref: z.string().min(1).max(200),
  alignment: z.enum(["left", "center"]).default("center"),
  themeVariant: z.enum(["dark", "light", "gradient"]).default("dark"),
  visualStyle: ElementVisualStyleSchema.optional(),
  ctaStyle: ElementVisualStyleSchema.optional(),
  ctaInteractions: InteractionFlowsArraySchema,
  extraActions: SlotArraySchema,
  slotManager: z.any().optional(),
});
export type HeroProps = z.infer<typeof HeroPropsSchema>;

export const FeaturesPropsSchema = z.object({
  id: z.string().optional(),
  sectionTitle: z.string().min(1).max(120),
  visualStyle: ElementVisualStyleSchema.optional(),
  items: z
    .array(
      z.object({
        title: z.string().min(1).max(80),
        description: z.string().min(1).max(240),
      })
    )
    .min(1)
    .max(6),
});
export type FeaturesProps = z.infer<typeof FeaturesPropsSchema>;

export const PricingPropsSchema = z.object({
  id: z.string().optional(),
  sectionTitle: z.string().min(1).max(120),
  visualStyle: ElementVisualStyleSchema.optional(),
  plans: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        price: z.string().min(1).max(40),
        description: z.string().max(180),
        ctaLabel: z.string().min(1).max(50),
        highlighted: z.boolean().default(false),
      })
    )
    .min(1)
    .max(4),
});
export type PricingProps = z.infer<typeof PricingPropsSchema>;

export const ContactFormPropsSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(120),
  submitLabel: z.string().min(1).max(60).default("Gửi liên hệ"),
  endpointUrl: z.string().max(300).optional(),
  buttonColor: z.string().max(60).optional(),
  visualStyle: ElementVisualStyleSchema.optional(),
  fields: z.array(FormFieldItemSchema).default(DEFAULT_CONTACT_FORM_FIELDS),
});
export type ContactFormProps = z.infer<typeof ContactFormPropsSchema>;

export const ModalDialogPropsSchema = z.object({
  id: z.string().optional(),
  modalId: z.string().min(1).max(60).default("popup-1"),
  title: z.string().min(1).max(120),
  body: SlotArraySchema,
});
export type ModalDialogProps = z.infer<typeof ModalDialogPropsSchema>;

export const TabsSectionPropsSchema = z.object({
  id: z.string().optional(),
  visualStyle: ElementVisualStyleSchema.optional(),
  tabs: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        content: z.string().min(1).max(1000),
      })
    )
    .min(1)
    .max(6),
});
export type TabsSectionProps = z.infer<typeof TabsSectionPropsSchema>;

export const AccordionPropsSchema = z.object({
  id: z.string().optional(),
  sectionTitle: z.string().min(1).max(120),
  visualStyle: ElementVisualStyleSchema.optional(),
  items: z
    .array(
      z.object({
        question: z.string().min(1).max(200),
        answer: z.string().min(1).max(1000),
      })
    )
    .min(1)
    .max(10),
});
export type AccordionProps = z.infer<typeof AccordionPropsSchema>;

export const COMPONENT_CATALOG: ComponentCatalogEntry<any>[] = [
  {
    type: "HeaderNavbar",
    label: "Header Navbar",
    category: "navigation",
    aiDescription:
      "Top website navigation bar with brand title, customizable style/layout, and horizontal slot for NavLink or Button items.",
    exportKind: "client-interactive",
    slotFields: ["navItems"],
    allowedChildren: ["NavLink", "Button"],
    propsSchema: HeaderNavbarPropsSchema,
  },
  {
    type: "NavLink",
    label: "Nút điều hướng (NavLink)",
    category: "navigation",
    aiDescription:
      "Navigation link or button inside Header/Footer with customizable colors, font size, and Click Flow.",
    exportKind: "client-interactive",
    propsSchema: NavLinkPropsSchema,
  },
  {
    type: "Footer",
    label: "Footer",
    category: "navigation",
    aiDescription: "Website footer with copyright, customizable background/text colors, and link slot.",
    exportKind: "static",
    slotFields: ["links"],
    allowedChildren: ["NavLink", "TextBlock"],
    propsSchema: FooterPropsSchema,
  },
  {
    type: "Container",
    label: "Container (Khối chứa)",
    category: "layout",
    aiDescription: "Flexible section container wrapping nested child components.",
    exportKind: "static",
    slotFields: ["content"],
    propsSchema: ContainerPropsSchema,
  },
  {
    type: "FlexBox",
    label: "FlexBox (Xếp Ngang/Dọc)",
    category: "layout",
    aiDescription: "Flexible row/column flexbox container with wrap, alignment, and gap controls.",
    exportKind: "static",
    slotFields: ["items"],
    propsSchema: FlexBoxPropsSchema,
  },
  {
    type: "Columns",
    label: "Columns (Chia cột)",
    category: "layout",
    aiDescription:
      "Responsive 2-column or 3-column layout with configurable column ratios (50/50, 33/67, 67/33, 25/50/25).",
    exportKind: "static",
    slotFields: ["col1", "col2", "col3"],
    propsSchema: ColumnsPropsSchema,
  },
  {
    type: "HeroSection",
    label: "Hero Section",
    category: "sections",
    aiDescription:
      "Primary hero banner with headline, supporting copy, customizable colors/typography, primary CTA with Flow, and extra action slot.",
    exportKind: "static",
    slotFields: ["extraActions"],
    allowedChildren: ["Button", "NavLink"],
    propsSchema: HeroPropsSchema,
  },
  {
    type: "FeaturesSection",
    label: "Features Grid",
    category: "sections",
    aiDescription: "Grid of 2-6 service or value-proposition cards.",
    exportKind: "static",
    propsSchema: FeaturesPropsSchema,
  },
  {
    type: "PricingSection",
    label: "Bảng giá (Pricing)",
    category: "sections",
    aiDescription: "Pricing table with 1-4 service packages.",
    exportKind: "static",
    propsSchema: PricingPropsSchema,
  },
  {
    type: "Button",
    label: "Button (Nút bấm)",
    category: "basic",
    aiDescription:
      "Interactive button with customizable colors, radius, typography, and Click Flow actions.",
    exportKind: "client-interactive",
    propsSchema: ButtonPropsSchema,
  },
  {
    type: "Heading",
    label: "Heading",
    category: "basic",
    aiDescription: "Standalone heading with custom font, size (px), weight, color, and alignment.",
    exportKind: "static",
    propsSchema: HeadingPropsSchema,
  },
  {
    type: "TextBlock",
    label: "Text Block",
    category: "basic",
    aiDescription: "Paragraph body text block with custom typography and color.",
    exportKind: "static",
    propsSchema: TextBlockPropsSchema,
  },
  {
    type: "ImageBlock",
    label: "Image (Hình ảnh)",
    category: "basic",
    aiDescription: "Responsive image block with optional caption and border radius.",
    exportKind: "static",
    propsSchema: ImageBlockPropsSchema,
  },
  {
    type: "Spacer",
    label: "Spacer (Khoảng trống)",
    category: "basic",
    aiDescription: "Vertical spacing helper block.",
    exportKind: "static",
    propsSchema: SpacerPropsSchema,
  },
  {
    type: "Divider",
    label: "Divider (Đường kẻ)",
    category: "basic",
    aiDescription: "Horizontal divider line.",
    exportKind: "static",
    propsSchema: DividerPropsSchema,
  },
  {
    type: "ContactForm",
    label: "Contact Form",
    category: "interactive",
    aiDescription:
      "Dynamic form with customizable fields (text, email, tel, textarea, select, checkbox), colors, and endpointUrl.",
    exportKind: "backend-dependent",
    propsSchema: ContactFormPropsSchema,
  },
  {
    type: "ModalDialog",
    label: "Popup / Modal",
    category: "interactive",
    aiDescription:
      "Popup dialog triggered by open_modal Flow on any Button or NavLink.",
    exportKind: "client-interactive",
    slotFields: ["body"],
    propsSchema: ModalDialogPropsSchema,
  },
  {
    type: "TabsSection",
    label: "Tabs (Chuyển tab)",
    category: "interactive",
    aiDescription: "Interactive tabbed content section.",
    exportKind: "client-interactive",
    propsSchema: TabsSectionPropsSchema,
  },
  {
    type: "AccordionSection",
    label: "FAQ / Accordion",
    category: "interactive",
    aiDescription: "Expandable FAQ / Accordion section.",
    exportKind: "client-interactive",
    propsSchema: AccordionPropsSchema,
  },
];

const catalogMap = new Map<string, ComponentCatalogEntry<any>>(
  COMPONENT_CATALOG.map((c) => [c.type, c])
);

export function getComponentDefinition(
  type: string
): ComponentCatalogEntry<any> | undefined {
  return catalogMap.get(type);
}

export function getRegisteredComponentTypes(): string[] {
  return Array.from(catalogMap.keys());
}

export function getRegistryCatalogSummary(): string {
  return COMPONENT_CATALOG.map(
    (c) =>
      `- ${c.type} (${c.category}, export=${c.exportKind}${
        c.slotFields ? `, slots=[${c.slotFields.join(",")}]` : ""
      }): ${c.aiDescription}`
  ).join("\n");
}

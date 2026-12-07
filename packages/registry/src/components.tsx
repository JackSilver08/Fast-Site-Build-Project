"use client";

import { useState } from "react";
import type {
  DefaultComponentProps,
  Fields,
  PuckComponent,
  Slot,
} from "@puckeditor/core";
import {
  AccordionPropsSchema,
  ButtonPropsSchema,
  ColumnsPropsSchema,
  ContactFormPropsSchema,
  ContainerPropsSchema,
  DEFAULT_CONTACT_FORM_FIELDS,
  DividerPropsSchema,
  FeaturesPropsSchema,
  FlexBoxPropsSchema,
  FooterPropsSchema,
  HeaderNavbarPropsSchema,
  HeadingPropsSchema,
  HeroPropsSchema,
  ImageBlockPropsSchema,
  ModalDialogPropsSchema,
  NavLinkPropsSchema,
  PricingPropsSchema,
  SpacerPropsSchema,
  TabsSectionPropsSchema,
  TextBlockPropsSchema,
  type AccordionProps,
  type ButtonProps,
  type ColumnsProps,
  type ContactFormProps,
  type ContainerProps,
  type DividerProps,
  type FeaturesProps,
  type FlexBoxProps,
  type FooterProps,
  type HeaderNavbarProps,
  type HeadingProps,
  type HeroProps,
  type ImageBlockProps,
  type ModalDialogProps,
  type NavLinkProps,
  type PricingProps,
  type SpacerProps,
  type TabsSectionProps,
  type TextBlockProps,
} from "./catalog";
import { createColorPickerField } from "./fields/color-field";
import { createFormFieldsBuilder } from "./fields/form-builder-field";
import { createSlotManagerField } from "./fields/slot-manager-field";
import { createSpacingBoxField } from "./fields/spacing-box-field";
import { createTypographyField } from "./fields/typography-field";
import { createFlowEditorField } from "./flow-field";
import { handleElementClickFlow } from "./flow-runtime";
import { describeFlowsBadge } from "./flow-schema";
import { InlineText } from "./inline-edit";
import { getElementStyleObject } from "./style-schema";
import type { RegistryComponentDefinition } from "./types";

interface TypedPuckConfig<TProps extends DefaultComponentProps> {
  label?: string;
  fields?: Fields<TProps>;
  defaultProps?: TProps;
  render: PuckComponent<TProps>;
}

function defineRegistryComponent<TProps extends DefaultComponentProps>(
  def: Omit<RegistryComponentDefinition<TProps>, "puckConfig"> & {
    puckConfig: TypedPuckConfig<TProps>;
  }
): RegistryComponentDefinition<TProps> {
  return def as unknown as RegistryComponentDefinition<TProps>;
}

function FlowEditBadge({ label }: { label: string | null }) {
  if (!label) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-400/40">
      ⚡ {label}
    </span>
  );
}

/* ============================================================================
 * 1. NAVIGATION COMPONENTS (HeaderNavbar, NavLink, Footer)
 * ========================================================================== */

export const navLinkComponent = defineRegistryComponent<NavLinkProps>({
  type: "NavLink",
  label: "Nút điều hướng (NavLink)",
  category: "navigation",
  aiDescription:
    "Navigation link or button inside Header/Footer with customizable colors, font size, and Click Flow.",
  exportKind: "client-interactive",
  propsSchema: NavLinkPropsSchema,
  puckConfig: {
    label: "Nút điều hướng",
    fields: {
      label: { type: "text", label: "Nhãn nút" },
      href: { type: "text", label: "Href fallback" },
      variant: {
        type: "select",
        label: "Kiểu hiển thị",
        options: [
          { label: "Chữ đơn giản", value: "link" },
          { label: "Nút nổi (Pill)", value: "pill" },
          { label: "Nút viền (Outline)", value: "outline" },
        ],
      },
      visualStyle: createSpacingBoxField("Màu sắc, cỡ chữ & bo góc nút", {
        showPadding: true,
        showRadius: true,
        showShadow: false,
      }),
      interactions: createFlowEditorField("Flow khi nhấn nút"),
    },
    defaultProps: {
      label: "Trang chủ",
      href: "/",
      variant: "link",
      interactions: [],
    },
    render: ({ id, label, href, variant, visualStyle, interactions, puck }) => {
      const flowBadge = puck.isEditing ? describeFlowsBadge(interactions) : null;
      const cls =
        variant === "pill"
          ? "inline-flex items-center rounded-lg bg-[#4f75ff] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          : variant === "outline"
            ? "inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            : "inline-flex items-center px-2 py-1 text-sm font-medium transition hover:text-[#4f75ff]";

      return (
        <a
          id={id}
          href={href || "#"}
          data-flow-el="true"
          style={getElementStyleObject(visualStyle)}
          onClick={(e) => handleElementClickFlow(e, interactions, puck)}
          className={cls}
        >
          <InlineText
            value={label}
            isEditing={puck.isEditing}
            componentId={id}
            propName="label"
          />
          <FlowEditBadge label={flowBadge} />
        </a>
      );
    },
  },
});

export const headerNavbarComponent =
  defineRegistryComponent<HeaderNavbarProps>({
    type: "HeaderNavbar",
    label: "Header Navbar",
    category: "navigation",
    aiDescription:
      "Top website navigation bar with brand title, customizable style/layout, and horizontal slot for NavLink or Button items.",
    exportKind: "client-interactive",
    slotFields: ["navItems"],
    allowedChildren: ["NavLink", "Button"],
    propsSchema: HeaderNavbarPropsSchema,
    puckConfig: {
      label: "Header Navbar",
      fields: {
        slotManager: createSlotManagerField({
          label: "Các nút trên Header (Thêm / Sửa nhanh)",
          slotName: "navItems",
          addButtons: [
            { componentType: "NavLink", label: "Thêm Nút Menu" },
            { componentType: "Button", label: "Thêm Button CTA" },
          ],
        }),
        brandText: { type: "text", label: "Tên thương hiệu / Logo" },
        layout: {
          type: "select",
          label: "Bố cục Header",
          options: [
            { label: "Logo trái — Menu phải", value: "left-right" },
            { label: "Logo trái — Menu giữa", value: "left-center" },
            { label: "Logo trên — Menu dưới", value: "stacked" },
          ],
        },
        themeTone: {
          type: "radio",
          label: "Tông mặc định",
          options: [
            { label: "Sáng", value: "light" },
            { label: "Tối", value: "dark" },
          ],
        },
        sticky: {
          type: "radio",
          label: "Cố định khi cuộn",
          options: [
            { label: "Có", value: true },
            { label: "Không", value: false },
          ],
        },
        visualStyle: createSpacingBoxField("Tùy chỉnh màu nền, chữ & viền Header", {
          showRadius: false,
          showShadow: true,
        }),
        navItems: {
          type: "slot",
          label: "Vùng kéo thả nút (Slot)",
          allow: ["NavLink", "Button"],
        },
      },
      defaultProps: {
        brandText: "MyBrand",
        layout: "left-right",
        sticky: true,
        themeTone: "light",
        navItems: [
          {
            type: "NavLink",
            props: {
              id: "nav-home-default",
              label: "Trang chủ",
              href: "/",
              variant: "link",
              interactions: [
                {
                  id: "flow-home-reload",
                  trigger: "click",
                  preventDefault: true,
                  steps: [
                    {
                      id: "step-reload-1",
                      type: "reload_page",
                      params: { scrollToTop: true },
                    },
                  ],
                },
              ],
            },
          },
          {
            type: "NavLink",
            props: {
              id: "nav-contact-default",
              label: "Liên hệ",
              href: "#contact",
              variant: "pill",
              interactions: [
                {
                  id: "flow-scroll-contact",
                  trigger: "click",
                  preventDefault: true,
                  steps: [
                    {
                      id: "step-scroll-1",
                      type: "scroll_to",
                      params: { targetElementId: "contact", behavior: "smooth" },
                    },
                  ],
                },
              ],
            },
          },
        ] as unknown as Slot,
      },
      render: ({
        id,
        brandText,
        layout,
        sticky,
        themeTone,
        visualStyle,
        navItems: NavItems,
        puck,
      }) => {
        const [mobileOpen, setMobileOpen] = useState(false);
        const isDark = themeTone === "dark";
        const customStyle = getElementStyleObject(visualStyle);
        const containerLayoutCls =
          layout === "stacked"
            ? "flex-col items-center gap-3"
            : layout === "left-center"
              ? "items-center justify-between gap-4"
              : "items-center justify-between gap-4";
        const slotWrapCls =
          layout === "left-center"
            ? "hidden flex-1 justify-center md:flex"
            : layout === "stacked"
              ? "hidden w-full justify-center md:flex"
              : "hidden flex-1 justify-end md:flex";

        return (
          <header
            id={id}
            style={customStyle}
            className={`w-full border-b ${
              sticky ? "sticky top-0 z-30 backdrop-blur-md" : ""
            } ${
              isDark
                ? "border-slate-800 bg-slate-950/95 text-white"
                : "border-slate-200 bg-white/95 text-slate-900"
            }`}
          >
            <div
              className={`mx-auto flex max-w-6xl px-6 py-3.5 ${containerLayoutCls}`}
            >
              <a
                href="#"
                onClick={(e) => {
                  if (puck.isEditing) e.preventDefault();
                }}
                className="shrink-0 text-lg font-bold tracking-tight"
              >
                <InlineText
                  value={brandText}
                  isEditing={puck.isEditing}
                  componentId={id}
                  propName="brandText"
                />
              </a>

              <div className={slotWrapCls}>
                <NavItems
                  className="flex flex-wrap items-center gap-3"
                  collisionAxis="x"
                  minEmptyHeight={puck.isEditing ? 38 : 0}
                />
              </div>

              <button
                type="button"
                data-mobile-menu-btn={id}
                aria-label="Mở menu"
                onClick={() => {
                  if (!puck.isEditing) setMobileOpen((prev) => !prev);
                }}
                className="inline-flex items-center rounded-lg border border-slate-300/60 px-2.5 py-1.5 text-xs font-medium md:hidden"
              >
                Menu
              </button>
            </div>

            <div
              data-mobile-menu-panel={id}
              className={`${mobileOpen ? "block" : "hidden"} border-t border-slate-200/30 px-6 py-3 md:hidden`}
            >
              <NavItems
                className="flex flex-col gap-2"
                minEmptyHeight={puck.isEditing ? 36 : 0}
              />
            </div>
          </header>
        );
      },
    },
  });

export const footerComponent = defineRegistryComponent<FooterProps>({
  type: "Footer",
  label: "Footer",
  category: "navigation",
  aiDescription:
    "Website footer with copyright, customizable background/text colors, and link slot.",
  exportKind: "static",
  slotFields: ["links"],
  allowedChildren: ["NavLink", "TextBlock"],
  propsSchema: FooterPropsSchema,
  puckConfig: {
    label: "Footer",
    fields: {
      slotManager: createSlotManagerField({
        label: "Liên kết ở Footer (Thêm / Xóa)",
        slotName: "links",
        addButtons: [
          { componentType: "NavLink", label: "Thêm Link" },
          { componentType: "TextBlock", label: "Thêm Text" },
        ],
      }),
      brandName: { type: "text", label: "Tên thương hiệu" },
      copyright: { type: "text", label: "Dòng bản quyền" },
      visualStyle: createSpacingBoxField("Màu nền & khoảng cách Footer", {
        showRadius: false,
        showShadow: false,
      }),
      links: {
        type: "slot",
        label: "Liên kết chân trang",
        allow: ["NavLink", "TextBlock"],
      },
    },
    defaultProps: {
      brandName: "MyBrand",
      copyright: "© 2026 MyBrand. All rights reserved.",
      links: [] as unknown as Slot,
    },
    render: ({ id, brandName, copyright, visualStyle, links: Links, puck }) => (
      <footer
        id={id}
        style={getElementStyleObject(visualStyle)}
        className="border-t border-slate-200 bg-slate-950 px-6 py-10 text-slate-300"
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <div className="text-base font-bold text-white">
              <InlineText
                value={brandName}
                isEditing={puck.isEditing}
                componentId={id}
                propName="brandName"
              />
            </div>
            <p className="mt-1 text-xs opacity-75">
              <InlineText
                value={copyright}
                isEditing={puck.isEditing}
                componentId={id}
                propName="copyright"
              />
            </p>
          </div>
          <Links
            className="flex flex-wrap items-center gap-4 text-sm empty:hidden"
            collisionAxis="x"
            minEmptyHeight={puck.isEditing ? 32 : 0}
          />
        </div>
      </footer>
    ),
  },
});

/* ============================================================================
 * 2. LAYOUT COMPONENTS (Container, FlexBox, Columns)
 * ========================================================================== */

export const containerComponent = defineRegistryComponent<ContainerProps>({
  type: "Container",
  label: "Container (Khối chứa)",
  category: "layout",
  aiDescription: "Flexible section container wrapping nested child components.",
  exportKind: "static",
  slotFields: ["content"],
  propsSchema: ContainerPropsSchema,
  puckConfig: {
    label: "Container",
    fields: {
      maxWidth: {
        type: "select",
        label: "Độ rộng tối đa",
        options: [
          { label: "Vừa (4xl)", value: "4xl" },
          { label: "Rộng (6xl)", value: "6xl" },
          { label: "Toàn màn hình", value: "full" },
        ],
      },
      paddingY: {
        type: "select",
        label: "Khoảng cách trên/dưới",
        options: [
          { label: "Nhỏ", value: "sm" },
          { label: "Vừa", value: "md" },
          { label: "Lớn", value: "lg" },
        ],
      },
      backgroundTone: {
        type: "select",
        label: "Tông nền nhanh",
        options: [
          { label: "Trắng", value: "white" },
          { label: "Xám nhạt", value: "slate" },
          { label: "Tối", value: "dark" },
        ],
      },
      visualStyle: createSpacingBoxField("Tùy chỉnh màu nền, viền & padding"),
      content: {
        type: "slot",
        label: "Nội dung bên trong",
      },
    },
    defaultProps: {
      maxWidth: "6xl",
      paddingY: "md",
      backgroundTone: "white",
      content: [] as unknown as Slot,
    },
    render: ({
      id,
      maxWidth,
      paddingY,
      backgroundTone,
      visualStyle,
      content: Content,
      puck,
    }) => {
      const py =
        paddingY === "sm" ? "py-6" : paddingY === "lg" ? "py-16" : "py-10";
      const mw =
        maxWidth === "4xl"
          ? "max-w-4xl"
          : maxWidth === "full"
            ? "max-w-full"
            : "max-w-6xl";
      const bg =
        backgroundTone === "dark"
          ? "bg-slate-950 text-white"
          : backgroundTone === "slate"
            ? "bg-slate-50 text-slate-900"
            : "bg-white text-slate-900";

      return (
        <section
          id={id}
          style={getElementStyleObject(visualStyle)}
          className={`relative overflow-hidden px-6 ${py} ${bg}`}
        >
          <div className={`relative mx-auto ${mw}`}>
            <Content
              className="space-y-4"
              minEmptyHeight={puck.isEditing ? 80 : 0}
            />
          </div>
        </section>
      );
    },
  },
});

export const flexBoxComponent = defineRegistryComponent<FlexBoxProps>({
  type: "FlexBox",
  label: "FlexBox (Xếp Ngang/Dọc)",
  category: "layout",
  aiDescription:
    "Flexible row/column flexbox container with wrap, alignment, and gap controls.",
  exportKind: "static",
  slotFields: ["items"],
  propsSchema: FlexBoxPropsSchema,
  puckConfig: {
    label: "FlexBox (Xếp Ngang/Dọc)",
    fields: {
      slotManager: createSlotManagerField({
        label: "Thành phần trong FlexBox",
        slotName: "items",
        addButtons: [
          { componentType: "Button", label: "Thêm Button" },
          { componentType: "Heading", label: "Thêm Tiêu đề" },
          { componentType: "TextBlock", label: "Thêm Text" },
          { componentType: "ImageBlock", label: "Thêm Ảnh" },
        ],
      }),
      direction: {
        type: "radio",
        label: "Hướng xếp",
        options: [
          { label: "Hàng ngang (Row)", value: "row" },
          { label: "Cột dọc (Column)", value: "column" },
        ],
      },
      wrap: {
        type: "radio",
        label: "Xuống dòng tự động",
        options: [
          { label: "Có (Wrap)", value: "wrap" },
          { label: "Không", value: "nowrap" },
        ],
      },
      justify: {
        type: "select",
        label: "Phân bố chiều chính",
        options: [
          { label: "Đầu (Start)", value: "start" },
          { label: "Giữa (Center)", value: "center" },
          { label: "Giãn đều (Between)", value: "between" },
          { label: "Cuối (End)", value: "end" },
        ],
      },
      align: {
        type: "select",
        label: "Căn chéo (Align)",
        options: [
          { label: "Đầu", value: "start" },
          { label: "Giữa", value: "center" },
          { label: "Cuối", value: "end" },
          { label: "Kéo dãn", value: "stretch" },
        ],
      },
      gap: { type: "number", label: "Khoảng cách (px)", min: 0, max: 80 },
      visualStyle: createSpacingBoxField("Màu nền, viền & padding FlexBox"),
      items: {
        type: "slot",
        label: "Vùng thả phần tử con",
      },
    },
    defaultProps: {
      direction: "row",
      wrap: "wrap",
      justify: "start",
      align: "center",
      gap: 16,
      items: [] as unknown as Slot,
    },
    render: ({
      id,
      direction,
      wrap,
      justify,
      align,
      gap,
      visualStyle,
      items: Items,
      puck,
    }) => {
      const dirCls = direction === "column" ? "flex-col" : "flex-row";
      const wrapCls = wrap === "wrap" ? "flex-wrap" : "flex-nowrap";
      const justifyCls =
        justify === "center"
          ? "justify-center"
          : justify === "between"
            ? "justify-between"
            : justify === "end"
              ? "justify-end"
              : "justify-start";
      const alignCls =
        align === "start"
          ? "items-start"
          : align === "end"
            ? "items-end"
            : align === "stretch"
              ? "items-stretch"
              : "items-center";

      return (
        <div
          id={id}
          style={{
            ...getElementStyleObject(visualStyle),
          }}
          className="relative mx-auto max-w-6xl overflow-hidden px-6 py-4"
        >
          <Items
            style={{ gap: `${gap ?? 16}px` }}
            className={`relative z-10 flex ${dirCls} ${wrapCls} ${justifyCls} ${alignCls}`}
            collisionAxis={direction === "row" ? "x" : "y"}
            minEmptyHeight={puck.isEditing ? 64 : 0}
          />
        </div>
      );
    },
  },
});

export const columnsComponent = defineRegistryComponent<ColumnsProps>({
  type: "Columns",
  label: "Columns (Chia cột)",
  category: "layout",
  aiDescription:
    "Responsive 2-column or 3-column layout with configurable column ratios (50/50, 33/67, 67/33, 25/50/25).",
  exportKind: "static",
  slotFields: ["col1", "col2", "col3"],
  propsSchema: ColumnsPropsSchema,
  puckConfig: {
    label: "Chia cột (Tỷ lệ tùy chỉnh)",
    fields: {
      layoutRatio: {
        type: "select",
        label: "Tỷ lệ cột (Desktop)",
        options: [
          { label: "2 cột đều (50% / 50%)", value: "50-50" },
          { label: "2 cột lệch phải (33% / 67%)", value: "33-67" },
          { label: "2 cột lệch trái (67% / 33%)", value: "67-33" },
          { label: "3 cột đều (33% / 33% / 33%)", value: "33-33-33" },
          { label: "3 cột nhấn giữa (25% / 50% / 25%)", value: "25-50-25" },
        ],
      },
      gap: {
        type: "select",
        label: "Khoảng cách giữa các cột",
        options: [
          { label: "Nhỏ", value: "sm" },
          { label: "Vừa", value: "md" },
          { label: "Lớn", value: "lg" },
        ],
      },
      visualStyle: createSpacingBoxField("Màu nền & đệm khối Columns"),
      col1: { type: "slot", label: "Cột 1" },
      col2: { type: "slot", label: "Cột 2" },
      col3: { type: "slot", label: "Cột 3" },
    },
    defaultProps: {
      layoutRatio: "50-50",
      gap: "md",
      col1: [] as unknown as Slot,
      col2: [] as unknown as Slot,
      col3: [] as unknown as Slot,
    },
    render: ({
      id,
      columnCount,
      layoutRatio,
      gap,
      visualStyle,
      col1: Col1,
      col2: Col2,
      col3: Col3,
      puck,
    }) => {
      const effectiveRatio =
        layoutRatio ?? (columnCount === "3" ? "33-33-33" : "50-50");
      const isThreeCols =
        effectiveRatio === "33-33-33" || effectiveRatio === "25-50-25";

      const gapCls =
        gap === "sm" ? "gap-4" : gap === "lg" ? "gap-10" : "gap-6";
      const gridColsCls =
        effectiveRatio === "33-67"
          ? "md:grid-cols-[1fr_2fr]"
          : effectiveRatio === "67-33"
            ? "md:grid-cols-[2fr_1fr]"
            : effectiveRatio === "33-33-33"
              ? "md:grid-cols-3"
              : effectiveRatio === "25-50-25"
                ? "md:grid-cols-[1fr_2fr_1fr]"
                : "md:grid-cols-2";

      const colBoxCls = puck.isEditing
        ? "rounded-xl border border-dashed border-slate-300/80 p-3"
        : "p-2";

      return (
        <section
          id={id}
          style={getElementStyleObject(visualStyle)}
          className="px-6 py-8"
        >
          <div
            className={`mx-auto grid max-w-6xl grid-cols-1 ${gridColsCls} ${gapCls}`}
          >
            <div className={colBoxCls}>
              <Col1
                className="space-y-3"
                minEmptyHeight={puck.isEditing ? 90 : 0}
              />
            </div>
            <div className={colBoxCls}>
              <Col2
                className="space-y-3"
                minEmptyHeight={puck.isEditing ? 90 : 0}
              />
            </div>
            {isThreeCols && (
              <div className={colBoxCls}>
                <Col3
                  className="space-y-3"
                  minEmptyHeight={puck.isEditing ? 90 : 0}
                />
              </div>
            )}
          </div>
        </section>
      );
    },
  },
});

/* ============================================================================
 * 3. BASIC ELEMENTS (Button, Heading, TextBlock, ImageBlock, Spacer, Divider)
 * ========================================================================== */

export const buttonComponent = defineRegistryComponent<ButtonProps>({
  type: "Button",
  label: "Button (Nút bấm)",
  category: "basic",
  aiDescription:
    "Interactive button with customizable colors, radius, typography, and Click Flow actions.",
  exportKind: "client-interactive",
  propsSchema: ButtonPropsSchema,
  puckConfig: {
    label: "Nút bấm (Button)",
    fields: {
      label: { type: "text", label: "Chữ trên nút" },
      variant: {
        type: "select",
        label: "Kiểu mặc định",
        options: [
          { label: "Chính (Xanh)", value: "primary" },
          { label: "Phụ (Tối)", value: "secondary" },
          { label: "Viền (Outline)", value: "outline" },
        ],
      },
      size: {
        type: "select",
        label: "Kích thước",
        options: [
          { label: "Nhỏ", value: "sm" },
          { label: "Vừa", value: "md" },
          { label: "Lớn", value: "lg" },
        ],
      },
      align: {
        type: "radio",
        label: "Căn lề",
        options: [
          { label: "Trái", value: "left" },
          { label: "Giữa", value: "center" },
          { label: "Phải", value: "right" },
        ],
      },
      visualStyle: createSpacingBoxField("Tùy chỉnh màu nút, chữ & bo góc", {
        showShadow: true,
      }),
      interactions: createFlowEditorField("Flow khi bấm nút"),
    },
    defaultProps: {
      label: "Bấm vào đây",
      variant: "primary",
      size: "md",
      align: "left",
      interactions: [],
    },
    render: ({
      id,
      label,
      variant,
      size,
      align,
      visualStyle,
      interactions,
      puck,
    }) => {
      const flowBadge = puck.isEditing ? describeFlowsBadge(interactions) : null;
      const sizeCls =
        size === "sm"
          ? "px-3.5 py-1.5 text-xs"
          : size === "lg"
            ? "px-7 py-3.5 text-base"
            : "px-5 py-2.5 text-sm";
      const variantCls =
        variant === "secondary"
          ? "bg-slate-900 text-white hover:opacity-90"
          : variant === "outline"
            ? "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
            : "bg-[#4f75ff] text-white hover:opacity-90";
      const wrapCls =
        align === "center"
          ? "text-center"
          : align === "right"
            ? "text-right"
            : "text-left";

      return (
        <div className={wrapCls}>
          <button
            id={id}
            type="button"
            data-flow-el="true"
            style={getElementStyleObject(visualStyle)}
            onClick={(e) => handleElementClickFlow(e, interactions, puck)}
            className={`inline-flex items-center justify-center rounded-xl font-semibold transition active:scale-[0.99] ${sizeCls} ${variantCls}`}
          >
            <InlineText
              value={label}
              isEditing={puck.isEditing}
              componentId={id}
              propName="label"
            />
            <FlowEditBadge label={flowBadge} />
          </button>
        </div>
      );
    },
  },
});

export const headingComponent = defineRegistryComponent<HeadingProps>({
  type: "Heading",
  label: "Heading",
  category: "basic",
  aiDescription:
    "Standalone heading with custom font, size (px), weight, color, and alignment.",
  exportKind: "static",
  propsSchema: HeadingPropsSchema,
  puckConfig: {
    label: "Heading",
    fields: {
      text: { type: "text", label: "Nội dung tiêu đề" },
      level: {
        type: "select",
        label: "Thẻ HTML",
        options: [
          { label: "H1", value: "h1" },
          { label: "H2", value: "h2" },
          { label: "H3", value: "h3" },
        ],
      },
      align: {
        type: "radio",
        label: "Căn lề nhanh",
        options: [
          { label: "Trái", value: "left" },
          { label: "Giữa", value: "center" },
          { label: "Phải", value: "right" },
        ],
      },
      visualStyle: createTypographyField("Font, Cỡ chữ & Màu chữ"),
    },
    defaultProps: {
      text: "Tiêu đề mục mới",
      level: "h2",
      align: "left",
    },
    render: ({ id, text, level, align, visualStyle, puck }) => {
      const Tag = level ?? "h2";
      const sizeCls =
        Tag === "h1"
          ? "text-4xl font-bold"
          : Tag === "h3"
            ? "text-xl font-semibold"
            : "text-2xl font-bold";
      const alignCls =
        align === "center"
          ? "text-center"
          : align === "right"
            ? "text-right"
            : "text-left";
      return (
        <div className={`mx-auto max-w-4xl px-6 py-3 ${alignCls}`}>
          <Tag
            id={id}
            style={getElementStyleObject(visualStyle)}
            className={`${sizeCls} text-slate-900`}
          >
            <InlineText
              value={text}
              isEditing={puck.isEditing}
              componentId={id}
              propName="text"
            />
          </Tag>
        </div>
      );
    },
  },
});

export const textBlockComponent = defineRegistryComponent<TextBlockProps>({
  type: "TextBlock",
  label: "Text Block",
  category: "basic",
  aiDescription: "Paragraph body text block with custom typography and color.",
  exportKind: "static",
  propsSchema: TextBlockPropsSchema,
  puckConfig: {
    label: "Text Block",
    fields: {
      content: { type: "textarea", label: "Nội dung đoạn văn" },
      align: {
        type: "radio",
        label: "Căn lề nhanh",
        options: [
          { label: "Trái", value: "left" },
          { label: "Giữa", value: "center" },
          { label: "Phải", value: "right" },
        ],
      },
      visualStyle: createTypographyField("Font, Cỡ chữ & Màu chữ"),
    },
    defaultProps: {
      content: "Nhập nội dung giới thiệu hoặc mô tả chi tiết tại đây.",
      align: "left",
    },
    render: ({ id, content, align, visualStyle, puck }) => {
      const alignCls =
        align === "center"
          ? "text-center"
          : align === "right"
            ? "text-right"
            : "text-left";
      return (
        <div className={`mx-auto max-w-4xl px-6 py-2 ${alignCls}`}>
          <p
            id={id}
            style={getElementStyleObject(visualStyle)}
            className="leading-relaxed text-slate-700"
          >
            <InlineText
              value={content}
              isEditing={puck.isEditing}
              componentId={id}
              propName="content"
              multiline
            />
          </p>
        </div>
      );
    },
  },
});

export const imageBlockComponent = defineRegistryComponent<ImageBlockProps>({
  type: "ImageBlock",
  label: "Image (Hình ảnh)",
  category: "basic",
  aiDescription:
    "Responsive image block supporting normal flow, overlay front layer, behind layer, or full background mode.",
  exportKind: "static",
  propsSchema: ImageBlockPropsSchema,
  puckConfig: {
    label: "Hình ảnh",
    fields: {
      src: { type: "text", label: "Đường dẫn ảnh (URL)" },
      alt: { type: "text", label: "Mô tả ảnh (Alt)" },
      layerMode: {
        type: "select",
        label: "Chế độ lớp (Layer)",
        options: [
          { label: "Khối trong dòng (Mặc định)", value: "flow" },
          { label: "Nổi lên trên layer khác", value: "front" },
          { label: "Nằm dưới layer khác", value: "behind" },
          { label: "Làm ảnh nền phủ kín khối cha", value: "background" },
        ],
      },
      anchor: {
        type: "select",
        label: "Vị trí căn (khi nổi/làm lớp)",
        options: [
          { label: "Giữa", value: "center" },
          { label: "Góc trên trái", value: "top-left" },
          { label: "Góc trên phải", value: "top-right" },
          { label: "Góc dưới trái", value: "bottom-left" },
          { label: "Góc dưới phải", value: "bottom-right" },
        ],
      },
      widthPercent: {
        type: "number",
        label: "Độ rộng ảnh (%)",
        min: 10,
        max: 100,
      },
      opacity: {
        type: "number",
        label: "Độ rõ nét / Opacity (%)",
        min: 10,
        max: 100,
      },
      rounded: {
        type: "select",
        label: "Bo góc nhanh",
        options: [
          { label: "Vuông", value: "none" },
          { label: "Vừa", value: "md" },
          { label: "Tròn mềm", value: "xl" },
        ],
      },
      caption: { type: "text", label: "Chú thích (tùy chọn)" },
      visualStyle: createSpacingBoxField("Bo góc, viền & đổ bóng ảnh", {
        showPadding: false,
      }),
    },
    defaultProps: {
      src: "/images/builder-illustration.png",
      alt: "Hình minh họa website",
      rounded: "xl",
      layerMode: "flow",
      anchor: "center",
      widthPercent: 100,
      opacity: 100,
      caption: "",
    },
    render: ({
      id,
      src,
      alt,
      rounded,
      layerMode,
      anchor,
      widthPercent,
      opacity,
      caption,
      visualStyle,
      puck,
    }) => {
      const rCls =
        rounded === "none"
          ? "rounded-none"
          : rounded === "md"
            ? "rounded-lg"
            : "rounded-2xl";
      const safeOpacity =
        typeof opacity === "number"
          ? Math.max(0.1, Math.min(1, opacity / 100))
          : 1;
      const safeWidth =
        typeof widthPercent === "number"
          ? Math.max(10, Math.min(100, widthPercent))
          : 100;

      if (layerMode === "background") {
        return (
          <figure
            id={id}
            data-image-layer="background"
            style={{ opacity: safeOpacity }}
            className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-hidden"
          >
            <img
              src={src}
              alt={alt || "Background image"}
              style={getElementStyleObject(visualStyle)}
              className={`h-full w-full object-cover ${rCls}`}
            />
            {puck.isEditing && (
              <span className="pointer-events-auto absolute top-2 right-2 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                Ảnh nền Layer
              </span>
            )}
          </figure>
        );
      }

      const layerCls =
        layerMode === "front"
          ? "relative z-30 -my-8 drop-shadow-2xl"
          : layerMode === "behind"
            ? "relative z-0 -mb-14"
            : "relative z-10 py-4";

      const anchorJustifyCls =
        anchor === "top-left" || anchor === "bottom-left"
          ? "mr-auto ml-0"
          : anchor === "top-right" || anchor === "bottom-right"
            ? "ml-auto mr-0"
            : "mx-auto";

      return (
        <figure
          id={id}
          data-image-layer={layerMode ?? "flow"}
          className={`mx-auto max-w-4xl px-6 ${layerCls}`}
        >
          <img
            src={src}
            alt={alt || "Image"}
            style={{
              width: `${safeWidth}%`,
              opacity: safeOpacity,
              ...getElementStyleObject(visualStyle),
            }}
            className={`max-h-[460px] object-cover shadow-sm ${anchorJustifyCls} ${rCls}`}
          />
          {caption && (
            <figcaption className="mt-2 text-center text-xs text-slate-500">
              {caption}
            </figcaption>
          )}
        </figure>
      );
    },
  },
});

export const spacerComponent = defineRegistryComponent<SpacerProps>({
  type: "Spacer",
  label: "Spacer (Khoảng trống)",
  category: "basic",
  aiDescription: "Vertical spacing helper block.",
  exportKind: "static",
  propsSchema: SpacerPropsSchema,
  puckConfig: {
    label: "Khoảng trống (Spacer)",
    fields: {
      height: {
        type: "select",
        label: "Chiều cao",
        options: [
          { label: "Nhỏ (16px)", value: "sm" },
          { label: "Vừa (32px)", value: "md" },
          { label: "Lớn (56px)", value: "lg" },
          { label: "Rất lớn (88px)", value: "xl" },
        ],
      },
    },
    defaultProps: { height: "md" },
    render: ({ id, height }) => {
      const hCls =
        height === "sm"
          ? "h-4"
          : height === "lg"
            ? "h-14"
            : height === "xl"
              ? "h-22"
              : "h-8";
      return <div id={id} className={`w-full ${hCls}`} aria-hidden="true" />;
    },
  },
});

export const dividerComponent = defineRegistryComponent<DividerProps>({
  type: "Divider",
  label: "Divider (Đường kẻ)",
  category: "basic",
  aiDescription: "Horizontal divider line.",
  exportKind: "static",
  propsSchema: DividerPropsSchema,
  puckConfig: {
    label: "Đường kẻ (Divider)",
    fields: {
      lineStyle: {
        type: "radio",
        label: "Kiểu đường kẻ",
        options: [
          { label: "Nét liền", value: "solid" },
          { label: "Nét đứt", value: "dashed" },
        ],
      },
    },
    defaultProps: { lineStyle: "solid" },
    render: ({ id, lineStyle }) => (
      <div id={id} className="mx-auto max-w-5xl px-6 py-4">
        <hr
          className={`border-slate-200 ${
            lineStyle === "dashed" ? "border-dashed" : "border-solid"
          }`}
        />
      </div>
    ),
  },
});

/* ============================================================================
 * 4. PREBUILT SECTIONS (HeroSection, FeaturesSection, PricingSection)
 * ========================================================================== */

export const heroComponent = defineRegistryComponent<HeroProps>({
  type: "HeroSection",
  label: "Hero Section",
  category: "sections",
  aiDescription:
    "Primary hero banner with headline, supporting copy, customizable colors/typography, primary CTA with Flow, and extra action slot.",
  exportKind: "static",
  slotFields: ["extraActions"],
  allowedChildren: ["Button", "NavLink"],
  propsSchema: HeroPropsSchema,
  puckConfig: {
    label: "Hero Section",
    fields: {
      slotManager: createSlotManagerField({
        label: "Nút phụ trên Hero (Thêm 1-click)",
        slotName: "extraActions",
        addButtons: [
          { componentType: "Button", label: "Thêm Button phụ" },
          { componentType: "NavLink", label: "Thêm Link phụ" },
        ],
      }),
      headline: { type: "text", label: "Tiêu đề chính" },
      subheadline: { type: "textarea", label: "Mô tả ngắn" },
      ctaText: { type: "text", label: "Chữ nút CTA" },
      ctaHref: { type: "text", label: "Liên kết CTA" },
      alignment: {
        type: "select",
        label: "Căn lề",
        options: [
          { label: "Giữa", value: "center" },
          { label: "Trái", value: "left" },
        ],
      },
      themeVariant: {
        type: "select",
        label: "Phong cách nền nhanh",
        options: [
          { label: "Tối sang trọng", value: "dark" },
          { label: "Sáng tối giản", value: "light" },
          { label: "Gradient hiện đại", value: "gradient" },
        ],
      },
      visualStyle: createSpacingBoxField("Tùy chỉnh màu nền, chữ & cỡ chữ Hero", {
        showRadius: false,
        showShadow: false,
      }),
      ctaStyle: createSpacingBoxField("Màu sắc & bo góc nút CTA", {
        showShadow: true,
      }),
      ctaInteractions: createFlowEditorField("Flow cho nút CTA"),
      extraActions: {
        type: "slot",
        label: "Vùng chứa nút phụ",
        allow: ["Button", "NavLink"],
      },
    },
    defaultProps: {
      headline: "Giải pháp chuyên nghiệp cho doanh nghiệp của bạn",
      subheadline:
        "Tạo website giới thiệu sản phẩm và dịch vụ nhanh chóng, dễ dàng cập nhật.",
      ctaText: "Liên hệ tư vấn",
      ctaHref: "#contact",
      alignment: "center",
      themeVariant: "dark",
      ctaInteractions: [],
      extraActions: [] as unknown as Slot,
    },
    render: ({
      id,
      headline,
      subheadline,
      ctaText,
      ctaHref,
      alignment,
      themeVariant,
      visualStyle,
      ctaStyle,
      ctaInteractions,
      extraActions: ExtraActions,
      puck,
    }) => {
      const flowBadge = puck.isEditing
        ? describeFlowsBadge(ctaInteractions)
        : null;
      const bgCls =
        themeVariant === "light"
          ? "bg-slate-50 text-slate-900"
          : themeVariant === "gradient"
            ? "bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 text-white"
            : "bg-slate-950 text-white";
      const subCls =
        themeVariant === "light" ? "text-slate-600" : "opacity-85";
      const ctaId = id ? `${id}-cta` : undefined;
      const heroCustomStyle = getElementStyleObject(visualStyle);
      const ctaCustomStyle = getElementStyleObject(ctaStyle);

      return (
        <section
          id={id}
          style={heroCustomStyle}
          className={`px-6 py-20 ${bgCls} ${
            alignment === "center" ? "text-center" : "text-left"
          }`}
        >
          <div className="mx-auto max-w-4xl space-y-6">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              <InlineText
                value={headline}
                isEditing={puck.isEditing}
                componentId={id}
                propName="headline"
              />
            </h1>
            <p className={`text-lg ${subCls}`}>
              <InlineText
                value={subheadline}
                isEditing={puck.isEditing}
                componentId={id}
                propName="subheadline"
                multiline
              />
            </p>
            <div
              className={`flex flex-wrap items-center gap-3 pt-2 ${
                alignment === "center" ? "justify-center" : "justify-start"
              }`}
            >
              <a
                id={ctaId}
                href={ctaHref}
                data-flow-el="true"
                style={ctaCustomStyle}
                onClick={(e) => handleElementClickFlow(e, ctaInteractions, puck)}
                className="inline-flex items-center rounded-xl bg-[#4f75ff] px-6 py-3 font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                <InlineText
                  value={ctaText}
                  isEditing={puck.isEditing}
                  componentId={id}
                  propName="ctaText"
                />
                <FlowEditBadge label={flowBadge} />
              </a>
              <ExtraActions
                className="inline-flex flex-wrap items-center gap-3 empty:hidden"
                collisionAxis="x"
                minEmptyHeight={0}
              />
            </div>
          </div>
        </section>
      );
    },
  },
});

export const featuresComponent = defineRegistryComponent<FeaturesProps>({
  type: "FeaturesSection",
  label: "Features Grid",
  category: "sections",
  aiDescription: "Grid of 2-6 service or value-proposition cards.",
  exportKind: "static",
  propsSchema: FeaturesPropsSchema,
  puckConfig: {
    label: "Features Grid",
    fields: {
      sectionTitle: { type: "text", label: "Tiêu đề mục" },
      visualStyle: createSpacingBoxField("Màu nền & khoảng cách mục", {
        showRadius: false,
        showShadow: false,
      }),
      items: {
        type: "array",
        label: "Danh sách thẻ tính năng",
        arrayFields: {
          title: { type: "text", label: "Tiêu đề thẻ" },
          description: { type: "textarea", label: "Mô tả" },
        },
      },
    },
    defaultProps: {
      sectionTitle: "Dịch vụ nổi bật",
      items: [
        {
          title: "Triển khai nhanh",
          description:
            "Quy trình tinh gọn giúp bạn lên website trong thời gian ngắn.",
        },
        {
          title: "Dễ dàng chỉnh sửa",
          description:
            "Cập nhật nội dung và hình ảnh trực quan không cần lập trình.",
        },
        {
          title: "Chủ động mã nguồn",
          description:
            "Xuất trọn bộ HTML/CSS/JS sạch sẽ để lưu trữ ở bất kỳ đâu.",
        },
      ],
    },
    render: ({ id, sectionTitle, visualStyle, items, puck }) => (
      <section
        id={id}
        style={getElementStyleObject(visualStyle)}
        className="bg-white px-6 py-16 text-slate-900"
      >
        <div className="mx-auto max-w-5xl space-y-10">
          <h2 className="text-center text-3xl font-bold">
            <InlineText
              value={sectionTitle}
              isEditing={puck.isEditing}
              componentId={id}
              propName="sectionTitle"
            />
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(items ?? []).map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="rounded-xl border border-slate-200 bg-white/80 p-6 text-slate-900 shadow-sm"
              >
                <h3 className="mb-2 text-lg font-semibold">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    ),
  },
});

export const pricingComponent = defineRegistryComponent<PricingProps>({
  type: "PricingSection",
  label: "Bảng giá (Pricing)",
  category: "sections",
  aiDescription: "Pricing table with 1-4 service packages.",
  exportKind: "static",
  propsSchema: PricingPropsSchema,
  puckConfig: {
    label: "Bảng giá (Pricing)",
    fields: {
      sectionTitle: { type: "text", label: "Tiêu đề bảng giá" },
      visualStyle: createSpacingBoxField("Màu nền & khoảng cách bảng giá", {
        showRadius: false,
        showShadow: false,
      }),
      plans: {
        type: "array",
        label: "Các gói dịch vụ",
        arrayFields: {
          name: { type: "text", label: "Tên gói" },
          price: { type: "text", label: "Giá" },
          description: { type: "textarea", label: "Mô tả ngắn" },
          ctaLabel: { type: "text", label: "Chữ nút chọn" },
          highlighted: {
            type: "radio",
            label: "Nổi bật",
            options: [
              { label: "Thường", value: false },
              { label: "Nổi bật", value: true },
            ],
          },
        },
      },
    },
    defaultProps: {
      sectionTitle: "Bảng giá dịch vụ",
      plans: [
        {
          name: "Cơ bản",
          price: "Miễn phí",
          description: "Phù hợp cá nhân muốn trải nghiệm và xuất web tĩnh.",
          ctaLabel: "Bắt đầu",
          highlighted: false,
        },
        {
          name: "Chuyên nghiệp",
          price: "499.000đ",
          description: "Đầy đủ tính năng thiết kế nhanh cho doanh nghiệp nhỏ.",
          ctaLabel: "Chọn gói này",
          highlighted: true,
        },
      ],
    },
    render: ({ id, sectionTitle, visualStyle, plans, puck }) => (
      <section
        id={id}
        style={getElementStyleObject(visualStyle)}
        className="bg-slate-50 px-6 py-16 text-slate-900"
      >
        <div className="mx-auto max-w-5xl space-y-10">
          <h2 className="text-center text-3xl font-bold">
            <InlineText
              value={sectionTitle}
              isEditing={puck.isEditing}
              componentId={id}
              propName="sectionTitle"
            />
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            {(plans ?? []).map((plan, idx) => (
              <div
                key={`${plan.name}-${idx}`}
                className={`flex flex-col justify-between rounded-2xl border p-8 ${
                  plan.highlighted
                    ? "border-[#4f75ff] bg-white shadow-lg ring-2 ring-[#4f75ff]/20"
                    : "border-slate-200 bg-white shadow-sm"
                }`}
              >
                <div className="space-y-3">
                  <h3 className="text-xl font-bold text-slate-900">
                    {plan.name}
                  </h3>
                  <div className="text-3xl font-extrabold text-[#4f75ff]">
                    {plan.price}
                  </div>
                  <p className="text-sm text-slate-600">{plan.description}</p>
                </div>
                <a
                  href="#contact"
                  className={`mt-6 inline-block rounded-xl px-5 py-2.5 text-center text-sm font-semibold transition ${
                    plan.highlighted
                      ? "bg-[#4f75ff] text-white hover:bg-[#3d64f5]"
                      : "bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  {plan.ctaLabel}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
    ),
  },
});

/* ============================================================================
 * 5. INTERACTIVE COMPONENTS (Dynamic ContactForm, ModalDialog, Tabs, Accordion)
 * ========================================================================== */

export const contactFormComponent = defineRegistryComponent<ContactFormProps>({
  type: "ContactForm",
  label: "Contact Form (Tùy biến)",
  category: "interactive",
  aiDescription:
    "Dynamic form with customizable fields (text, email, tel, textarea, select, checkbox), colors, and endpointUrl.",
  exportKind: "backend-dependent",
  propsSchema: ContactFormPropsSchema,
  puckConfig: {
    label: "Contact Form",
    fields: {
      title: { type: "text", label: "Tiêu đề form" },
      fields: createFormFieldsBuilder("Các trường nhập liệu (Thêm / Sửa)"),
      submitLabel: { type: "text", label: "Nhãn nút gửi" },
      buttonColor: createColorPickerField("Màu nút gửi"),
      endpointUrl: {
        type: "text",
        label: "Form Endpoint URL (tùy chọn khi export)",
      },
      visualStyle: createSpacingBoxField("Màu nền, viền & bo góc Form"),
    },
    defaultProps: {
      title: "Liên hệ với chúng tôi",
      submitLabel: "Gửi thông tin",
      endpointUrl: "",
      buttonColor: "#4f75ff",
      fields: DEFAULT_CONTACT_FORM_FIELDS,
    },
    render: ({
      id,
      title,
      submitLabel,
      endpointUrl,
      buttonColor,
      visualStyle,
      fields,
      puck,
    }) => {
      const hasEndpoint = Boolean(endpointUrl && endpointUrl.trim().length > 0);
      const activeFields =
        Array.isArray(fields) && fields.length > 0
          ? fields
          : DEFAULT_CONTACT_FORM_FIELDS;
      const formCustomStyle = getElementStyleObject(visualStyle);

      return (
        <section id="contact" className="bg-slate-50 px-6 py-16 text-slate-900">
          <div
            id={id}
            style={formCustomStyle}
            className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
          >
            <h2 className="mb-4 text-2xl font-bold">
              <InlineText
                value={title}
                isEditing={puck.isEditing}
                componentId={id}
                propName="title"
              />
            </h2>
            {!hasEndpoint && (
              <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Lưu ý: Form này chưa cấu hình endpoint nhận dữ liệu (chưa gửi dữ liệu khi xuất HTML tĩnh).
              </p>
            )}
            <form
              action={hasEndpoint ? endpointUrl : undefined}
              method={hasEndpoint ? "POST" : undefined}
              data-has-endpoint={hasEndpoint ? "true" : "false"}
              className="space-y-4"
            >
              {activeFields.map((field) => {
                if (field.type === "checkbox") {
                  return (
                    <label
                      key={field.id}
                      className="flex items-center gap-2 text-sm text-slate-700"
                    >
                      <input
                        type="checkbox"
                        name={field.name}
                        required={Boolean(field.required)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span>{field.label}</span>
                    </label>
                  );
                }

                if (field.type === "select") {
                  const opts = (field.optionsText || "Lựa chọn 1, Lựa chọn 2")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  return (
                    <div key={field.id} className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        {field.label}
                      </label>
                      <select
                        name={field.name}
                        required={Boolean(field.required)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                      >
                        {opts.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (field.type === "textarea") {
                  return (
                    <div key={field.id} className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        {field.label}
                      </label>
                      <textarea
                        name={field.name}
                        rows={4}
                        required={Boolean(field.required)}
                        placeholder={field.placeholder ?? ""}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                      />
                    </div>
                  );
                }

                return (
                  <div key={field.id} className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      {field.label}
                    </label>
                    <input
                      type={field.type}
                      name={field.name}
                      required={Boolean(field.required)}
                      placeholder={field.placeholder ?? ""}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                );
              })}

              <button
                type="submit"
                style={{
                  backgroundColor: buttonColor || "#4f75ff",
                }}
                className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                {submitLabel}
              </button>
            </form>
          </div>
        </section>
      );
    },
  },
});

export const modalDialogComponent = defineRegistryComponent<ModalDialogProps>({
  type: "ModalDialog",
  label: "Popup / Modal",
  category: "interactive",
  aiDescription:
    "Popup dialog triggered by open_modal Flow on any Button or NavLink.",
  exportKind: "client-interactive",
  slotFields: ["body"],
  propsSchema: ModalDialogPropsSchema,
  puckConfig: {
    label: "Popup / Modal",
    fields: {
      modalId: { type: "text", label: "Mã Modal (dùng cho Flow open_modal)" },
      title: { type: "text", label: "Tiêu đề Popup" },
      body: { type: "slot", label: "Nội dung trong Popup" },
    },
    defaultProps: {
      modalId: "popup-1",
      title: "Thông báo / Biểu mẫu nhanh",
      body: [] as unknown as Slot,
    },
    render: ({ id, modalId, title, body: Body, puck }) => {
      if (puck.isEditing) {
        return (
          <div
            id={id}
            className="mx-auto my-4 max-w-lg rounded-2xl border-2 border-dashed border-indigo-300 bg-indigo-50/40 p-5"
          >
            <div className="mb-3 flex items-center justify-between border-b border-indigo-200 pb-2">
              <span className="text-sm font-bold text-indigo-950">
                Popup: {title}
              </span>
              <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                ID: {modalId}
              </span>
            </div>
            <Body className="space-y-3" minEmptyHeight={64} />
          </div>
        );
      }

      return (
        <div
          id={id}
          data-modal-id={modalId}
          className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">{title}</h3>
              <button
                type="button"
                data-modal-close={modalId}
                className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                ✕
              </button>
            </div>
            <Body className="space-y-3" minEmptyHeight={40} />
          </div>
        </div>
      );
    },
  },
});

export const tabsSectionComponent = defineRegistryComponent<TabsSectionProps>({
  type: "TabsSection",
  label: "Tabs (Chuyển tab)",
  category: "interactive",
  aiDescription: "Interactive tabbed content section.",
  exportKind: "client-interactive",
  propsSchema: TabsSectionPropsSchema,
  puckConfig: {
    label: "Tabs (Chuyển tab)",
    fields: {
      visualStyle: createSpacingBoxField("Màu nền & khoảng cách Tabs", {
        showRadius: false,
        showShadow: false,
      }),
      tabs: {
        type: "array",
        label: "Danh sách Tab",
        arrayFields: {
          label: { type: "text", label: "Tên Tab" },
          content: { type: "textarea", label: "Nội dung Tab" },
        },
      },
    },
    defaultProps: {
      tabs: [
        {
          label: "Tổng quan",
          content: "Giới thiệu tổng quan về sản phẩm và giải pháp của bạn.",
        },
        {
          label: "Tính năng",
          content: "Chi tiết các tính năng nổi bật giúp tối ưu hiệu suất.",
        },
      ],
    },
    render: ({ id, visualStyle, tabs, puck }) => {
      const [activeIdx, setActiveIdx] = useState(0);
      const list = tabs ?? [];

      return (
        <section
          id={id}
          data-tabs-root={id}
          style={getElementStyleObject(visualStyle)}
          className="px-6 py-12"
        >
          <div className="mx-auto max-w-4xl">
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
              {list.map((tab, idx) => (
                <button
                  key={`${tab.label}-${idx}`}
                  type="button"
                  data-tab-btn={idx}
                  onClick={() => {
                    if (!puck.isEditing) setActiveIdx(idx);
                  }}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                    activeIdx === idx
                      ? "bg-[#4f75ff] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-700">
              {list.map((tab, idx) => (
                <div
                  key={`panel-${idx}`}
                  data-tab-panel={idx}
                  className={activeIdx === idx ? "block" : "hidden"}
                >
                  {tab.content}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    },
  },
});

export const accordionComponent = defineRegistryComponent<AccordionProps>({
  type: "AccordionSection",
  label: "FAQ / Accordion",
  category: "interactive",
  aiDescription: "Expandable FAQ / Accordion section.",
  exportKind: "client-interactive",
  propsSchema: AccordionPropsSchema,
  puckConfig: {
    label: "FAQ / Accordion",
    fields: {
      sectionTitle: { type: "text", label: "Tiêu đề FAQ" },
      visualStyle: createSpacingBoxField("Màu nền & khoảng cách FAQ", {
        showRadius: false,
        showShadow: false,
      }),
      items: {
        type: "array",
        label: "Câu hỏi thường gặp",
        arrayFields: {
          question: { type: "text", label: "Câu hỏi" },
          answer: { type: "textarea", label: "Câu trả lời" },
        },
      },
    },
    defaultProps: {
      sectionTitle: "Câu hỏi thường gặp",
      items: [
        {
          question: "Tôi có thể xuất mã nguồn HTML/CSS/JS không?",
          answer:
            "Có, bạn có thể xem mã nguồn trực tiếp và tải file ZIP độc lập bất kỳ lúc nào.",
        },
        {
          question: "Giao diện có tự động co giãn trên điện thoại không?",
          answer:
            "Tất cả component đều hỗ trợ responsive cho Desktop, Tablet và Mobile.",
        },
      ],
    },
    render: ({ id, sectionTitle, visualStyle, items, puck }) => {
      const [openIdx, setOpenIdx] = useState<number | null>(0);
      return (
        <section
          id={id}
          data-accordion-root={id}
          style={getElementStyleObject(visualStyle)}
          className="px-6 py-14"
        >
          <div className="mx-auto max-w-3xl space-y-6">
            <h2 className="text-center text-2xl font-bold text-slate-900">
              <InlineText
                value={sectionTitle}
                isEditing={puck.isEditing}
                componentId={id}
                propName="sectionTitle"
              />
            </h2>
            <div className="space-y-3">
              {(items ?? []).map((item, idx) => {
                const isOpen = openIdx === idx;
                return (
                  <div
                    key={`${item.question}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-white"
                  >
                    <button
                      type="button"
                      data-accordion-btn={idx}
                      onClick={() => {
                        if (!puck.isEditing) {
                          setOpenIdx(isOpen ? null : idx);
                        }
                      }}
                      className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900"
                    >
                      <span>{item.question}</span>
                      <span className="text-slate-400">{isOpen ? "−" : "+"}</span>
                    </button>
                    <div
                      data-accordion-panel={idx}
                      className={`${
                        isOpen ? "block" : "hidden"
                      } border-t border-slate-100 px-5 py-3 text-sm text-slate-600`}
                    >
                      {item.answer}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      );
    },
  },
});

export const REGISTRY_COMPONENTS = [
  headerNavbarComponent,
  navLinkComponent,
  footerComponent,
  containerComponent,
  flexBoxComponent,
  columnsComponent,
  heroComponent,
  featuresComponent,
  pricingComponent,
  buttonComponent,
  headingComponent,
  textBlockComponent,
  imageBlockComponent,
  spacerComponent,
  dividerComponent,
  contactFormComponent,
  modalDialogComponent,
  tabsSectionComponent,
  accordionComponent,
] as const;

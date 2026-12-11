"use client";

import React, { useState, type CSSProperties } from "react";
import type {
  ComponentData,
  DefaultComponentProps,
  Fields,
  Permissions,
  PuckComponent,
  Slot,
} from "@puckeditor/core";
import {
  AccordionPropsSchema,
  BadgePropsSchema,
  ButtonPropsSchema,
  ColumnsPropsSchema,
  ContactFormPropsSchema,
  ContainerPropsSchema,
  DEFAULT_CONTACT_FORM_FIELDS,
  DividerPropsSchema,
  FeaturesPropsSchema,
  FlexBoxPropsSchema,
  FooterPropsSchema,
  FreeformFramePropsSchema,
  GridLayoutPropsSchema,
  GroupBlockPropsSchema,
  HeaderNavbarPropsSchema,
  HeadingPropsSchema,
  HeroPropsSchema,
  IconBlockPropsSchema,
  ImageBlockPropsSchema,
  ModalDialogPropsSchema,
  NavLinkPropsSchema,
  PricingPropsSchema,
  ShapeBlockPropsSchema,
  SpacerPropsSchema,
  TabsSectionPropsSchema,
  TestimonialPropsSchema,
  TextBlockPropsSchema,
  VideoBlockPropsSchema,
  type AccordionProps,
  type BadgeProps,
  type ButtonProps,
  type ColumnsProps,
  type ContactFormProps,
  type ContainerProps,
  type DividerProps,
  type FeaturesProps,
  type FlexBoxProps,
  type FooterProps,
  type FreeformFrameProps,
  type GridLayoutProps,
  type GroupBlockProps,
  type HeaderNavbarProps,
  type HeadingProps,
  type HeroProps,
  type IconBlockProps,
  type ImageBlockProps,
  type ModalDialogProps,
  type NavLinkProps,
  type PricingProps,
  type ShapeBlockProps,
  type SpacerProps,
  type TabsSectionProps,
  type TestimonialProps,
  type TextBlockProps,
  type VideoBlockProps,
} from "./catalog";
import { createArrangeField } from "./fields/arrange-field";
import { createColorPickerField } from "./fields/color-field";
import { createFormFieldsBuilder } from "./fields/form-builder-field";
import { createSlotManagerField } from "./fields/slot-manager-field";
import { createSpacingBoxField } from "./fields/spacing-box-field";
import { createTypographyField } from "./fields/typography-field";
import { createFlowEditorField } from "./flow-field";
import { handleElementClickFlow } from "./flow-runtime";
import { describeFlowsBadge } from "./flow-schema";
import { FreeformParentProvider, useFreeformParent } from "./frame-context";
import { InlineText } from "./inline-edit";
import {
  getBoxLayoutStyle,
  getElementStyleObject,
  resolveCornerRadiusCss,
  type ElementFrame,
  type ElementLayerMeta,
  type ElementVisualStyle,
} from "./style-schema";
import type { RegistryComponentDefinition } from "./types";

interface TypedPuckConfig<TProps extends DefaultComponentProps> {
  label?: string;
  fields?: Fields<TProps>;
  defaultProps?: TProps;
  resolveData?: (
    data: { props: TProps },
    params: { parent: ComponentData | null; trigger?: string }
  ) => { props: Partial<TProps> } | Promise<{ props: Partial<TProps> }>;
  resolvePermissions?: (
    data: { props: TProps },
    params: { parent: ComponentData | null }
  ) => Partial<Permissions> | Promise<Partial<Permissions>>;
  render: PuckComponent<TProps>;
}

const DEFAULT_FREEFORM_DIMENSIONS: Record<string, { w: number; h: number }> = {
  ImageBlock: { w: 280, h: 200 },
  Heading: { w: 340, h: 64 },
  TextBlock: { w: 320, h: 96 },
  Button: { w: 180, h: 48 },
  NavLink: { w: 140, h: 42 },
  Container: { w: 420, h: 220 },
  FlexBox: { w: 360, h: 140 },
  ShapeBlock: { w: 160, h: 160 },
  IconBlock: { w: 72, h: 72 },
  VideoBlock: { w: 360, h: 220 },
  GroupBlock: { w: 320, h: 200 },
};

function defaultFreeformSize(type: string): { w: number; h: number } {
  return DEFAULT_FREEFORM_DIMENSIONS[type] ?? { w: 280, h: 120 };
}

function makeCanvasLifecycle<TProps extends DefaultComponentProps>(_type: string) {
  return {
    resolvePermissions: (
      data: { props: TProps },
      params: { parent: ComponentData | null }
    ): Partial<Permissions> => {
      const layer = data.props.layer as ElementLayerMeta | undefined;
      if (layer?.locked) {
        return { drag: false, edit: false, duplicate: false, delete: false };
      }
      const parentType = params.parent?.type;
      if (parentType === "FreeformFrame" || parentType === "GroupBlock") {
        return { drag: false };
      }
      return {};
    },
  };
}

function normalizeFreeformSlotItems(
  rawItems: unknown
): { changed: boolean; normalized: ComponentData[] } {
  const items = Array.isArray(rawItems) ? (rawItems as ComponentData[]) : [];
  let changed = false;
  const normalized = items.map((child, idx) => {
    const cf = (child.props?.frame as ElementFrame | undefined) ?? {};
    if (typeof cf.x === "number" && typeof cf.y === "number") {
      return child;
    }
    changed = true;
    const defaults = defaultFreeformSize(child.type);
    return {
      ...child,
      props: {
        ...child.props,
        frame: {
          ...cf,
          x: 40 + (idx % 5) * 28,
          y: 40 + (idx % 5) * 28,
          w: cf.w ?? defaults.w,
          h: cf.h ?? defaults.h,
          rotate: cf.rotate ?? 0,
        },
      },
    };
  });
  return { changed, normalized };
}

function buildBlockRootStyle(opts: {
  visualStyle?: ElementVisualStyle;
  frame?: ElementFrame;
  layer?: ElementLayerMeta;
  isFreeformChild?: boolean;
  isEditing?: boolean;
  extra?: CSSProperties;
}): CSSProperties {
  const hasFreeformFrame = typeof opts.frame?.x === "number" && typeof opts.frame?.y === "number";
  return {
    ...getElementStyleObject(opts.visualStyle),
    ...getBoxLayoutStyle({
      frame: opts.frame,
      layer: opts.layer,
      isFreeformChild: Boolean(opts.isFreeformChild || hasFreeformFrame),
      isEditing: opts.isEditing,
    }),
    ...(opts.extra ?? {}),
  };
}

function defineRegistryComponent<TProps extends DefaultComponentProps>(
  def: Omit<RegistryComponentDefinition<TProps>, "puckConfig"> & {
    puckConfig: TypedPuckConfig<TProps>;
  }
): RegistryComponentDefinition<TProps> {
  const lifecycle = makeCanvasLifecycle<TProps>(def.type);
  return {
    ...def,
    puckConfig: {
      ...lifecycle,
      ...def.puckConfig,
    },
  } as unknown as RegistryComponentDefinition<TProps>;
}

function FlowEditBadge({ label }: { label: string | null }) {
  if (!label) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-400/40">
      ⚡ {label}
    </span>
  );
}

type SocialPlatform = "facebook" | "instagram" | "youtube" | "linkedin" | "github";

function detectSocialPlatform(href?: string): SocialPlatform | null {
  if (!href) return null;
  const value = href.toLowerCase();
  if (value.includes("facebook.com") || value.includes("fb.com")) return "facebook";
  if (value.includes("instagram.com")) return "instagram";
  if (value.includes("youtube.com") || value.includes("youtu.be")) return "youtube";
  if (value.includes("linkedin.com")) return "linkedin";
  if (value.includes("github.com")) return "github";
  return null;
}

function SocialLinkIcon({ platform }: { platform: SocialPlatform }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
      {platform === "facebook" && <path d="M14 8h3V4h-3c-3.1 0-5 1.9-5 5v3H6v4h3v4h4v-4h3.2l.8-4H13V9c0-.7.3-1 1-1Z" />}
      {platform === "instagram" && <><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1.25" /></>}
      {platform === "youtube" && <><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 6 3-6 3z" fill="white" /></>}
      {platform === "linkedin" && <><path d="M5 8H2v12h3zM3.5 3A1.75 1.75 0 1 0 3.5 6.5 1.75 1.75 0 0 0 3.5 3ZM8 8h3v1.7A4.3 4.3 0 0 1 15 8c3 0 5 2 5 6v6h-3v-5.4c0-1.7-.6-2.8-2-2.8s-2 1.1-2 2.8V20H8z" /></>}
      {platform === "github" && <path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 0 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.7.4-1.1.6-1.3-2.2-.3-4.5-1.1-4.5-4.9 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 1-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c1.8-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.8-2.3 4.6-4.5 4.9.4.3.7.9.7 1.8V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z" />}
    </svg>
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
      frame: createArrangeField("Vị trí & Kích thước"),
      interactions: createFlowEditorField("Flow khi nhấn nút"),
    },
    ...makeCanvasLifecycle<NavLinkProps>("NavLink"),
    defaultProps: {
      label: "Trang chủ",
      href: "/",
      variant: "link",
      interactions: [],
    },
    render: ({
      id,
      label,
      href,
      variant,
      visualStyle,
      frame,
      layer,
      interactions,
      puck,
    }) => {
      const { isFreeformParent } = useFreeformParent();
      const flowBadge = puck.isEditing ? describeFlowsBadge(interactions) : null;
      // Older Footer data stored the entered URL as `label` while leaving
      // `href` as `#`. Treat that value as the real destination so existing
      // projects get social icons and working links without migration.
      const effectiveHref = href && href !== "#"
        ? href
        : /^https?:\/\//i.test(label) ? label : href;
      const isExternalHref = Boolean(effectiveHref && /^https?:\/\//i.test(effectiveHref));
      const socialPlatform = detectSocialPlatform(effectiveHref);
      const cls =
        variant === "pill"
          ? "inline-flex items-center justify-center rounded-lg bg-[#4f75ff] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          : variant === "outline"
            ? "inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            : "inline-flex items-center justify-center px-2 py-1 text-sm font-medium transition hover:text-[#4f75ff]";

      return (
        <a
          id={id}
          href={effectiveHref || "#"}
          target={isExternalHref ? "_blank" : undefined}
          rel={isExternalHref ? "noopener noreferrer" : undefined}
          data-flow-el="true"
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          onClick={(e) => {
            // Preview must preserve the user's explicit external-link action.
            // The flow runtime can intentionally prevent navigation for an
            // interaction, but an ordinary social/footer link should always
            // open in a new tab when the site is being previewed.
            if (isExternalHref && !puck.isEditing) {
              e.preventDefault();
              const opened = window.open(effectiveHref, "_blank", "noopener,noreferrer");
              if (!opened && effectiveHref) window.location.assign(effectiveHref);
              return;
            }

            handleElementClickFlow(e, interactions, puck);
          }}
          className={cls}
        >
          {socialPlatform ? (
            <span title={label || socialPlatform} aria-label={label || socialPlatform}><SocialLinkIcon platform={socialPlatform} /></span>
          ) : (
            <InlineText
              value={label}
              isEditing={puck.isEditing}
              componentId={id}
              propName="label"
            />
          )}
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
        logoSrc: { type: "text", label: "URL logo" },
        logoAlt: { type: "text", label: "Mô tả logo" },
        desktopBackgroundImage: { type: "text", label: "Ảnh nền Header desktop" },
        mobileBackgroundImage: { type: "text", label: "Ảnh nền Sidebar mobile" },
        mobileMenuBackgroundColor: { type: "text", label: "Màu nền Sidebar mobile" },
        mobileMenuTextColor: { type: "text", label: "Màu chữ Sidebar mobile" },
        layout: {
          type: "select",
          label: "Bố cục Header",
          options: [
            { label: "Logo trái — Menu phải", value: "left-right" },
            { label: "Logo trái — Menu giữa", value: "left-center" },
            { label: "Logo trên — Menu dưới", value: "stacked" },
          ],
        },
        navPosition: {
          type: "select",
          label: "Vị trí cụm nút Nav",
          options: [
            { label: "Bên trái", value: "left" },
            { label: "Ở giữa", value: "center" },
            { label: "Bên phải", value: "right" },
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
        logoSrc: "",
        logoAlt: "Logo thương hiệu",
        desktopBackgroundImage: "",
        mobileBackgroundImage: "",
        mobileMenuBackgroundColor: "#ffffff",
        mobileMenuTextColor: "#0f172a",
        layout: "left-right",
        navPosition: "right",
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
        logoSrc,
        logoAlt,
        desktopBackgroundImage,
        mobileBackgroundImage,
        mobileMenuBackgroundColor,
        mobileMenuTextColor,
        layout,
        navPosition,
        sticky,
        themeTone,
        visualStyle,
        frame,
        layer,
        navItems: NavItems,
        puck,
      }) => {
        const [mobileOpen, setMobileOpen] = useState(false);
        const isDark = themeTone === "dark";
        const customStyle = {
          ...buildBlockRootStyle({
          visualStyle,
          frame,
          layer,
          isEditing: puck.isEditing,
          }),
          ...(desktopBackgroundImage ? {
            backgroundImage: `url("${desktopBackgroundImage}")`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          } : {}),
        };
        const containerLayoutCls =
          layout === "stacked"
            ? "flex-col items-center gap-3"
            : layout === "left-center"
              ? "items-center justify-between gap-4"
              : "items-center justify-between gap-4";
        const effectiveNavPosition = navPosition ?? (layout === "left-center" ? "center" : "right");
        const slotWrapCls =
              layout === "stacked"
            ? "studio-header-nav studio-header-nav-stacked w-full justify-center"
            : effectiveNavPosition === "left"
              ? "studio-header-nav justify-start"
              : effectiveNavPosition === "center"
                ? "studio-header-nav studio-header-nav-center absolute left-1/2 -translate-x-1/2"
                : "studio-header-nav ml-auto justify-end";
        const headerContainerCls = layout === "stacked"
          ? `mx-auto flex max-w-6xl px-6 py-3.5 ${containerLayoutCls}`
          : `relative mx-auto flex max-w-6xl px-6 py-3.5 ${containerLayoutCls}`;

        return (
          <header
            id={id}
            style={customStyle}
            className={`studio-header-responsive relative w-full border-b ${
              sticky ? "sticky top-0 z-30 backdrop-blur-md" : ""
            } ${
              isDark
                ? "border-slate-800 bg-slate-950/95 text-white"
                : "border-slate-200 bg-white/95 text-slate-900"
            }`}
          >
            <div className={headerContainerCls}>
              <a
                href="#"
                onClick={(e) => {
                  if (puck.isEditing) e.preventDefault();
                }}
                className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight"
              >
                {logoSrc ? <img src={logoSrc} alt={logoAlt || "Logo thương hiệu"} className="h-8 w-8 shrink-0 object-contain" /> : null}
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
                className="studio-header-menu-button inline-flex items-center rounded-lg border border-slate-300/60 px-2.5 py-1.5 text-xs font-medium"
                aria-expanded={mobileOpen}
                aria-controls={`header-mobile-menu-${id}`}
              >
                {mobileOpen ? "×" : "☰"}
              </button>
            </div>

            {mobileOpen && <button type="button" aria-label="Đóng menu" className="studio-header-drawer-backdrop" onClick={() => setMobileOpen(false)} />}
            <aside
              id={`header-mobile-menu-${id}`}
              data-mobile-menu-panel={id}
              aria-hidden={!mobileOpen}
              className="studio-header-drawer"
              style={{
                ["--studio-sidebar-text" as string]: mobileMenuTextColor || "#0f172a",
                backgroundColor: mobileMenuBackgroundColor || "#ffffff",
                color: mobileMenuTextColor || "#0f172a",
                ...(mobileBackgroundImage ? { backgroundImage: `url("${mobileBackgroundImage}")`, backgroundSize: "cover", backgroundPosition: "center" } : {}),
              } as CSSProperties}
              onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setMobileOpen(false); }}
            >
              <div className="studio-header-drawer-inner">
                <div className="studio-header-drawer-brand">
                  {logoSrc ? <img src={logoSrc} alt={logoAlt || "Logo thương hiệu"} className="h-8 w-8 object-contain" /> : null}
                  <span>{brandText}</span>
                </div>
                <NavItems className="flex flex-col gap-2" minEmptyHeight={puck.isEditing ? 36 : 0} />
              </div>
            </aside>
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
    ...makeCanvasLifecycle<FooterProps>("Footer"),
    defaultProps: {
      brandName: "MyBrand",
      copyright: "© 2026 MyBrand. All rights reserved.",
      links: [] as unknown as Slot,
    },
    render: ({ id, brandName, copyright, visualStyle, frame, layer, links: Links, puck }) => (
      <footer
        id={id}
        style={buildBlockRootStyle({
          visualStyle,
          frame,
          layer,
          isEditing: puck.isEditing,
        })}
        className="border-t border-slate-200 bg-slate-950 px-6 py-10 text-slate-300"
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <div
              className="text-base font-bold"
              style={visualStyle?.textColor ? { color: visualStyle.textColor } : undefined}
            >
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
      frame: createArrangeField("Vị trí & Kích thước"),
      content: {
        type: "slot",
        label: "Nội dung bên trong",
      },
    },
    ...makeCanvasLifecycle<ContainerProps>("Container"),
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
      frame,
      layer,
      content: Content,
      puck,
    }) => {
      const { isFreeformParent } = useFreeformParent();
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
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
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
      frame: createArrangeField("Vị trí & Kích thước"),
      items: {
        type: "slot",
        label: "Vùng thả phần tử con",
      },
    },
    ...makeCanvasLifecycle<FlexBoxProps>("FlexBox"),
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
      frame,
      layer,
      items: Items,
      puck,
    }) => {
      const { isFreeformParent } = useFreeformParent();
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
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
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

export const freeformFrameComponent =
  defineRegistryComponent<FreeformFrameProps>({
    type: "FreeformFrame",
    label: "Khung thiết kế tự do",
    category: "layout",
    aiDescription:
      "Canva/Figma freeform section allowing absolute positioning, overlapping layers, rotation, and resize handles.",
    exportKind: "static",
    slotFields: ["items"],
    propsSchema: FreeformFramePropsSchema,
    puckConfig: {
      label: "Khung thiết kế tự do",
      fields: {
        title: { type: "text", label: "Tên khung (gợi nhớ)" },
        minHeight: {
          type: "number",
          label: "Chiều cao khung (px)",
          min: 160,
          max: 2000,
        },
        keepFreeformOnMobile: {
          type: "radio",
          label: "Trên điện thoại (Mobile)",
          options: [
            { label: "Tự xếp dọc dễ đọc", value: false },
            { label: "Giữ bố cục tự do", value: true },
          ],
        },
        visualStyle: createSpacingBoxField("Nền, viền & bo góc khung"),
        frame: createArrangeField("Kích thước & Xoay"),
        items: {
          type: "slot",
          label: "Các đối tượng tự do bên trong",
        },
      },
      resolveData: (data) => {
        const { changed, normalized } = normalizeFreeformSlotItems(data.props.items);
        if (!changed) return { props: data.props };
        return {
          props: {
            ...data.props,
            items: normalized as unknown as Slot,
          },
        };
      },
      resolvePermissions: (data) => {
        const layer = data.props.layer as ElementLayerMeta | undefined;
        if (layer?.locked) {
          return { drag: false, edit: false, duplicate: false, delete: false };
        }
        return {};
      },
      defaultProps: {
        title: "Khung sáng tạo tự do",
        minHeight: 460,
        keepFreeformOnMobile: false,
        items: [] as unknown as Slot,
      },
      render: ({
        id,
        title,
        minHeight,
        keepFreeformOnMobile,
        visualStyle,
        frame,
        layer,
        items: Items,
        puck,
      }) => {
        const boxHeight = minHeight ?? 460;
        const mobileCls = keepFreeformOnMobile
          ? ""
          : "max-md:[&_.canva-freeform-slot]:min-h-0! max-md:[&_.canva-freeform-slot>*]:static! max-md:[&_.canva-freeform-slot>*]:w-full! max-md:[&_.canva-freeform-slot>*]:h-auto! max-md:[&_.canva-freeform-slot>*]:mb-3!";

        return (
          <FreeformParentProvider value={{ isFreeformParent: true, frameId: id }}>
            <section
              id={id}
              data-freeform-frame={id}
              data-keep-freeform-mobile={keepFreeformOnMobile ? "true" : "false"}
              style={buildBlockRootStyle({
                visualStyle,
                frame,
                layer,
                isEditing: puck.isEditing,
                extra: {
                  minHeight: `${boxHeight}px`,
                },
              })}
              className={`relative mx-auto w-full max-w-6xl overflow-hidden bg-white ${
                puck.isEditing
                  ? "border border-dashed border-indigo-300/80 shadow-xs"
                  : ""
              } ${mobileCls}`}
            >
              {puck.isEditing && (
                <div className="pointer-events-none absolute top-2 left-2.5 z-0 rounded bg-indigo-50/90 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                  {title || "Khung thiết kế tự do"} • Kéo & chồng lớp tự do
                </div>
              )}
              <Items
                style={{ minHeight: `${boxHeight}px`, isolation: "isolate" }}
                className="canva-freeform-slot relative h-full w-full"
                minEmptyHeight={puck.isEditing ? boxHeight : 0}
              />
            </section>
          </FreeformParentProvider>
        );
      },
    },
  });

export const groupBlockComponent = defineRegistryComponent<GroupBlockProps>({
  type: "GroupBlock",
  label: "Nhóm đối tượng (Group)",
  category: "layout",
  aiDescription:
    "Grouped container keeping child elements bundled together cleanly.",
  exportKind: "static",
  slotFields: ["items"],
  propsSchema: GroupBlockPropsSchema,
  puckConfig: {
    label: "Nhóm đối tượng (Group)",
    fields: {
      visualStyle: createSpacingBoxField("Nền, viền & bo góc nhóm"),
      frame: createArrangeField("Vị trí & Kích thước"),
      items: { type: "slot", label: "Các lớp trong nhóm" },
    },
    ...makeCanvasLifecycle<GroupBlockProps>("GroupBlock"),
    resolveData: (data) => {
      const { changed, normalized } = normalizeFreeformSlotItems(data.props.items);
      if (!changed) return { props: data.props };
      return {
        props: {
          ...data.props,
          items: normalized as unknown as Slot,
        },
      };
    },
    defaultProps: {
      mode: "freeform",
      items: [] as unknown as Slot,
    },
    render: ({ id, mode, visualStyle, frame, layer, items: Items, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const isFreeform = mode !== "stack";
      return (
        <FreeformParentProvider
          value={{ isFreeformParent: isFreeform, frameId: id }}
        >
          <div
            id={id}
            data-group-block={id}
            style={buildBlockRootStyle({
              visualStyle,
              frame,
              layer,
              isFreeformChild: isFreeformParent,
              isEditing: puck.isEditing,
            })}
            className={`relative overflow-visible ${
              puck.isEditing ? "outline-1 outline-dashed outline-blue-300/70" : ""
            }`}
          >
            <Items
              style={isFreeform ? { isolation: "isolate" } : undefined}
              className={
                isFreeform
                  ? "canva-freeform-slot relative h-full w-full"
                  : "space-y-3"
              }
              minEmptyHeight={puck.isEditing ? 48 : 0}
            />
          </div>
        </FreeformParentProvider>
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
      frame: createArrangeField("Kích thước & Xoay"),
      col1: { type: "slot", label: "Cột 1" },
      col2: { type: "slot", label: "Cột 2" },
      col3: { type: "slot", label: "Cột 3" },
    },
    ...makeCanvasLifecycle<ColumnsProps>("Columns"),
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
      frame,
      layer,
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
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isEditing: puck.isEditing,
          })}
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
      frame: createArrangeField("Vị trí & Kích thước"),
      interactions: createFlowEditorField("Flow khi bấm nút"),
    },
    ...makeCanvasLifecycle<ButtonProps>("Button"),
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
      frame,
      layer,
      interactions,
      puck,
    }) => {
      const { isFreeformParent } = useFreeformParent();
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

      const btnStyle = buildBlockRootStyle({
        visualStyle,
        frame,
        layer,
        isFreeformChild: isFreeformParent,
        isEditing: puck.isEditing,
      });

      if (isFreeformParent) {
        return (
          <button
            id={id}
            type="button"
            data-flow-el="true"
            data-layer-locked={layer?.locked ? "true" : undefined}
            style={btnStyle}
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
        );
      }

      const wrapCls =
        align === "center"
          ? "text-center"
          : align === "right"
            ? "text-right"
            : "text-left";

      return (
        <div
          className={wrapCls}
          style={layer?.hidden ? { display: "none" } : undefined}
        >
          <button
            id={id}
            type="button"
            data-flow-el="true"
            data-layer-locked={layer?.locked ? "true" : undefined}
            style={btnStyle}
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
  label: "Tiêu đề (Heading)",
  category: "basic",
  aiDescription:
    "Standalone heading with custom font, size (px), weight, color, and alignment.",
  exportKind: "static",
  propsSchema: HeadingPropsSchema,
  puckConfig: {
    label: "Tiêu đề (Heading)",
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
      visualStyle: createTypographyField("Font, Cỡ chữ, Căn lề & Màu chữ"),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    ...makeCanvasLifecycle<HeadingProps>("Heading"),
    defaultProps: {
      text: "Tiêu đề mục mới",
      level: "h2",
      align: "left",
    },
    render: ({ id, text, level, align, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const Tag = level ?? "h2";
      const sizeCls =
        Tag === "h1"
          ? "text-4xl font-bold"
          : Tag === "h3"
            ? "text-xl font-semibold"
            : "text-2xl font-bold";
      const effAlign = visualStyle?.textAlign ?? align;
      const alignCls =
        effAlign === "center"
          ? "text-center"
          : effAlign === "right"
            ? "text-right"
            : "text-left";
      return (
        <Tag
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className={`${
            isFreeformParent ? "overflow-hidden" : "mx-auto max-w-4xl px-6 py-3"
          } ${sizeCls} text-slate-900 ${alignCls}`}
        >
          <InlineText
            value={text}
            isEditing={puck.isEditing}
            componentId={id}
            propName="text"
          />
        </Tag>
      );
    },
  },
});

export const textBlockComponent = defineRegistryComponent<TextBlockProps>({
  type: "TextBlock",
  label: "Đoạn văn bản",
  category: "basic",
  aiDescription: "Paragraph body text block with custom typography and color.",
  exportKind: "static",
  propsSchema: TextBlockPropsSchema,
  puckConfig: {
    label: "Đoạn văn bản",
    fields: {
      content: { type: "textarea", label: "Nội dung đoạn văn" },
      visualStyle: createTypographyField("Font, Cỡ chữ, Căn lề & Màu chữ"),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    ...makeCanvasLifecycle<TextBlockProps>("TextBlock"),
    defaultProps: {
      content: "Nhập nội dung giới thiệu hoặc mô tả chi tiết tại đây.",
      align: "left",
    },
    render: ({ id, content, align, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const effAlign = visualStyle?.textAlign ?? align;
      const alignCls =
        effAlign === "center"
          ? "text-center"
          : effAlign === "right"
            ? "text-right"
            : "text-left";
      return (
        <p
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className={`${
            isFreeformParent ? "overflow-hidden" : "mx-auto max-w-4xl px-6 py-2"
          } leading-relaxed text-slate-700 ${alignCls}`}
        >
          <InlineText
            value={content}
            isEditing={puck.isEditing}
            componentId={id}
            propName="content"
            multiline
          />
        </p>
      );
    },
  },
});

export const imageBlockComponent = defineRegistryComponent<ImageBlockProps>({
  type: "ImageBlock",
  label: "Hình ảnh",
  category: "basic",
  aiDescription:
    "Responsive image block supporting freeform resize, non-destructive crop, fit/fill, opacity, and 4-corner radius.",
  exportKind: "static",
  propsSchema: ImageBlockPropsSchema,
  puckConfig: {
    label: "Hình ảnh",
    fields: {
      src: { type: "text", label: "Đường dẫn ảnh (URL)" },
      alt: { type: "text", label: "Mô tả ảnh (Alt)" },
      fit: {
        type: "radio",
        label: "Hiển thị trong khung",
        options: [
          { label: "Phủ đầy (Fill)", value: "fill" },
          { label: "Vừa khung (Fit)", value: "fit" },
        ],
      },
      cropZoom: {
        type: "number",
        label: "Phóng to cắt ảnh (1 – 4x)",
        min: 1,
        max: 4,
        step: 0.1,
      },
      focusX: {
        type: "number",
        label: "Tâm ngang (%)",
        min: 0,
        max: 100,
      },
      focusY: {
        type: "number",
        label: "Tâm dọc (%)",
        min: 0,
        max: 100,
      },
      layerMode: {
        type: "select",
        label: "Chế độ lớp (trong bố cục thường)",
        options: [
          { label: "Khối trong dòng (Mặc định)", value: "flow" },
          { label: "Nổi lên trên layer khác", value: "front" },
          { label: "Nằm dưới layer khác", value: "behind" },
          { label: "Làm ảnh nền phủ kín khối cha", value: "background" },
        ],
      },
      anchor: {
        type: "select",
        label: "Vị trí căn (khi ở trong dòng)",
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
        label: "Độ rộng ảnh (%) khi ở trong dòng",
        min: 10,
        max: 100,
      },
      caption: { type: "text", label: "Chú thích (tùy chọn)" },
      frame: createArrangeField("Vị trí & Kích thước"),
      visualStyle: createSpacingBoxField("Bo 4 góc, viền, đổ bóng & độ mờ", {
        showPadding: false,
      }),
    },
    ...makeCanvasLifecycle<ImageBlockProps>("ImageBlock"),
    defaultProps: {
      src: "/images/builder-illustration.png",
      alt: "Hình minh họa website",
      rounded: "none",
      layerMode: "flow",
      anchor: "center",
      widthPercent: 100,
      opacity: 100,
      fit: "fill",
      cropZoom: 1,
      focusX: 50,
      focusY: 50,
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
      fit,
      cropZoom,
      focusX,
      focusY,
      caption,
      visualStyle,
      frame,
      layer,
      puck,
    }) => {
      const { isFreeformParent } = useFreeformParent();
      const hasCustomRadius = Boolean(resolveCornerRadiusCss(visualStyle));
      const fallbackRadiusCls = hasCustomRadius
        ? ""
        : rounded === "none"
          ? "rounded-none"
          : rounded === "md"
            ? "rounded-lg"
            : "rounded-none";

      const legacyOpacity =
        typeof visualStyle?.opacity === "number"
          ? undefined
          : typeof opacity === "number"
            ? Math.max(0.1, Math.min(1, opacity / 100))
            : undefined;

      const fx = typeof focusX === "number" ? focusX : 50;
      const fy = typeof focusY === "number" ? focusY : 50;
      const zoomScale = typeof cropZoom === "number" && cropZoom > 1 ? cropZoom : 1;

      const imgCropStyle: CSSProperties = {
        width: "100%",
        height: "100%",
        objectFit: fit === "fit" ? "contain" : "cover",
        objectPosition: `${fx}% ${fy}%`,
        transform: zoomScale > 1 ? `scale(${zoomScale})` : undefined,
        transformOrigin: `${fx}% ${fy}%`,
        display: "block",
      };

      const frameStyle = buildBlockRootStyle({
        visualStyle,
        frame,
        layer,
        isFreeformChild: isFreeformParent,
        isEditing: puck.isEditing,
        extra: {
          ...(legacyOpacity !== undefined ? { opacity: legacyOpacity } : {}),
        },
      });

      if (isFreeformParent) {
        return (
          <figure
            id={id}
            data-image-crop-box="true"
            data-layer-locked={layer?.locked ? "true" : undefined}
            style={{
              ...frameStyle,
              overflow: "hidden",
            }}
            className={`shadow-sm ${fallbackRadiusCls}`}
          >
            <img
              src={src}
              alt={alt || "Image"}
              style={imgCropStyle}
              draggable={false}
            />
          </figure>
        );
      }

      if (layerMode === "background") {
        return (
          <figure
            id={id}
            data-image-layer="background"
            style={{
              ...(layer?.hidden ? { display: "none" } : {}),
              opacity:
                legacyOpacity ??
                (typeof visualStyle?.opacity === "number"
                  ? visualStyle.opacity / 100
                  : 1),
            }}
            className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-hidden"
          >
            <img
              src={src}
              alt={alt || "Background image"}
              style={{
                ...imgCropStyle,
                ...getElementStyleObject(visualStyle),
              }}
              className={`h-full w-full ${fallbackRadiusCls}`}
            />
            {puck.isEditing && (
              <span className="pointer-events-auto absolute top-2 right-2 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                Ảnh nền Layer
              </span>
            )}
          </figure>
        );
      }

      const safeWidth =
        typeof widthPercent === "number"
          ? Math.max(10, Math.min(100, widthPercent))
          : 100;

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
          data-image-crop-box="true"
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={frameStyle}
          className={`mx-auto max-w-4xl px-6 ${layerCls}`}
        >
          <div
            style={{
              width: typeof frame?.w === "number" ? "100%" : `${safeWidth}%`,
              height: typeof frame?.h === "number" ? `${frame.h}px` : undefined,
            }}
            className={`max-h-[460px] overflow-hidden shadow-sm ${anchorJustifyCls} ${fallbackRadiusCls}`}
          >
            <img
              src={src}
              alt={alt || "Image"}
              style={imgCropStyle}
              className="max-h-[460px] w-full"
            />
          </div>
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
    render: ({ id, height, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const hCls =
        height === "sm"
          ? "h-4"
          : height === "lg"
            ? "h-14"
            : height === "xl"
              ? "h-22"
              : "h-8";
      return (
        <div
          id={id}
          style={getBoxLayoutStyle({
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className={`w-full ${hCls}`}
          aria-hidden="true"
        />
      );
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
    render: ({ id, lineStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      return (
        <div
          id={id}
          style={getBoxLayoutStyle({
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className={isFreeformParent ? "flex items-center" : "mx-auto max-w-5xl px-6 py-4"}
        >
          <hr
            className={`w-full border-slate-200 ${
              lineStyle === "dashed" ? "border-dashed" : "border-solid"
            }`}
          />
        </div>
      );
    },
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
      frame,
      layer,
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
      const heroCustomStyle = buildBlockRootStyle({
        visualStyle,
        frame,
        layer,
        isEditing: puck.isEditing,
      });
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
    render: ({ id, sectionTitle, visualStyle, frame, layer, items, puck }) => (
      <section
        id={id}
        style={buildBlockRootStyle({
          visualStyle,
          frame,
          layer,
          isEditing: puck.isEditing,
        })}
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
    render: ({ id, sectionTitle, visualStyle, frame, layer, plans, puck }) => (
      <section
        id={id}
        style={buildBlockRootStyle({
          visualStyle,
          frame,
          layer,
          isEditing: puck.isEditing,
        })}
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
      frame,
      layer,
      fields,
      puck,
    }) => {
      const hasEndpoint = Boolean(endpointUrl && endpointUrl.trim().length > 0);
      const activeFields =
        Array.isArray(fields) && fields.length > 0
          ? fields
          : DEFAULT_CONTACT_FORM_FIELDS;
      const formCustomStyle = buildBlockRootStyle({
        visualStyle,
        frame,
        layer,
        isEditing: puck.isEditing,
      });

      return (
        <section
          id="contact"
          style={layer?.hidden ? { display: "none" } : undefined}
          className="bg-slate-50 px-6 py-16 text-slate-900"
        >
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
    render: ({ id, visualStyle, frame, layer, tabs, puck }) => {
      const [activeIdx, setActiveIdx] = useState(0);
      const list = tabs ?? [];

      return (
        <section
          id={id}
          data-tabs-root={id}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isEditing: puck.isEditing,
          })}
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
    render: ({ id, sectionTitle, visualStyle, frame, layer, items, puck }) => {
      const [openIdx, setOpenIdx] = useState<number | null>(0);
      return (
        <section
          id={id}
          data-accordion-root={id}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isEditing: puck.isEditing,
          })}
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

function sanitizeVideoEmbedUrl(raw?: string): { kind: "iframe" | "video" | "empty"; url: string } {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { kind: "empty", url: "" };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { kind: "empty", url: "" };
    }
    const host = parsed.hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      let vid = parsed.searchParams.get("v");
      if (!vid && host.includes("youtu.be")) {
        vid = parsed.pathname.slice(1).split("/")[0] ?? null;
      }
      if (!vid && parsed.pathname.includes("/embed/")) {
        vid = parsed.pathname.split("/embed/")[1]?.split("/")[0] ?? null;
      }
      if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return { kind: "iframe", url: `https://www.youtube.com/embed/${vid}` };
      }
    }
    if (host.includes("vimeo.com")) {
      const idMatch = parsed.pathname.match(/\/(\d+)/);
      if (idMatch?.[1]) {
        return { kind: "iframe", url: `https://player.vimeo.com/video/${idMatch[1]}` };
      }
    }
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(trimmed)) {
      return { kind: "video", url: trimmed };
    }
  } catch {
    return { kind: "empty", url: "" };
  }
  return { kind: "empty", url: "" };
}

const INLINE_ICON_PATHS: Record<IconBlockProps["iconName"], string[]> = {
  star: [
    "M3.612 15.443c-.386.198-.824-.149-.746-.592l.83-4.73L.173 6.765c-.329-.314-.158-.888.283-.95l4.898-.696L7.538.792c.197-.39.73-.39.927 0l2.184 4.327 4.898.696c.441.062.612.636.282.95l-3.522 3.356.83 4.73c.078.443-.36.79-.746.592L8 13.187l-4.389 2.256z",
  ],
  heart: [
    "M8 1.314C12.438-3.248 23.534 4.735 8 15-7.534 4.736 3.562-3.248 8 1.314",
  ],
  check: [
    "M12.736 3.97a.733.733 0 0 1 1.047 0c.286.289.29.756.01 1.05L7.88 12.01a.733.733 0 0 1-1.065.02L3.217 8.384a.757.757 0 0 1 0-1.06.733.733 0 0 1 1.047 0l3.052 3.093 5.4-6.425z",
  ],
  rocket: [
    "M9.752 6.193c.599.6 1.73.437 2.528-.362s.96-1.932.362-2.531c-.599-.6-1.73-.438-2.528.361-.798.8-.96 1.933-.362 2.532",
    "M15.811 3.312c-.363 1.534-1.334 3.626-3.64 6.218l-.24 2.408a2.56 2.56 0 0 1-.732 1.526L8.817 15.85a.51.51 0 0 1-.867-.434l.27-1.899c.04-.28-.013-.593-.131-.956a9 9 0 0 0-.249-.657l-.082-.202c-.815-.197-1.578-.662-2.191-1.277-.614-.615-1.079-1.379-1.275-2.195l-.203-.083a10 10 0 0 0-.655-.248c-.363-.119-.675-.172-.955-.132l-1.896.27A.51.51 0 0 1 .15 7.17l2.382-2.386c.41-.41.947-.67 1.524-.734h.006l2.4-.238C9.005 1.55 11.087.582 12.623.208c.89-.217 1.59-.232 2.08-.188.244.023.435.06.57.093q.1.026.16.045c.184.06.279.13.351.295l.029.073a3.5 3.5 0 0 1 .157.721c.055.485.051 1.178-.159 2.065m-4.828 7.475.04-.04-.107 1.081a1.54 1.54 0 0 1-.44.913l-1.298 1.3.054-.38c.072-.506-.034-.993-.172-1.418a9 9 0 0 0-.164-.45c.738-.065 1.462-.38 2.087-1.006M5.205 5c-.625.626-.94 1.351-1.004 2.09a9 9 0 0 0-.45-.164c-.424-.138-.91-.244-1.416-.172l-.38.054 1.3-1.3c.245-.246.566-.401.91-.44l1.08-.107zm9.406-3.961c-.38-.034-.967-.027-1.746.163-1.558.38-3.917 1.496-6.937 4.521-.62.62-.799 1.34-.687 2.051.107.676.483 1.362 1.048 1.928.564.565 1.25.941 1.924 1.049.71.112 1.429-.067 2.048-.688 3.079-3.083 4.192-5.444 4.556-6.987.183-.771.18-1.345.138-1.713a3 3 0 0 0-.045-.283 3 3 0 0 0-.3-.041Z",
    "M7.009 12.139a7.6 7.6 0 0 1-1.804-1.352A7.6 7.6 0 0 1 3.794 8.86c-1.102.992-1.965 5.054-1.839 5.18.125.126 3.936-.896 5.054-1.902Z",
  ],
  sparkles: [
    "M7.657 6.247c.11-.33.576-.33.686 0l.645 1.937a2.89 2.89 0 0 0 1.829 1.828l1.936.645c.33.11.33.576 0 .686l-1.937.645a2.89 2.89 0 0 0-1.828 1.829l-.645 1.936a.361.361 0 0 1-.686 0l-.645-1.937a2.89 2.89 0 0 0-1.828-1.828l-1.937-.645a.361.361 0 0 1 0-.686l1.937-.645a2.89 2.89 0 0 0 1.828-1.828zM3.794 1.148a.217.217 0 0 1 .412 0l.387 1.162c.173.518.579.924 1.097 1.097l1.162.387a.217.217 0 0 1 0 .412l-1.162.387A1.73 1.73 0 0 0 4.593 5.69l-.387 1.162a.217.217 0 0 1-.412 0L3.407 5.69A1.73 1.73 0 0 0 2.31 4.593l-1.162-.387a.217.217 0 0 1 0-.412l1.162-.387A1.73 1.73 0 0 0 3.407 2.31zM10.863.099a.145.145 0 0 1 .274 0l.258.774c.115.346.386.617.732.732l.774.258a.145.145 0 0 1 0 .274l-.774.258a1.16 1.16 0 0 0-.732.732l-.258.774a.145.145 0 0 1-.274 0l-.258-.774a1.16 1.16 0 0 0-.732-.732L9.1 2.137a.145.145 0 0 1 0-.274l.774-.258c.346-.115.617-.386.732-.732z",
  ],
  shield: [
    "M5.338 1.59a61 61 0 0 0-2.837.856.48.48 0 0 0-.328.39c-.554 4.157.726 7.19 2.253 9.188a10.7 10.7 0 0 0 2.287 2.233c.346.244.652.42.893.533q.18.085.293.118a1 1 0 0 0 .101.025 1 1 0 0 0 .1-.025q.114-.034.294-.118c.24-.113.547-.29.893-.533a10.7 10.7 0 0 0 2.287-2.233c1.527-1.997 2.807-5.031 2.253-9.188a.48.48 0 0 0-.328-.39c-.651-.213-1.75-.56-2.837-.855C9.552 1.29 8.531 1.067 8 1.067c-.53 0-1.552.223-2.662.524zM5.072.56C6.157.265 7.31 0 8 0s1.843.265 2.928.56c1.11.3 2.229.655 2.887.87a1.54 1.54 0 0 1 1.044 1.262c.596 4.477-.787 7.795-2.465 9.99a11.8 11.8 0 0 1-2.517 2.453 7 7 0 0 1-1.048.625c-.28.132-.581.24-.829.24s-.548-.108-.829-.24a7 7 0 0 1-1.048-.625 11.8 11.8 0 0 1-2.517-2.453C1.928 10.487.545 7.169 1.141 2.692A1.54 1.54 0 0 1 2.185 1.43 63 63 0 0 1 5.072.56",
    "M10.854 5.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 7.793l2.646-2.647a.5.5 0 0 1 .708 0",
  ],
  zap: [
    "M11.251.068a.5.5 0 0 1 .227.58L9.677 6.5H13a.5.5 0 0 1 .364.843l-8 8.5a.5.5 0 0 1-.842-.49L6.323 9.5H3a.5.5 0 0 1-.364-.843l8-8.5a.5.5 0 0 1 .615-.09zM4.157 8.5H7a.5.5 0 0 1 .478.647L6.11 13.59l5.732-6.09H9a.5.5 0 0 1-.478-.647L9.89 2.41z",
  ],
  mail: [
    "M0 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v.217l7 4.2 7-4.2V4a1 1 0 0 0-1-1zm13 2.383-4.708 2.825L15 11.105zm-.034 6.876-5.64-3.471L8 9.583l-1.326-.795-5.64 3.47A1 1 0 0 0 2 13h12a1 1 0 0 0 .966-.741M1 11.105l4.708-2.897L1 5.383z",
  ],
  phone: [
    "M3.654 1.328a.678.678 0 0 0-1.015-.063L1.605 2.3c-.483.484-.661 1.169-.45 1.77a17.6 17.6 0 0 0 4.168 6.608 17.6 17.6 0 0 0 6.608 4.168c.601.211 1.286.033 1.77-.45l1.034-1.034a.678.678 0 0 0-.063-1.015l-2.307-1.794a.68.68 0 0 0-.58-.122l-2.19.547a1.75 1.75 0 0 1-1.657-.459L5.482 8.062a1.75 1.75 0 0 1-.46-1.657l.548-2.19a.68.68 0 0 0-.122-.58zM1.884.511a1.745 1.745 0 0 1 2.612.163L6.29 2.98c.329.423.445.974.315 1.494l-.547 2.19a.68.68 0 0 0 .178.643l2.457 2.457a.68.68 0 0 0 .644.178l2.189-.547a1.75 1.75 0 0 1 1.494.315l2.306 1.794c.829.645.905 1.87.163 2.611l-1.034 1.034c-.74.74-1.846 1.065-2.877.702a18.6 18.6 0 0 1-7.01-4.42 18.6 18.6 0 0 1-4.42-7.009c-.362-1.03-.037-2.137.703-2.877z",
  ],
  "map-pin": [
    "M12.166 8.94c-.524 1.062-1.234 2.12-1.96 3.07A32 32 0 0 1 8 14.58a32 32 0 0 1-2.206-2.57c-.726-.95-1.436-2.008-1.96-3.07C3.304 7.867 3 6.862 3 6a5 5 0 0 1 10 0c0 .862-.305 1.867-.834 2.94M8 16s6-5.686 6-10A6 6 0 0 0 2 6c0 4.314 6 10 6 10",
    "M8 8a2 2 0 1 1 0-4 2 2 0 0 1 0 4m0 1a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  ],
  award: [
    "M9.669.864 8 0 6.331.864l-1.858.282-.842 1.68-1.337 1.32L2.6 6l-.306 1.854 1.337 1.32.842 1.68 1.858.282L8 12l1.669-.864 1.858-.282.842-1.68 1.337-1.32L13.4 6l.306-1.854-1.337-1.32-.842-1.68zm1.196 1.193.684 1.365 1.086 1.072L12.387 6l.248 1.506-1.086 1.072-.684 1.365-1.51.229L8 10.874l-1.355-.702-1.51-.229-.684-1.365-1.086-1.072L3.614 6l-.25-1.506 1.087-1.072.684-1.365 1.51-.229L8 1.126l1.356.702z",
    "M4 11.794V16l4-1 4 1v-4.206l-2.018.306L8 13.126 6.018 12.1z",
  ],
  users: [
    "M15 14s1 0 1-1-1-4-5-4-5 3-5 4 1 1 1 1zm-7.978-1L7 12.996c.001-.264.167-1.03.76-1.72C8.312 10.629 9.282 10 11 10c1.717 0 2.687.63 3.24 1.276.593.69.758 1.457.76 1.72l-.008.002-.014.002zM11 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4m3-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6.936 9.28a6 6 0 0 0-1.23-.247A7 7 0 0 0 5 9c-4 0-5 3-5 4q0 1 1 1h4.216A2.24 2.24 0 0 1 5 13c0-1.01.377-2.042 1.09-2.904.243-.294.526-.569.846-.816M4.92 10A5.5 5.5 0 0 0 4 13H1c0-.26.164-1.03.76-1.724.545-.636 1.492-1.256 3.16-1.275ZM1.5 5.5a3 3 0 1 1 6 0 3 3 0 0 1-6 0m3-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  ],
  "arrow-right": [
    "M1 8a.5.5 0 0 1 .5-.5h11.793l-3.147-3.146a.5.5 0 0 1 .708-.708l4 4a.5.5 0 0 1 0 .708l-4 4a.5.5 0 0 1-.708-.708L13.293 8.5H1.5A.5.5 0 0 1 1 8",
  ],
  play: [
    "m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393",
  ],
};

export const shapeBlockComponent = defineRegistryComponent<ShapeBlockProps>({
  type: "ShapeBlock",
  label: "Hình khối",
  category: "basic",
  aiDescription: "Decorative or container shape supporting solid fill, gradient, 4-corner radius, and freeform stacking.",
  exportKind: "static",
  propsSchema: ShapeBlockPropsSchema,
  puckConfig: {
    label: "Hình khối",
    fields: {
      shapeType: {
        type: "select",
        label: "Hình dáng",
        options: [
          { label: "Hình chữ nhật", value: "rectangle" },
          { label: "Hình tròn / Oval", value: "circle" },
          { label: "Bo viên thuốc (Pill)", value: "pill" },
          { label: "Tam giác", value: "triangle" },
          { label: "Đường thẳng", value: "line" },
        ],
      },
      label: { type: "text", label: "Chữ bên trong (tùy chọn)" },
      visualStyle: createSpacingBoxField("Màu nền, viền, bo góc & độ mờ"),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    defaultProps: {
      shapeType: "rectangle",
      label: "",
      visualStyle: {
        backgroundColor: "#e0e7ff",
      },
    },
    render: ({ id, shapeType, label, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const isFreeformShape = isFreeformParent ||
        (typeof frame?.x === "number" && typeof frame?.y === "number");
      const isLine = shapeType === "line";
      const isTriangle = shapeType === "triangle";
      const shapeFill = visualStyle?.backgroundColor ?? "#e0e7ff";
      const lineThickness = Math.max(2, visualStyle?.borderWidth ?? 4);
      const shapeRadius =
        shapeType === "circle"
          ? "9999px"
          : shapeType === "pill"
            ? "9999px"
            : undefined;
      const rootStyle = buildBlockRootStyle({
        visualStyle,
        frame,
        layer,
        isFreeformChild: isFreeformShape,
        isEditing: puck.isEditing,
        extra: {
          ...(shapeRadius && !resolveCornerRadiusCss(visualStyle)
            ? { borderRadius: shapeRadius }
            : {}),
          ...(isLine || isTriangle
            ? {
                background: "transparent",
                backgroundImage: "none",
                borderColor: "transparent",
                borderWidth: 0,
                boxShadow: "none",
              }
            : {}),
          minHeight: isFreeformShape ? undefined : isLine ? "24px" : "96px",
        },
      });

      if (isLine) {
        return (
          <div
            id={id}
            data-layer-locked={layer?.locked ? "true" : undefined}
            style={rootStyle}
            className={`flex items-center justify-center px-4 py-2 ${
              isFreeformShape ? "" : "mx-auto my-2 max-w-4xl"
            }`}
          >
            <div
              className="w-full rounded-full"
              style={{ height: `${lineThickness}px`, background: shapeFill }}
            />
          </div>
        );
      }

      if (isTriangle) {
        return (
          <div
            id={id}
            data-layer-locked={layer?.locked ? "true" : undefined}
            style={rootStyle}
            className={`relative flex items-center justify-center p-4 text-center text-sm font-semibold text-slate-800 ${
              isFreeformShape ? "" : "mx-auto my-2 max-w-4xl"
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: shapeFill,
                clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
              }}
            />
            {label ? <span className="relative z-10 px-4">{label}</span> : null}
          </div>
        );
      }

      return (
        <div
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={rootStyle}
          className={`flex items-center justify-center bg-indigo-100 p-4 text-sm font-semibold text-slate-800 ${
            isFreeformShape ? "" : "mx-auto my-2 max-w-4xl"
          }`}
        >
          {label ? <span>{label}</span> : null}
        </div>
      );
    },
  },
});

export const iconBlockComponent = defineRegistryComponent<IconBlockProps>({
  type: "IconBlock",
  label: "Biểu tượng",
  category: "basic",
  aiDescription: "Crisp inline vector icon with color, size, and box styles.",
  exportKind: "static",
  propsSchema: IconBlockPropsSchema,
  puckConfig: {
    label: "Biểu tượng",
    fields: {
      iconName: {
        type: "select",
        label: "Chọn biểu tượng",
        options: [
          { label: "Lấp lánh (Sparkles)", value: "sparkles" },
          { label: "Ngôi sao (Star)", value: "star" },
          { label: "Trái tim (Heart)", value: "heart" },
          { label: "Dấu tích (Check)", value: "check" },
          { label: "Tên lửa (Rocket)", value: "rocket" },
          { label: "Khiên bảo vệ (Shield)", value: "shield" },
          { label: "Tia chớp (Zap)", value: "zap" },
          { label: "Email", value: "mail" },
          { label: "Điện thoại", value: "phone" },
          { label: "Địa điểm", value: "map-pin" },
          { label: "Huy chương", value: "award" },
          { label: "Đội ngũ", value: "users" },
          { label: "Mũi tên", value: "arrow-right" },
          { label: "Phát (Play)", value: "play" },
        ],
      },
      iconSize: { type: "number", label: "Cỡ biểu tượng (px)", min: 16, max: 120 },
      iconColor: createColorPickerField("Màu biểu tượng"),
      visualStyle: createSpacingBoxField("Nền hộp, viền & bo góc", { showPadding: true }),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    defaultProps: {
      iconName: "sparkles",
      iconSize: 32,
      iconColor: "#4f75ff",
    },
    render: ({ id, iconName, iconSize, iconColor, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const paths = INLINE_ICON_PATHS[iconName ?? "sparkles"] ?? INLINE_ICON_PATHS.sparkles;
      const sz = typeof iconSize === "number" ? iconSize : 32;
      return (
        <div
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className="inline-flex items-center justify-center rounded-xl p-2"
        >
          <svg
            viewBox="0 0 16 16"
            width={sz}
            height={sz}
            fill={iconColor || "#4f75ff"}
            aria-hidden="true"
          >
            {paths.map((d, idx) => (
              <path key={idx} d={d} />
            ))}
          </svg>
        </div>
      );
    },
  },
});

export const videoBlockComponent = defineRegistryComponent<VideoBlockProps>({
  type: "VideoBlock",
  label: "Video",
  category: "basic",
  aiDescription: "Responsive YouTube, Vimeo, or MP4 video block.",
  exportKind: "static",
  propsSchema: VideoBlockPropsSchema,
  puckConfig: {
    label: "Video",
    fields: {
      embedUrl: { type: "text", label: "Link YouTube, Vimeo hoặc .mp4" },
      aspectRatio: {
        type: "select",
        label: "Tỷ lệ khung hình",
        options: [
          { label: "Màn ảnh rộng (16:9)", value: "16/9" },
          { label: "Chuẩn (4:3)", value: "4/3" },
          { label: "Vuông (1:1)", value: "1/1" },
        ],
      },
      caption: { type: "text", label: "Chú thích (tùy chọn)" },
      visualStyle: createSpacingBoxField("Bo góc, viền & đổ bóng", { showPadding: false }),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    defaultProps: {
      embedUrl: "",
      aspectRatio: "16/9",
      caption: "",
    },
    render: ({ id, embedUrl, aspectRatio, caption, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const parsed = sanitizeVideoEmbedUrl(embedUrl);
      const ratioCls =
        aspectRatio === "4/3"
          ? "aspect-[4/3]"
          : aspectRatio === "1/1"
            ? "aspect-square"
            : "aspect-video";

      return (
        <figure
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className={isFreeformParent ? "overflow-hidden" : "mx-auto max-w-4xl px-6 py-4"}
        >
          <div className={`w-full overflow-hidden rounded-2xl bg-slate-900 ${isFreeformParent ? "h-full" : ratioCls}`}>
            {parsed.kind === "iframe" ? (
              <iframe
                src={parsed.url}
                title={caption || "Video"}
                className="h-full w-full border-0"
                allowFullScreen
              />
            ) : parsed.kind === "video" ? (
              <video src={parsed.url} controls className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-1 p-4 text-center text-xs text-slate-400">
                <span className="font-semibold text-slate-200">Khối Video</span>
                <span>Dán link YouTube, Vimeo hoặc file .mp4 ở bảng thuộc tính bên phải</span>
              </div>
            )}
          </div>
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

export const badgeComponent = defineRegistryComponent<BadgeProps>({
  type: "Badge",
  label: "Nhãn nội dung",
  category: "basic",
  aiDescription: "Highlight pill label/tag usable inline or stacked over images.",
  exportKind: "static",
  propsSchema: BadgePropsSchema,
  puckConfig: {
    label: "Nhãn nội dung",
    fields: {
      text: { type: "text", label: "Nội dung nhãn" },
      tone: {
        type: "select",
        label: "Tông màu nhanh",
        options: [
          { label: "Xanh dương", value: "blue" },
          { label: "Xanh ngọc", value: "emerald" },
          { label: "Vàng hổ phách", value: "amber" },
          { label: "Hồng đỏ", value: "rose" },
          { label: "Xám tối giản", value: "slate" },
        ],
      },
      visualStyle: createTypographyField("Font, Cỡ chữ & Màu tùy chỉnh"),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    defaultProps: {
      text: "NỔI BẬT",
      tone: "blue",
    },
    render: ({ id, text, tone, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const toneCls =
        tone === "emerald"
          ? "bg-emerald-100 text-emerald-800"
          : tone === "amber"
            ? "bg-amber-100 text-amber-800"
            : tone === "rose"
              ? "bg-rose-100 text-rose-800"
              : tone === "slate"
                ? "bg-slate-200 text-slate-800"
                : "bg-blue-100 text-blue-800";

      return (
        <span
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-bold tracking-wide ${toneCls}`}
        >
          <InlineText
            value={text}
            isEditing={puck.isEditing}
            componentId={id}
            propName="text"
          />
        </span>
      );
    },
  },
});

export const testimonialComponent = defineRegistryComponent<TestimonialProps>({
  type: "Testimonial",
  label: "Đánh giá khách hàng",
  category: "sections",
  aiDescription: "Customer testimonial card with quote, star rating, author, and role.",
  exportKind: "static",
  propsSchema: TestimonialPropsSchema,
  puckConfig: {
    label: "Đánh giá khách hàng",
    fields: {
      quote: { type: "textarea", label: "Nội dung đánh giá" },
      author: { type: "text", label: "Tên khách hàng" },
      role: { type: "text", label: "Chức vụ / Công ty" },
      rating: { type: "number", label: "Số sao (1–5)", min: 1, max: 5 },
      visualStyle: createSpacingBoxField("Màu nền, viền & bo góc thẻ"),
      frame: createArrangeField("Vị trí & Kích thước"),
    },
    defaultProps: {
      quote: "Website xây dựng nhanh chóng, giao diện chuyên nghiệp và rất dễ tự chỉnh sửa.",
      author: "Nguyễn Minh Anh",
      role: "Giám đốc Marketing",
      rating: 5,
    },
    render: ({ id, quote, author, role, rating, visualStyle, frame, layer, puck }) => {
      const { isFreeformParent } = useFreeformParent();
      const stars = "★".repeat(Math.max(1, Math.min(5, Math.round(rating ?? 5))));
      return (
        <article
          id={id}
          data-layer-locked={layer?.locked ? "true" : undefined}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isFreeformChild: isFreeformParent,
            isEditing: puck.isEditing,
          })}
          className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-sm"
        >
          <div className="mb-2 text-sm text-amber-500" aria-label={`${rating} sao`}>
            {stars}
          </div>
          <p className="text-sm leading-relaxed text-slate-700">
            “
            <InlineText
              value={quote}
              isEditing={puck.isEditing}
              componentId={id}
              propName="quote"
              multiline
            />
            ”
          </p>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="text-sm font-bold text-slate-900">
              <InlineText
                value={author}
                isEditing={puck.isEditing}
                componentId={id}
                propName="author"
              />
            </div>
            {role && <div className="text-xs text-slate-500">{role}</div>}
          </div>
        </article>
      );
    },
  },
});

export const gridLayoutComponent = defineRegistryComponent<GridLayoutProps>({
  type: "GridLayout",
  label: "Bố cục dạng lưới",
  category: "layout",
  aiDescription: "Responsive CSS Grid container for multi-column cards and photo galleries.",
  exportKind: "static",
  slotFields: ["items"],
  propsSchema: GridLayoutPropsSchema,
  puckConfig: {
    label: "Bố cục dạng lưới",
    fields: {
      columnsDesktop: {
        type: "select",
        label: "Số cột trên Desktop",
        options: [
          { label: "2 cột", value: "2" },
          { label: "3 cột", value: "3" },
          { label: "4 cột", value: "4" },
        ],
      },
      gap: { type: "number", label: "Khoảng cách giữa các ô (px)", min: 0, max: 64 },
      visualStyle: createSpacingBoxField("Màu nền & đệm lưới"),
      frame: createArrangeField("Kích thước & Xoay"),
      items: { type: "slot", label: "Các phần tử trong lưới" },
    },
    defaultProps: {
      columnsDesktop: "3",
      gap: 20,
      items: [] as unknown as Slot,
    },
    render: ({ id, columnsDesktop, gap, visualStyle, frame, layer, items: Items, puck }) => {
      const colsCls =
        columnsDesktop === "4"
          ? "sm:grid-cols-2 lg:grid-cols-4"
          : columnsDesktop === "2"
            ? "md:grid-cols-2"
            : "sm:grid-cols-2 lg:grid-cols-3";
      return (
        <section
          id={id}
          style={buildBlockRootStyle({
            visualStyle,
            frame,
            layer,
            isEditing: puck.isEditing,
          })}
          className="px-6 py-8"
        >
          <Items
            style={{ gap: `${gap ?? 20}px` }}
            className={`mx-auto grid max-w-6xl grid-cols-1 ${colsCls}`}
            minEmptyHeight={puck.isEditing ? 96 : 0}
          />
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
  freeformFrameComponent,
  groupBlockComponent,
  columnsComponent,
  gridLayoutComponent,
  heroComponent,
  featuresComponent,
  pricingComponent,
  testimonialComponent,
  buttonComponent,
  headingComponent,
  textBlockComponent,
  badgeComponent,
  imageBlockComponent,
  videoBlockComponent,
  iconBlockComponent,
  shapeBlockComponent,
  spacerComponent,
  dividerComponent,
  contactFormComponent,
  modalDialogComponent,
  tabsSectionComponent,
  accordionComponent,
] as const;

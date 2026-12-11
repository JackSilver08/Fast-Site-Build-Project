import type {
  ComponentConfig,
  Data,
  DefaultComponentProps,
} from "@puckeditor/core";
import type { z } from "zod";
import type { InteractionFlow } from "./flow-schema";
import type { ResponsiveStyle } from "./style-schema";

export type ComponentCategory =
  | "navigation"
  | "layout"
  | "sections"
  | "basic"
  | "interactive";

export type ExportKind = "static" | "client-interactive" | "backend-dependent";

export interface ThemeTokens {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  borderRadius: string;
  animationsEnabled?: boolean;
}

export const DEFAULT_THEME_TOKENS: ThemeTokens = {
  primaryColor: "#4f75ff",
  backgroundColor: "#ffffff",
  textColor: "#0f172a",
  fontFamily: "Inter, system-ui, -apple-system, sans-serif",
  borderRadius: "12px",
  animationsEnabled: false,
};

export interface FlowEditorPageOption {
  id: string;
  route: string;
  title: string;
}

export interface FlowEditorTargetOption {
  id: string;
  label: string;
  type: string;
}

export interface FlowEditorContextData {
  pages: FlowEditorPageOption[];
  targets: FlowEditorTargetOption[];
  modals: Array<{ modalId: string; title: string }>;
}

export interface CanonicalBlock {
  type: string;
  props: DefaultComponentProps & {
    id: string;
    interactions?: InteractionFlow[];
    responsiveStyle?: ResponsiveStyle;
  };
}

export type CanonicalPuckData = Data;

export interface ComponentCatalogEntry<
  TProps extends DefaultComponentProps = DefaultComponentProps,
> {
  type: string;
  label: string;
  category: ComponentCategory;
  aiDescription: string;
  exportKind: ExportKind;
  slotFields?: string[];
  allowedChildren?: string[];
  propsSchema: z.ZodType<TProps, z.ZodTypeDef, any>;
}

export interface RegistryComponentDefinition<
  TProps extends DefaultComponentProps = DefaultComponentProps,
> extends ComponentCatalogEntry<TProps> {
  puckConfig: ComponentConfig<any>;
}

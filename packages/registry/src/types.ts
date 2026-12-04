import type {
  ComponentConfig,
  Data,
  DefaultComponentProps,
} from "@puckeditor/core";
import type { z } from "zod";

export type ComponentCategory =
  | "basic"
  | "layout"
  | "navigation"
  | "sections"
  | "interactive";

export type ExportKind = "static" | "client-interactive" | "backend-dependent";

export interface ThemeTokens {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  borderRadius: string;
}

export interface ResponsiveSpacing {
  paddingY?: string;
  paddingX?: string;
  textAlign?: "left" | "center" | "right";
}

export interface ResponsiveModel {
  base: ResponsiveSpacing;
  tablet?: ResponsiveSpacing;
  mobile?: ResponsiveSpacing;
}

export interface CanonicalBlock {
  type: string;
  props: DefaultComponentProps & { id: string };
}

export type CanonicalPuckData = Data;

export interface RegistryComponentDefinition<
  TProps extends DefaultComponentProps = DefaultComponentProps,
> {
  type: string;
  label: string;
  category: ComponentCategory;
  aiDescription: string;
  exportKind: ExportKind;
  allowedChildren?: string[];
  propsSchema: z.ZodType<TProps, z.ZodTypeDef, any>;
  puckConfig: ComponentConfig<any>;
}

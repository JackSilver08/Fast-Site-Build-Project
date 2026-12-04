import type { Config } from "@puckeditor/core";
import { REGISTRY_COMPONENTS } from "./components";
import type { RegistryComponentDefinition } from "./types";

export { Render as PuckRender } from "@puckeditor/core";

const registryMap = new Map<string, RegistryComponentDefinition<any>>(
  REGISTRY_COMPONENTS.map((comp) => [comp.type, comp])
);

const componentsConfig: Config["components"] = {};
for (const comp of REGISTRY_COMPONENTS) {
  componentsConfig[comp.type] = comp.puckConfig;
}

export const puckConfig: Config = {
  root: {
    fields: {
      title: { type: "text", label: "Tiêu đề trang" },
    },
    defaultProps: {
      title: "Trang mới",
    },
  },
  categories: {
    sections: {
      title: "Prebuilt Sections",
      components: REGISTRY_COMPONENTS.filter((c) => c.category === "sections").map(
        (c) => c.type
      ),
    },
    basic: {
      title: "Basic Elements",
      components: REGISTRY_COMPONENTS.filter((c) => c.category === "basic").map(
        (c) => c.type
      ),
    },
    interactive: {
      title: "Interactive Components",
      components: REGISTRY_COMPONENTS.filter(
        (c) => c.category === "interactive"
      ).map((c) => c.type),
    },
  },
  components: componentsConfig,
};

export function getComponentDefinition(
  type: string
): RegistryComponentDefinition<any> | undefined {
  return registryMap.get(type);
}

export function getRegisteredComponentTypes(): string[] {
  return Array.from(registryMap.keys());
}

export function getRegistryCatalogSummary(): string {
  return REGISTRY_COMPONENTS.map(
    (c) => `- ${c.type} (${c.category}, export=${c.exportKind}): ${c.aiDescription}`
  ).join("\n");
}

"use client";

import type { Config } from "@puckeditor/core";
import { REGISTRY_COMPONENTS } from "./components";
import type { RegistryComponentDefinition } from "./types";

export { Render as PuckRender } from "@puckeditor/core";

const componentsConfig: Config["components"] = {};
for (const comp of REGISTRY_COMPONENTS) {
  componentsConfig[comp.type] = comp.puckConfig;
}

function byCategory(category: RegistryComponentDefinition["category"]) {
  return REGISTRY_COMPONENTS.filter((c) => c.category === category).map(
    (c) => c.type
  );
}

export const puckConfig: Config = {
  root: {
    fields: {
      title: { type: "text", label: "Tiêu đề trang (SEO)" },
    },
    defaultProps: {
      title: "Trang mới",
    },
  },
  categories: {
    navigation: {
      title: "Navigation (Header / Footer)",
      components: byCategory("navigation"),
    },
    layout: {
      title: "Layout (Slots lồng nhau)",
      components: byCategory("layout"),
    },
    sections: {
      title: "Prebuilt Sections",
      components: byCategory("sections"),
    },
    basic: {
      title: "Basic Elements",
      components: byCategory("basic"),
    },
    interactive: {
      title: "Interactive & Forms",
      components: byCategory("interactive"),
    },
  },
  components: componentsConfig,
};

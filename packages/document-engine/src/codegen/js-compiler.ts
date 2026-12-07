import type {
  ActionStep,
  CanonicalPuckData,
  InteractionFlow,
} from "@builder/registry";
import { walkDocumentBlocks } from "../tree";
import { computeRelativeHref, routeToHtmlFilePath } from "./routes";

export interface PageCodegenInput {
  route: string;
  title: string;
  isHome: boolean;
  data: CanonicalPuckData;
}

interface CompiledBinding {
  elementId: string;
  pageRoute: string;
  htmlFilePath: string;
  flows: InteractionFlow[];
}

function safeIdent(str: string): string {
  const cleaned = str.replace(/[^a-zA-Z0-9_]/g, "_");
  return /^[a-zA-Z_]/.test(cleaned) ? cleaned : `el_${cleaned}`;
}

function compileStepsToJs(
  steps: ActionStep[],
  fromHtmlPath: string,
  pageMap: Map<string, string>,
  indent = "      ",
  usedHelpers: Set<string>
): string {
  const lines: string[] = [];

  for (const step of steps) {
    switch (step.type) {
      case "reload_page": {
        if (step.params.scrollToTop !== false) {
          lines.push(
            `${indent}window.scrollTo({ top: 0, behavior: "instant" });`
          );
        }
        lines.push(`${indent}window.location.reload();`);
        break;
      }

      case "navigate": {
        if (step.params.targetType === "internal_page") {
          const route = step.params.route || "/";
          const targetHtml =
            pageMap.get(route) ?? routeToHtmlFilePath(route, route === "/");
          const relHref = computeRelativeHref(fromHtmlPath, targetHtml);
          lines.push(
            `${indent}window.location.href = ${JSON.stringify(relHref)};`
          );
        } else if (
          step.params.url &&
          /^https?:\/\//i.test(step.params.url)
        ) {
          if (step.params.newTab) {
            lines.push(
              `${indent}window.open(${JSON.stringify(
                step.params.url
              )}, "_blank", "noopener,noreferrer");`
            );
          } else {
            lines.push(
              `${indent}window.location.href = ${JSON.stringify(
                step.params.url
              )};`
            );
          }
        }
        break;
      }

      case "scroll_to": {
        const behavior = step.params.behavior ?? "smooth";
        lines.push(
          `${indent}var scrollTarget = document.getElementById(${JSON.stringify(
            step.params.targetElementId
          )});`
        );
        lines.push(
          `${indent}if (scrollTarget) { scrollTarget.scrollIntoView({ behavior: ${JSON.stringify(
            behavior
          )}, block: "start" }); }`
        );
        break;
      }

      case "toggle_element": {
        lines.push(
          `${indent}var toggleTarget = document.getElementById(${JSON.stringify(
            step.params.targetElementId
          )});`
        );
        if (step.params.mode === "hide") {
          lines.push(
            `${indent}if (toggleTarget) { toggleTarget.style.display = "none"; }`
          );
        } else if (step.params.mode === "show") {
          lines.push(
            `${indent}if (toggleTarget) { toggleTarget.style.display = ""; }`
          );
        } else {
          lines.push(
            `${indent}if (toggleTarget) { toggleTarget.style.display = toggleTarget.style.display === "none" ? "" : "none"; }`
          );
        }
        break;
      }

      case "open_modal": {
        usedHelpers.add("modal");
        lines.push(
          `${indent}__openModal(${JSON.stringify(step.params.modalId)});`
        );
        break;
      }

      case "close_modal": {
        usedHelpers.add("modal");
        lines.push(
          `${indent}__closeModal(${JSON.stringify(step.params.modalId)});`
        );
        break;
      }

      case "switch_tab": {
        lines.push(
          `${indent}var tabRoot = document.getElementById(${JSON.stringify(
            step.params.tabsElementId
          )});`
        );
        lines.push(
          `${indent}if (tabRoot) { var tabBtns = tabRoot.querySelectorAll("[data-tab-btn]"); if (tabBtns[${Number(
            step.params.tabIndex
          )}]) tabBtns[${Number(step.params.tabIndex)}].click(); }`
        );
        break;
      }

      case "show_toast": {
        usedHelpers.add("toast");
        lines.push(
          `${indent}__showToast(${JSON.stringify(
            step.params.message
          )}, ${JSON.stringify(step.params.variant ?? "info")});`
        );
        break;
      }

      case "http_request": {
        if (/^https?:\/\//i.test(step.params.url)) {
          lines.push(
            `${indent}fetch(${JSON.stringify(step.params.url)}, { method: ${JSON.stringify(
              step.params.method ?? "POST"
            )} })`
          );
          lines.push(`${indent}  .then(function (res) {`);
          lines.push(`${indent}    if (res.ok) {`);
          if (step.params.onSuccess && step.params.onSuccess.length > 0) {
            lines.push(
              compileStepsToJs(
                step.params.onSuccess,
                fromHtmlPath,
                pageMap,
                indent + "      ",
                usedHelpers
              )
            );
          }
          lines.push(`${indent}    } else {`);
          if (step.params.onError && step.params.onError.length > 0) {
            lines.push(
              compileStepsToJs(
                step.params.onError,
                fromHtmlPath,
                pageMap,
                indent + "      ",
                usedHelpers
              )
            );
          }
          lines.push(`${indent}    }`);
          lines.push(`${indent}  })`);
          lines.push(`${indent}  .catch(function () {`);
          if (step.params.onError && step.params.onError.length > 0) {
            lines.push(
              compileStepsToJs(
                step.params.onError,
                fromHtmlPath,
                pageMap,
                indent + "    ",
                usedHelpers
              )
            );
          }
          lines.push(`${indent}  });`);
        }
        break;
      }
    }
  }

  return lines.join("\n");
}

export function compileFlowsToVanillaJs(pages: PageCodegenInput[]): string {
  const pageMap = new Map<string, string>();
  for (const page of pages) {
    pageMap.set(page.route, routeToHtmlFilePath(page.route, page.isHome));
  }

  const bindings: CompiledBinding[] = [];
  let hasMobileNav = false;
  let hasTabs = false;
  let hasAccordion = false;
  let hasModals = false;
  let hasForms = false;
  const usedHelpers = new Set<string>();

  for (const page of pages) {
    const htmlFilePath = pageMap.get(page.route) ?? "index.html";
    walkDocumentBlocks(page.data, (block) => {
      const id = block.props?.id;
      if (!id) return;

      if (block.type === "HeaderNavbar") hasMobileNav = true;
      if (block.type === "TabsSection") hasTabs = true;
      if (block.type === "AccordionSection") hasAccordion = true;
      if (block.type === "ModalDialog") {
        hasModals = true;
        usedHelpers.add("modal");
      }
      if (block.type === "ContactForm") hasForms = true;

      const directFlows = block.props.interactions as
        | InteractionFlow[]
        | undefined;
      if (Array.isArray(directFlows) && directFlows.length > 0) {
        bindings.push({
          elementId: id,
          pageRoute: page.route,
          htmlFilePath,
          flows: directFlows,
        });
      }

      if (block.type === "HeroSection") {
        const ctaFlows = block.props.ctaInteractions as
          | InteractionFlow[]
          | undefined;
        if (Array.isArray(ctaFlows) && ctaFlows.length > 0) {
          bindings.push({
            elementId: `${id}-cta`,
            pageRoute: page.route,
            htmlFilePath,
            flows: ctaFlows,
          });
        }
      }
    });
  }

  const blocks: string[] = [];

  for (const binding of bindings) {
    const varName = safeIdent(`el_${binding.elementId}`);
    const flowBodyLines: string[] = [];
    for (const flow of binding.flows) {
      const domEvent =
        flow.trigger === "double_click"
          ? "dblclick"
          : flow.trigger === "mouse_enter"
            ? "mouseenter"
            : flow.trigger === "submit"
              ? "submit"
              : "click";

      const stepJs = compileStepsToJs(
        flow.steps,
        binding.htmlFilePath,
        pageMap,
        "        ",
        usedHelpers
      );

      flowBodyLines.push(
        `    ${varName}.addEventListener(${JSON.stringify(
          domEvent
        )}, function (event) {`
      );
      if (flow.preventDefault !== false) {
        flowBodyLines.push(`      event.preventDefault();`);
      }
      if (flow.condition?.kind === "current_route_equals") {
        flowBodyLines.push(
          `      if (document.body.dataset.pageRoute === ${JSON.stringify(
            flow.condition.route
          )}) {`
        );
        flowBodyLines.push(stepJs);
        flowBodyLines.push(`      }`);
      } else {
        flowBodyLines.push(stepJs);
      }
      flowBodyLines.push(`    });`);
    }

    blocks.push(
      `  // Flow binding for #${binding.elementId} (${binding.pageRoute})\n  var ${varName} = document.getElementById(${JSON.stringify(
        binding.elementId
      )});\n  if (${varName}) {\n${flowBodyLines.join("\n")}\n  }`
    );
  }

  const helpers: string[] = [];

  if (usedHelpers.has("modal") || hasModals) {
    helpers.push(`  function __openModal(modalId) {
    var modal = document.querySelector('[data-modal-id="' + modalId + '"]');
    if (modal) { modal.classList.remove("hidden"); modal.setAttribute("data-open", "true"); }
  }
  function __closeModal(modalId) {
    var modal = document.querySelector('[data-modal-id="' + modalId + '"]');
    if (modal) { modal.classList.add("hidden"); modal.removeAttribute("data-open"); }
  }
  document.querySelectorAll("[data-modal-close]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      __closeModal(btn.getAttribute("data-modal-close"));
    });
  });`);
  }

  if (usedHelpers.has("toast")) {
    helpers.push(`  function __showToast(message, variant) {
    var root = document.getElementById("aiwb-toast-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "aiwb-toast-root";
      document.body.appendChild(root);
    }
    var item = document.createElement("div");
    item.className = "aiwb-toast aiwb-toast-" + (variant || "info");
    item.textContent = message;
    root.appendChild(item);
    setTimeout(function () { item.remove(); }, 3200);
  }`);
  }

  if (hasMobileNav) {
    helpers.push(`  document.querySelectorAll("[data-mobile-menu-btn]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-mobile-menu-btn");
      var panel = document.querySelector('[data-mobile-menu-panel="' + id + '"]');
      if (panel) panel.classList.toggle("hidden");
    });
  });`);
  }

  if (hasTabs) {
    helpers.push(`  document.querySelectorAll("[data-tabs-root]").forEach(function (root) {
    var btns = root.querySelectorAll("[data-tab-btn]");
    var panels = root.querySelectorAll("[data-tab-panel]");
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-tab-btn");
        btns.forEach(function (b) {
          var active = b.getAttribute("data-tab-btn") === target;
          b.className = active
            ? "rounded-lg px-4 py-2 text-sm font-medium transition bg-[#4f75ff] text-white"
            : "rounded-lg px-4 py-2 text-sm font-medium transition bg-slate-100 text-slate-700 hover:bg-slate-200";
        });
        panels.forEach(function (p) {
          p.className = p.getAttribute("data-tab-panel") === target ? "block" : "hidden";
        });
      });
    });
  });`);
  }

  if (hasAccordion) {
    helpers.push(`  document.querySelectorAll("[data-accordion-root]").forEach(function (root) {
    root.querySelectorAll("[data-accordion-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = btn.getAttribute("data-accordion-btn");
        var panel = root.querySelector('[data-accordion-panel="' + idx + '"]');
        if (panel) panel.classList.toggle("hidden");
      });
    });
  });`);
  }

  if (hasForms) {
    helpers.push(`  document.querySelectorAll('form[data-has-endpoint="false"]').forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      alert("Form này chưa cấu hình endpoint nhận dữ liệu.");
    });
  });`);
  }

  return `// Generated by AI Website Builder - Flow & Interaction Runtime
document.addEventListener("DOMContentLoaded", function () {
${[...helpers, ...blocks].join("\n\n")}
});
`;
}

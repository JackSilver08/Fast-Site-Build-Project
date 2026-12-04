import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  PuckRender,
  puckConfig,
  type CanonicalPuckData,
} from "@builder/registry";

export interface StaticPageRenderResult {
  html: string;
  hasUnconfiguredForm: boolean;
}

export function renderStaticPageHtml(
  pageTitle: string,
  data: CanonicalPuckData
): StaticPageRenderResult {
  const markup = renderToStaticMarkup(
    React.createElement(PuckRender, {
      config: puckConfig,
      data,
    })
  );

  const hasUnconfiguredForm = markup.includes('data-has-endpoint="false"');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  ${markup}
  <script src="js/main.js"></script>
</body>
</html>`;

  return { html, hasUnconfiguredForm };
}

export function buildDefaultCssBundle(): string {
  return `/* Generated base stylesheet for static export */
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; font-family: Inter, system-ui, -apple-system, sans-serif; line-height: 1.5; color: #0f172a; background: #ffffff; }
img { max-width: 100%; height: auto; }
`;
}

export function buildDefaultJsRuntime(): string {
  return `// Lightweight client runtime for exported interactive components
document.addEventListener("DOMContentLoaded", function () {
  var forms = document.querySelectorAll('form[data-has-endpoint="false"]');
  forms.forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      alert("Form nay chua duoc cau hinh endpoint nhan du lieu.");
    });
  });
});
`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

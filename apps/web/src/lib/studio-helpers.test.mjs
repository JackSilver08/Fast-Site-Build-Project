import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./studio-helpers.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const {
  filterAndSortProjects,
  getProjectPreviewMeta,
  canLeaveEditorWithoutWarning,
  extractProjectContentPreview,
  formatProjectDate,
} = await import(`data:text/javascript,${encodeURIComponent(code)}`);

const sampleProjects = [
  { id: "p-1", name: "Beta Studio", slug: "beta-studio", status: "draft", updatedAt: "2026-01-10T10:00:00.000Z" },
  { id: "p-2", name: "Alpha Cafe", slug: "alpha-cafe", status: "draft", updatedAt: "2026-01-15T10:00:00.000Z" },
  { id: "p-3", name: "Gamma Shop", slug: "gamma-shop", status: "draft", updatedAt: "2026-01-12T10:00:00.000Z" },
];

test("filterAndSortProjects filters by name or slug and sorts accurately", () => {
  const byUpdated = filterAndSortProjects(sampleProjects, "", "updated_desc");
  assert.deepEqual(byUpdated.map((p) => p.id), ["p-2", "p-3", "p-1"]);

  const byName = filterAndSortProjects(sampleProjects, "", "name_asc");
  assert.deepEqual(byName.map((p) => p.id), ["p-2", "p-1", "p-3"]);

  const searched = filterAndSortProjects(sampleProjects, "  cafe ", "updated_desc");
  assert.deepEqual(searched.map((p) => p.id), ["p-2"]);
});

test("getProjectPreviewMeta is deterministic and distinguishes seeds and themes", () => {
  const first = getProjectPreviewMeta("p-1:Beta Studio");
  const repeat = getProjectPreviewMeta("p-1:Beta Studio");
  assert.deepEqual(first, repeat);
  assert.ok(["hero", "editorial", "grid", "minimal"].includes(first.variant));

  const sakura = getProjectPreviewMeta("p-1:Beta Studio", "sakura");
  assert.equal(sakura.variant, first.variant);
  assert.notEqual(sakura.accentFrom, first.accentFrom);
});

test("canLeaveEditorWithoutWarning blocks leave on dirty, saving, or error states", () => {
  assert.equal(canLeaveEditorWithoutWarning(false, false, "saved"), true);
  assert.equal(canLeaveEditorWithoutWarning(true, false, "unsaved"), false);
  assert.equal(canLeaveEditorWithoutWarning(false, true, "saving"), false);
  assert.equal(canLeaveEditorWithoutWarning(false, false, "error"), false);
});

test("formatProjectDate handles invalid ISO gracefully", () => {
  assert.equal(formatProjectDate("not-a-date"), "Vừa cập nhật");
  assert.ok(formatProjectDate("2026-01-15T10:30:00.000Z").length > 6);
});

test("extractProjectContentPreview reads real Puck blocks and handles blank documents", () => {
  const populated = extractProjectContentPreview({
    root: { props: { title: "Trang chủ" } },
    content: [
      {
        type: "HeroSection",
        props: {
          headline: "Studio Cà Phê",
          subheadline: "Hương vị rang mộc mỗi sáng",
          ctaText: "Xem thực đơn",
        },
      },
      { type: "FeaturesSection", props: { sectionTitle: "Đặc sản" } },
    ],
  });
  assert.equal(populated.headline, "Studio Cà Phê");
  assert.equal(populated.subheadline, "Hương vị rang mộc mỗi sáng");
  assert.equal(populated.ctaText, "Xem thực đơn");
  assert.equal(populated.sectionCount, 2);
  assert.deepEqual(populated.blockTypes, ["HeroSection", "FeaturesSection"]);

  const blank = extractProjectContentPreview({ root: { props: {} }, content: [] });
  assert.equal(blank.sectionCount, 0);
  assert.equal(blank.headline, null);
});

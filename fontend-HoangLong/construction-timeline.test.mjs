import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./construction-timeline.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { DURATION, constructionPhase, progress } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test("timeline starts empty, builds in order, and ends complete", () => {
  assert.equal(progress(0, 3, 8), 0);
  assert.equal(progress(8, 3, 8), 1);
  assert.equal(constructionPhase(0), "Khung web đang mở lên");
  assert.equal(constructionPhase(4), "Hai công nhân bước vào công trình");
  assert.equal(constructionPhase(7), "Quan sát và lên kế hoạch xây dựng");
  assert.equal(constructionPhase(12), "Dựng thang và lắp Header");
  assert.equal(constructionPhase(19), "Mang và lắp Sidebar trái");
  assert.equal(constructionPhase(26), "Cần cẩu nâng Content");
  assert.equal(constructionPhase(33), "Cần cẩu lắp Sidebar phải");
  assert.equal(constructionPhase(39), "Mang và lắp dải dưới");
  assert.equal(constructionPhase(44), "Hoàn thiện Footer");
  assert.equal(constructionPhase(48), "Công nhân rời công trình");
  assert.equal(constructionPhase(DURATION), "Công trình đã hoàn thành");
});

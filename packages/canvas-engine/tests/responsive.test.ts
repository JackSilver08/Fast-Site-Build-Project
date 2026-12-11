import assert from "node:assert/strict";
import test from "node:test";
import {
  clearResponsiveOverride,
  computeResolvedBodyLayout,
  createEmptyCanvasDocument,
  createFlowNode,
  createFreeformNode,
  mergeResponsiveOverride,
  resolveResponsiveFrame,
  resolveViewportFrame,
} from "../src/index.ts";

test("responsive frame overrides preserve the base frame", () => {
  const base = { x: 100, y: 40, width: 500, height: 240, rotation: 0, zIndex: 1 };
  const overrides = mergeResponsiveOverride(undefined, "mobile", { x: 16, width: 320, height: 180 });
  assert.deepEqual(resolveResponsiveFrame(base, "desktop", overrides), base);
  assert.deepEqual(resolveResponsiveFrame(base, "mobile", overrides), { ...base, x: 16, width: 320, height: 180 });
  assert.equal(clearResponsiveOverride(overrides, "mobile"), undefined);
});

test("resolveViewportFrame auto-scales tablet/mobile frames and applies explicit overrides", () => {
  const base = { x: 720, y: 200, width: 360, height: 180, rotation: 0, zIndex: 2 };
  const autoTablet = resolveViewportFrame(base, "tablet", undefined, { baseWidth: 1440 });
  assert.equal(autoTablet.x, 384);
  assert.equal(autoTablet.width, 192);
  assert.equal(autoTablet.height, 96);

  const overriddenMobile = resolveViewportFrame(
    base,
    "mobile",
    { mobile: { x: 20, width: 350 } },
    { baseWidth: 1440, minTop: 80 },
  );
  assert.equal(overriddenMobile.x, 20);
  assert.equal(overriddenMobile.width, 350);
  assert.ok(overriddenMobile.y >= 80);
});

test("computeResolvedBodyLayout keeps mobile elements below Header and Footer after content", () => {
  const document = createEmptyCanvasDocument({ id: "responsive-page", width: 1440, height: 900 });
  const header = createFlowNode({ id: "header", type: "HeaderNavbar" });
  const image = createFreeformNode({
    id: "hero-img",
    type: "ImageBlock",
    frame: { x: 120, y: 120, width: 400, height: 260, rotation: 0, zIndex: 1 },
  });
  const text = createFreeformNode({
    id: "hero-text",
    type: "Heading",
    frame: { x: 120, y: 420, width: 460, height: 80, rotation: 0, zIndex: 2 },
    responsive: { mobile: { y: 10 } },
  });
  const footer = createFlowNode({ id: "footer", type: "Footer" });
  document.rootIds.push(header.id, image.id, text.id, footer.id);
  document.nodes[header.id] = header;
  document.nodes[image.id] = image;
  document.nodes[text.id] = text;
  document.nodes[footer.id] = footer;

  const mobile = computeResolvedBodyLayout({
    document,
    breakpoint: "mobile",
    headerHeight: 64,
    footerHeight: 120,
  });

  assert.equal(mobile.viewportWidth, 390);
  assert.equal(mobile.bodyMinTop, 76);
  assert.ok(mobile.frames["hero-img"]!.y >= 76, "auto-scaled mobile image must stay below Header");
  assert.ok(mobile.frames["hero-text"]!.y >= 76, "manual mobile override cannot overlap Header");
  assert.equal(mobile.configuredBodyHeight, 716);
  assert.ok(mobile.bodyHeight >= mobile.maxFreeformBottom, "Body height must cover lowest content before Footer");
});

test("responsive page height overrides are used only by their breakpoint", () => {
  const document = createEmptyCanvasDocument({ id: "responsive-height", width: 1440, height: 900 });
  document.page.responsiveHeights = { mobile: 600 };
  const mobile = computeResolvedBodyLayout({ document, breakpoint: "mobile", headerHeight: 64, footerHeight: 120 });
  const tablet = computeResolvedBodyLayout({ document, breakpoint: "tablet", headerHeight: 64, footerHeight: 120 });
  assert.equal(mobile.configuredBodyHeight, 416);
  assert.equal(tablet.configuredBodyHeight, 716);
});

test("mobile keeps unconfigured content freeform instead of auto-stacking it", () => {
  const document = createEmptyCanvasDocument({ id: "mobile-stack", width: 1440, height: 900 });
  const image = createFreeformNode({
    id: "image",
    type: "ImageBlock",
    frame: { x: 120, y: 100, width: 420, height: 280, rotation: 0, zIndex: 1 },
  });
  const heading = createFreeformNode({
    id: "heading",
    type: "Heading",
    frame: { x: 820, y: 100, width: 420, height: 80, rotation: 0, zIndex: 2 },
  });
  const paragraph = createFreeformNode({
    id: "paragraph",
    type: "TextBlock",
    frame: { x: 820, y: 180, width: 420, height: 180, rotation: 0, zIndex: 3 },
  });
  document.rootIds.push(image.id, heading.id, paragraph.id);
  document.nodes[image.id] = image;
  document.nodes[heading.id] = heading;
  document.nodes[paragraph.id] = paragraph;

  const mobile = computeResolvedBodyLayout({ document, breakpoint: "mobile" });
  const imageFrame = mobile.frames[image.id]!;
  const headingFrame = mobile.frames[heading.id]!;
  const paragraphFrame = mobile.frames[paragraph.id]!;

  assert.equal(imageFrame.x, 33);
  assert.equal(imageFrame.width, 114);
  assert.equal(headingFrame.x, 222);
  assert.equal(headingFrame.y, 27);
  assert.equal(paragraphFrame.y, 49);
  assert.equal(paragraphFrame.width, 114);
});

test("mobile keeps decorative shapes and content at their scaled positions", () => {
  const document = createEmptyCanvasDocument({ id: "mobile-decoration", width: 1440, height: 900 });
  const decoration = createFreeformNode({
    id: "shadow",
    type: "ShapeBlock",
    frame: { x: 128, y: 108, width: 420, height: 280, rotation: 0, zIndex: 0 },
  });
  const image = createFreeformNode({
    id: "image",
    type: "ImageBlock",
    frame: { x: 120, y: 100, width: 420, height: 280, rotation: 0, zIndex: 1 },
  });
  const heading = createFreeformNode({
    id: "heading",
    type: "Heading",
    frame: { x: 820, y: 100, width: 420, height: 80, rotation: 0, zIndex: 2 },
  });
  document.rootIds.push(decoration.id, image.id, heading.id);
  document.nodes[decoration.id] = decoration;
  document.nodes[image.id] = image;
  document.nodes[heading.id] = heading;

  const mobile = computeResolvedBodyLayout({ document, breakpoint: "mobile" });
  const decorationFrame = mobile.frames[decoration.id]!;
  const imageFrame = mobile.frames[image.id]!;
  const headingFrame = mobile.frames[heading.id]!;

  assert.equal(decorationFrame.x, 35);
  assert.equal(decorationFrame.y, 29);
  assert.equal(imageFrame.x, 33);
  assert.equal(imageFrame.y, 27);
  assert.equal(headingFrame.x, 222);
  assert.equal(headingFrame.y, 27);
});

test("auto-responsive tablet layout moves overlapping content below the previous element", () => {
  const document = createEmptyCanvasDocument({ id: "tablet-flow", width: 1440, height: 900 });
  const heading = createFreeformNode({
    id: "heading",
    type: "Heading",
    frame: { x: 120, y: 100, width: 500, height: 80, rotation: 0, zIndex: 1 },
  });
  const paragraph = createFreeformNode({
    id: "paragraph",
    type: "TextBlock",
    frame: { x: 120, y: 120, width: 500, height: 180, rotation: 0, zIndex: 2 },
  });
  document.rootIds.push(heading.id, paragraph.id);
  document.nodes[heading.id] = heading;
  document.nodes[paragraph.id] = paragraph;

  const tablet = computeResolvedBodyLayout({ document, breakpoint: "tablet" });
  const headingFrame = tablet.frames[heading.id]!;
  const paragraphFrame = tablet.frames[paragraph.id]!;

  assert.ok(paragraphFrame.y >= headingFrame.y + headingFrame.height + 24);
});

import assert from "node:assert/strict";
import test from "node:test";
import { legacyPageToCanvasDocument } from "./studio-document-adapter.ts";

test("converts legacy Puck sections, header and footer to canonical Flow nodes", () => {
  const document = legacyPageToCanvasDocument({
    content: [
      { type: "HeaderNavbar", props: { id: "header", brandText: "Brand", navItems: [{ type: "NavLink", props: { id: "link", label: "Home" } }] } },
      { type: "HeroSection", props: { id: "hero", headline: "Welcome", extraActions: [{ type: "Button", props: { id: "cta", label: "Start" } }] } },
      { type: "Footer", props: { id: "footer", brandName: "Brand", links: [] } },
    ],
  }, { id: "page-1", title: "Home" });

  assert.deepEqual(document.rootIds, ["header", "hero", "footer"]);
  assert.equal(document.nodes.header?.layout.mode, "flow");
  assert.equal(document.nodes.hero?.layout.mode, "flow");
  assert.equal(document.nodes.footer?.layout.mode, "flow");
  assert.deepEqual(document.nodes.header?.childIds, ["link"]);
  assert.equal(document.nodes.link?.parentId, "header");
  assert.equal(document.nodes.link?.slotName, "navItems");
});

test("restores persisted page height when reopening a page", () => {
  const document = legacyPageToCanvasDocument({
    content: [],
    page: { height: 1380 },
  }, { id: "page-height", height: 900 });

  assert.equal(document.page.height, 1380);
});

test("keeps the frame container in Flow and puts only framed descendants in Freeform", () => {
  const document = legacyPageToCanvasDocument({
    content: [{
      type: "FreeformFrame",
      props: {
        id: "frame",
        title: "Hero decorations",
        items: [{
          type: "ShapeBlock",
          props: {
            id: "shape",
            shapeType: "circle",
            label: "Orb",
            frame: { x: 40, y: 50, w: 120, h: 120, rotate: 15, zIndex: 3 },
          },
        }],
      },
    }],
  }, { id: "page-2" });

  assert.equal(document.nodes.frame?.layout.mode, "flow");
  assert.equal(document.nodes.shape?.layout.mode, "freeform");
  assert.equal(document.nodes.shape?.slotName, "items");
  assert.deepEqual(document.nodes.shape?.props, {
    id: "shape",
    shapeType: "circle",
    label: "Orb",
    frame: { x: 40, y: 50, w: 120, h: 120, rotate: 15, zIndex: 3 },
  });
  if (document.nodes.shape?.layout.mode === "freeform") {
    assert.deepEqual(document.nodes.shape.layout.frame, {
      x: 40, y: 50, width: 120, height: 120, rotation: 15, zIndex: 3,
    });
  }
});

test("assigns deterministic collision-free IDs for legacy nodes without IDs", () => {
  const input = { content: [{ type: "Heading", props: { text: "A" } }, { type: "Heading", props: { text: "B" } }] };
  const first = legacyPageToCanvasDocument(input, { id: "stable" });
  const second = legacyPageToCanvasDocument(input, { id: "stable" });
  assert.deepEqual(first.rootIds, second.rootIds);
  assert.equal(new Set(first.rootIds).size, 2);
});

test("does not turn every child of a regular section into Freeform", () => {
  const document = legacyPageToCanvasDocument({
    content: [{
      type: "HeroSection",
      props: {
        id: "hero",
        headline: "Welcome",
        extraActions: [{ type: "Button", props: { id: "cta", label: "Start" } }],
      },
    }],
  }, { id: "hero-page" });

  assert.equal(document.nodes.hero?.layout.mode, "flow");
  assert.equal(document.nodes.cta?.layout.mode, "flow");
  assert.equal(document.nodes.cta?.parentId, "hero");
  assert.equal(document.nodes.cta?.slotName, "extraActions");
});

test("restores responsive breakpoint overrides when reopening a page", () => {
  const document = legacyPageToCanvasDocument({
    content: [{
      type: "ShapeBlock",
      props: {
        id: "card-1",
        frame: { x: 100, y: 140, w: 320, h: 180, rotate: 0, zIndex: 2 },
        responsiveFrame: {
          tablet: { x: 40, y: 120, width: 240, height: 140 },
          mobile: { x: 16, y: 96, width: 358, height: 120 },
        },
      },
    }],
    page: { width: 1440, height: 1140 },
  }, { id: "resp-reload" });

  assert.equal(document.page.height, 1140);
  assert.deepEqual(document.nodes["card-1"]?.responsive?.tablet, { x: 40, y: 120, width: 240, height: 140 });
  assert.deepEqual(document.nodes["card-1"]?.responsive?.mobile, { x: 16, y: 96, width: 358, height: 120 });
});

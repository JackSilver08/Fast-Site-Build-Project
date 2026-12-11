import assert from "node:assert/strict";
import test from "node:test";
import { canvasDocumentToLegacyPuck, legacyPuckToCanvasDocument } from "../src/index.ts";

test("legacy Puck data migrates into a valid flow/freeform document tree", () => {
  const document = legacyPuckToCanvasDocument({
    content: [{
      type: "FreeformFrame",
      props: {
        id: "canvas",
        items: [{ type: "ShapeBlock", props: { id: "shape", frame: { x: 20, y: 30, w: 100, h: 80 } } }],
      },
    }],
  }, { id: "page" });
  assert.deepEqual(document.rootIds, ["canvas"]);
  assert.deepEqual(document.nodes.canvas?.childIds, ["shape"]);
  assert.equal(document.nodes.shape?.layout.mode, "freeform");
  assert.equal(document.nodes.shape?.parentId, "canvas");
  const roundTrip = canvasDocumentToLegacyPuck(document);
  assert.equal(roundTrip.content?.[0]?.type, "FreeformFrame");
  assert.equal(roundTrip.content?.[0]?.props?.items?.[0]?.type, "ShapeBlock");
  assert.deepEqual(roundTrip.content?.[0]?.props?.items?.[0]?.props?.frame, {
    x: 20,
    y: 30,
    w: 100,
    h: 80,
    rotate: 0,
    zIndex: 0,
  });
});

test("round-trips persisted page height and background metadata", () => {
  const document = legacyPuckToCanvasDocument({
    content: [],
    page: { height: 1440, background: "#f4f7fb" },
  }, { id: "page" });

  assert.equal(document.page.height, 1440);
  assert.equal(document.page.background, "#f4f7fb");

  const roundTrip = canvasDocumentToLegacyPuck(document);
  assert.deepEqual(roundTrip.page, {
    width: 1440,
    height: 1440,
    background: "#f4f7fb",
  });

  const restored = legacyPuckToCanvasDocument(roundTrip, { id: "page" });
  assert.equal(restored.page.height, 1440);
  assert.equal(restored.page.background, "#f4f7fb");
});

test("round-trips responsive page heights for tablet and mobile", () => {
  const original = legacyPuckToCanvasDocument({
    content: [],
    page: {
      width: 1440,
      height: 2800,
      responsiveHeights: { tablet: 1800, mobile: 1200 },
    },
  }, { id: "responsive-page-height" });

  assert.deepEqual(original.page.responsiveHeights, { tablet: 1800, mobile: 1200 });

  const restored = legacyPuckToCanvasDocument(canvasDocumentToLegacyPuck(original), {
    id: "responsive-page-height",
  });
  assert.deepEqual(restored.page.responsiveHeights, { tablet: 1800, mobile: 1200 });
});

test("normalizes legacy social footer URLs stored as link labels", () => {
  const document = legacyPuckToCanvasDocument({
    content: [{
      type: "Footer",
      props: {
        id: "footer",
        links: [{
          type: "NavLink",
          props: {
            id: "facebook-link",
            label: "https://www.facebook.com/example/",
            href: "#",
          },
        }],
      },
    }],
  }, { id: "social-footer" });

  assert.equal(document.nodes["facebook-link"]?.props.href, "https://www.facebook.com/example/");
});

test("preserves an uploaded ImageBlock as a freeform node with editable corners", () => {
  const document = legacyPuckToCanvasDocument({
    content: [{
      type: "ImageBlock",
      props: {
        id: "uploaded-image",
        src: "/api/v1/assets/image-1",
        alt: "Uploaded image",
        frame: { x: 120, y: 80, w: 320, h: 220, rotate: 0 },
      },
    }],
  }, { id: "image-page" });

  assert.equal(document.nodes["uploaded-image"]?.layout.mode, "freeform");
  const legacy = canvasDocumentToLegacyPuck(document);
  assert.equal(legacy.content?.[0]?.type, "ImageBlock");
  assert.equal(legacy.content?.[0]?.props?.src, "/api/v1/assets/image-1");
  assert.deepEqual(legacy.content?.[0]?.props?.frame, {
    x: 120,
    y: 80,
    w: 320,
    h: 220,
    rotate: 0,
    zIndex: 0,
  });
});

test("round-trips responsive breakpoint overrides and layer metadata", () => {
  const original = legacyPuckToCanvasDocument({
    content: [{
      type: "ShapeBlock",
      props: {
        id: "hero-shape",
        frame: { x: 120, y: 140, w: 300, h: 160, rotate: 0, zIndex: 2 },
        responsiveFrame: {
          tablet: { x: 40, y: 120, width: 260, height: 140 },
          mobile: { x: 16, y: 96, width: 358, height: 120 },
        },
        layer: { name: "Banner card", hidden: false, locked: true },
      },
    }],
    page: { width: 1440, height: 1140, background: "#ffffff" },
  }, { id: "resp-page" });

  assert.deepEqual(original.nodes["hero-shape"]?.responsive?.mobile, { x: 16, y: 96, width: 358, height: 120 });
  assert.equal(original.nodes["hero-shape"]?.name, "Banner card");
  assert.equal(original.nodes["hero-shape"]?.locked, true);

  const legacy = canvasDocumentToLegacyPuck(original);
  const restored = legacyPuckToCanvasDocument(legacy, { id: "resp-page" });
  assert.deepEqual(restored.nodes["hero-shape"]?.responsive, original.nodes["hero-shape"]?.responsive);
  assert.equal(restored.nodes["hero-shape"]?.name, "Banner card");
  assert.equal(restored.nodes["hero-shape"]?.locked, true);
  assert.equal(restored.page.height, 1140);
});

import { expect, test, type Page } from "@playwright/test";

// Minimal valid 1x1 PNG for testing uploaded ImageBlock rendering on Mobile/Preview.
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

async function createAuthenticatedProject(page: Page, suffix: string) {
  const unique = `${Date.now()}_${suffix}_${Math.random().toString(36).slice(2, 6)}`;
  const username = `e2e_${unique}`.slice(0, 30);

  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      username,
      name: "E2E Tester",
      password: "e2e-password-123",
    },
  });
  expect(registerRes.ok(), `Register failed: ${await registerRes.text()}`).toBeTruthy();

  const projectRes = await page.request.post("/api/v1/projects", {
    data: {
      name: `P0 E2E ${suffix}`,
      template: "blank",
    },
  });
  expect(projectRes.ok(), `Create project failed: ${await projectRes.text()}`).toBeTruthy();
  const projectJson = (await projectRes.json()) as { project: { id: string } };
  return projectJson.project.id;
}

async function waitForAutosave(page: Page) {
  await page.waitForResponse(
    (res) => res.url().includes("/api/v1/documents/") && res.request().method() === "PUT" && res.ok(),
    { timeout: 10_000 },
  );
}

test.describe("P0 Studio Canvas & Preview stability", () => {
  test("drag, resize, Body + expansion, Preview sync, and reload persistence", async ({ page }) => {
    const projectId = await createAuthenticatedProject(page, "drag");
    await page.goto(`/editor/${projectId}`, { waitUntil: "networkidle" });

    const surface = page.locator("[data-studio-page-surface]");
    const headerRegion = surface.locator('[data-studio-region="header"]');
    const bodyRegion = surface.locator('[data-studio-region="body"]');
    const footerRegion = surface.locator('[data-studio-region="footer"]');
    await expect(surface).toBeVisible();

    // Add Header & Footer so we verify full Header -> Body -> Footer layout invariants
    await page.getByRole("button", { name: /Header/i }).click();
    await page.getByRole("button", { name: /Footer/i }).click();
    await expect(headerRegion).toBeVisible();
    await expect(bodyRegion).toBeVisible();
    await expect(footerRegion).toBeVisible();

    const initialBodyBox = await bodyRegion.boundingBox();
    const initialFooterBox = await footerRegion.boundingBox();
    expect(initialBodyBox).not.toBeNull();
    expect(initialFooterBox).not.toBeNull();

    // Insert an H1 Heading first, then a Shape on top so Shape is directly clickable/draggable
    await page.getByRole("button", { name: "Thêm tiêu đề H1" }).click();
    const heading = surface.locator('[data-canvas-type="Heading"]').first();
    await expect(heading).toBeVisible();

    await page.getByRole("button", { name: "Thêm Chữ nhật" }).click();
    const shape = surface.locator('[data-canvas-type="ShapeBlock"]').first();
    await expect(shape).toBeVisible();
    const shapeId = await shape.getAttribute("data-canvas-id");
    expect(shapeId).toBeTruthy();

    // Inserting elements must NOT increase Body height
    const bodyAfterInsert = await bodyRegion.boundingBox();
    expect(Math.abs(bodyAfterInsert!.height - initialBodyBox!.height)).toBeLessThanOrEqual(2);

    // Drag the Shape (+120, +70)
    await shape.click();
    const shapeBeforeDrag = await shape.boundingBox();
    expect(shapeBeforeDrag).not.toBeNull();
    const startX = shapeBeforeDrag!.x + shapeBeforeDrag!.width / 2;
    const startY = shapeBeforeDrag!.y + shapeBeforeDrag!.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 120, startY + 70, { steps: 6 });
    await page.mouse.up();

    const shapeAfterDrag = await shape.boundingBox();
    expect(Math.abs(shapeAfterDrag!.x - (shapeBeforeDrag!.x + 120))).toBeLessThanOrEqual(6);
    expect(Math.abs(shapeAfterDrag!.y - (shapeBeforeDrag!.y + 70))).toBeLessThanOrEqual(6);

    // Try dragging far below Body bottom — must clamp inside Body and NOT grow Body height
    const clampStartX = shapeAfterDrag!.x + shapeAfterDrag!.width / 2;
    const clampStartY = shapeAfterDrag!.y + shapeAfterDrag!.height / 2;
    await page.mouse.move(clampStartX, clampStartY);
    await page.mouse.down();
    await page.mouse.move(clampStartX, clampStartY + 1200, { steps: 6 });
    await page.mouse.up();

    const bodyAfterClampDrag = await bodyRegion.boundingBox();
    const footerAfterClampDrag = await footerRegion.boundingBox();
    const shapeAfterClampDrag = await shape.boundingBox();
    expect(Math.abs(bodyAfterClampDrag!.height - initialBodyBox!.height)).toBeLessThanOrEqual(2);
    expect(shapeAfterClampDrag!.y + shapeAfterClampDrag!.height).toBeLessThanOrEqual(footerAfterClampDrag!.y + 2);

    // Drag back up slightly so resize handle is comfortably inside viewport
    const midX = shapeAfterClampDrag!.x + shapeAfterClampDrag!.width / 2;
    const midY = shapeAfterClampDrag!.y + shapeAfterClampDrag!.height / 2;
    await page.mouse.move(midX, midY);
    await page.mouse.down();
    await page.mouse.move(midX, midY - 140, { steps: 5 });
    await page.mouse.up();

    // Resize Shape via bottom-right (se) handle by (+60, +45)
    const shapeBeforeResize = await shape.boundingBox();
    const seHandle = surface.locator('[data-resize-handle="se"]');
    await expect(seHandle).toBeVisible();
    const handleBox = await seHandle.boundingBox();
    expect(handleBox).not.toBeNull();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2 + 60, handleBox!.y + handleBox!.height / 2 + 45, { steps: 6 });
    await page.mouse.up();

    const shapeAfterResize = await shape.boundingBox();
    expect(Math.abs(shapeAfterResize!.width - (shapeBeforeResize!.width + 60))).toBeLessThanOrEqual(8);
    expect(Math.abs(shapeAfterResize!.height - (shapeBeforeResize!.height + 45))).toBeLessThanOrEqual(8);

    // Body height still unchanged before clicking '+'
    const bodyBeforeExtend = await bodyRegion.boundingBox();
    expect(Math.abs(bodyBeforeExtend!.height - initialBodyBox!.height)).toBeLessThanOrEqual(2);

    // Click '+' button in Canvas -> Body height increases by 240px and Footer moves down
    const savePromise = waitForAutosave(page);
    await surface.locator('[data-extend-body-btn="true"]').click();
    await savePromise;

    const bodyAfterExtend = await bodyRegion.boundingBox();
    const footerAfterExtend = await footerRegion.boundingBox();
    expect(Math.round(bodyAfterExtend!.height - bodyBeforeExtend!.height)).toBe(240);
    expect(Math.round(footerAfterExtend!.y - footerAfterClampDrag!.y)).toBe(240);

    // Measure Canvas relative coordinates of Shape before switching to Preview
    const canvasSurfaceBox = await surface.boundingBox();
    const canvasShapeBox = await shape.boundingBox();
    const expectedRelX = canvasShapeBox!.x - canvasSurfaceBox!.x;
    const expectedRelY = canvasShapeBox!.y - canvasSurfaceBox!.y;
    const expectedWidth = canvasShapeBox!.width;
    const expectedHeight = canvasShapeBox!.height;

    // Switch to Preview and verify identical geometry, Footer placement, and scroll stability
    await page.getByRole("button", { name: "Xem trước" }).click();
    const previewSurface = page.locator('[data-studio-page-surface][data-render-mode="preview"]');
    const previewBody = previewSurface.locator('[data-studio-region="body"]');
    const previewFooter = previewSurface.locator('[data-studio-region="footer"]');
    const previewShape = previewSurface.locator(`#${shapeId!}`);
    await expect(previewShape).toBeVisible();

    const previewSurfaceBox = await previewSurface.boundingBox();
    const previewShapeBox = await previewShape.boundingBox();
    const previewBodyBox = await previewBody.boundingBox();
    const previewFooterBox = await previewFooter.boundingBox();

    expect(Math.abs((previewShapeBox!.x - previewSurfaceBox!.x) - expectedRelX)).toBeLessThanOrEqual(3);
    expect(Math.abs((previewShapeBox!.y - previewSurfaceBox!.y) - expectedRelY)).toBeLessThanOrEqual(3);
    expect(Math.abs(previewShapeBox!.width - expectedWidth)).toBeLessThanOrEqual(3);
    expect(Math.abs(previewShapeBox!.height - expectedHeight)).toBeLessThanOrEqual(3);
    expect(Math.abs(previewBodyBox!.height - bodyAfterExtend!.height)).toBeLessThanOrEqual(3);
    expect(previewFooterBox!.y).toBeGreaterThanOrEqual(previewShapeBox!.y + previewShapeBox!.height - 1);

    // Scroll Preview and confirm Body height does NOT grow
    await previewSurface.evaluate((el) => {
      const scroller = el.parentElement;
      if (scroller) scroller.scrollTop = 300;
    });
    await page.waitForTimeout(350);
    const previewBodyAfterScroll = await previewBody.boundingBox();
    expect(Math.abs(previewBodyAfterScroll!.height - previewBodyBox!.height)).toBeLessThanOrEqual(1);

    // Reload browser page and verify persisted layout + extended Body height
    await page.reload({ waitUntil: "networkidle" });
    const reloadedSurface = page.locator("[data-studio-page-surface]");
    const reloadedBody = reloadedSurface.locator('[data-studio-region="body"]');
    const reloadedShape = reloadedSurface.locator(`[data-canvas-id="${shapeId!}"]`);
    await expect(reloadedShape).toBeVisible();

    const reloadedSurfaceBox = await reloadedSurface.boundingBox();
    const reloadedShapeBox = await reloadedShape.boundingBox();
    const reloadedBodyBox = await reloadedBody.boundingBox();
    expect(Math.abs((reloadedShapeBox!.x - reloadedSurfaceBox!.x) - expectedRelX)).toBeLessThanOrEqual(3);
    expect(Math.abs((reloadedShapeBox!.y - reloadedSurfaceBox!.y) - expectedRelY)).toBeLessThanOrEqual(3);
    expect(Math.abs(reloadedShapeBox!.width - expectedWidth)).toBeLessThanOrEqual(3);
    expect(Math.abs(reloadedShapeBox!.height - expectedHeight)).toBeLessThanOrEqual(3);
    expect(Math.abs(reloadedBodyBox!.height - bodyAfterExtend!.height)).toBeLessThanOrEqual(3);
  });

  test("responsive Desktop/Tablet/Mobile overrides, Mobile Header protection, and Footer order", async ({ page }) => {
    const projectId = await createAuthenticatedProject(page, "responsive");
    await page.goto(`/editor/${projectId}`, { waitUntil: "networkidle" });

    const surface = page.locator("[data-studio-page-surface]");
    await expect(surface).toBeVisible();

    // Add Header & Footer
    await page.getByRole("button", { name: /Header/i }).click();
    await page.getByRole("button", { name: /Footer/i }).click();
    await expect(surface.locator('[data-studio-region="header"]')).toBeVisible();
    await expect(surface.locator('[data-studio-region="footer"]')).toBeVisible();

    // Insert Text, Image, then Shape last so Shape has highest zIndex and is directly draggable
    await page.getByRole("button", { name: "Thêm tiêu đề H1" }).click();
    const heading = surface.locator('[data-canvas-type="Heading"]').first();
    await expect(heading).toBeVisible();
    const headingId = (await heading.getAttribute("data-canvas-id"))!;

    const imageInput = page.locator('.studio-v2-image-action input[type="file"]');
    await imageInput.setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: Buffer.from(TINY_PNG_BASE64, "base64"),
    });
    const image = surface.locator('[data-canvas-type="ImageBlock"]').first();
    await expect(image).toBeVisible();
    const imageId = (await image.getAttribute("data-canvas-id"))!;

    await page.getByRole("button", { name: "Thêm Chữ nhật" }).click();
    const shape = surface.locator('[data-canvas-type="ShapeBlock"]').first();
    await expect(shape).toBeVisible();
    const shapeId = (await shape.getAttribute("data-canvas-id"))!;

    // Record Desktop Shape position
    const desktopSurfaceBox = (await surface.boundingBox())!;
    const desktopShapeBox = (await shape.boundingBox())!;
    const desktopRelX = desktopShapeBox.x - desktopSurfaceBox.x;

    // Switch Canvas to Mobile (390px)
    await page.locator('[data-canvas-viewport-btn="mobile"]').click();
    await expect(surface).toHaveAttribute("data-breakpoint", "mobile");
    const mobileSurfaceBox = (await surface.boundingBox())!;
    expect(Math.round(mobileSurfaceBox.width)).toBe(390);

    // Verify NO image, text, or shape overlaps Header on Mobile Canvas
    const mobileHeaderBox = (await surface.locator('[data-studio-region="header"]').boundingBox())!;
    for (const id of [shapeId, headingId, imageId]) {
      const elBox = (await surface.locator(`[data-canvas-id="${id}"]`).boundingBox())!;
      expect(elBox.y, `Element ${id} overlapped Mobile Header in Canvas`).toBeGreaterThanOrEqual(
        mobileHeaderBox.y + mobileHeaderBox.height - 1,
      );
    }

    // Try dragging Shape upward onto Mobile Header and right by +35px -> Y must stay below Header, X moves
    const shapeMobileBefore = (await shape.boundingBox())!;
    const savePromise = waitForAutosave(page);
    await page.mouse.move(shapeMobileBefore.x + shapeMobileBefore.width / 2, shapeMobileBefore.y + shapeMobileBefore.height / 2);
    await page.mouse.down();
    await page.mouse.move(shapeMobileBefore.x + shapeMobileBefore.width / 2 + 35, mobileHeaderBox.y + 5, { steps: 6 });
    await page.mouse.up();
    await savePromise;

    const shapeMobileAfter = (await shape.boundingBox())!;
    const mobileRelXAfter = shapeMobileAfter.x - mobileSurfaceBox.x;
    const mobileRelYAfter = shapeMobileAfter.y - mobileSurfaceBox.y;
    expect(shapeMobileAfter.y).toBeGreaterThanOrEqual(mobileHeaderBox.y + mobileHeaderBox.height - 1);
    expect(Math.abs(shapeMobileAfter.x - (shapeMobileBefore.x + 35))).toBeLessThanOrEqual(8);

    // Switch to Tablet (768px) and Desktop (1440px) — Desktop must remain untouched by Mobile edit
    await page.locator('[data-canvas-viewport-btn="tablet"]').click();
    expect(Math.round((await surface.boundingBox())!.width)).toBe(768);

    await page.locator('[data-canvas-viewport-btn="desktop"]').click();
    const desktopAfterCheck = (await shape.boundingBox())!;
    const desktopSurfaceAfterCheck = (await surface.boundingBox())!;
    expect(Math.abs((desktopAfterCheck.x - desktopSurfaceAfterCheck.x) - desktopRelX)).toBeLessThanOrEqual(3);

    // Switch to Preview -> Mobile -> verify synced position, zero Header overlap, Footer after last element
    await page.getByRole("button", { name: "Xem trước" }).click();
    await page.locator('[data-viewport-btn="mobile"]').click();

    const previewSurface = page.locator('[data-studio-page-surface][data-render-mode="preview"]');
    await expect(previewSurface).toHaveAttribute("data-breakpoint", "mobile");
    const previewMobileSurfaceBox = (await previewSurface.boundingBox())!;
    const previewHeaderBox = (await previewSurface.locator('[data-studio-region="header"]').boundingBox())!;
    const previewFooterBox = (await previewSurface.locator('[data-studio-region="footer"]').boundingBox())!;
    expect(Math.round(previewMobileSurfaceBox.width)).toBe(390);

    let maxBottom = 0;
    for (const id of [shapeId, headingId, imageId]) {
      const box = (await previewSurface.locator(`#${id}`).boundingBox())!;
      expect(box.y, `Element ${id} overlapped Mobile Header in Preview`).toBeGreaterThanOrEqual(
        previewHeaderBox.y + previewHeaderBox.height - 1,
      );
      maxBottom = Math.max(maxBottom, box.y + box.height);
    }
    expect(previewFooterBox.y).toBeGreaterThanOrEqual(maxBottom - 1);

    const previewMobileShapeBox = (await previewSurface.locator(`#${shapeId}`).boundingBox())!;
    expect(Math.abs((previewMobileShapeBox.x - previewMobileSurfaceBox.x) - mobileRelXAfter)).toBeLessThanOrEqual(3);
    expect(Math.abs((previewMobileShapeBox.y - previewMobileSurfaceBox.y) - mobileRelYAfter)).toBeLessThanOrEqual(3);

    // Reload and verify Mobile responsive override persisted
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-canvas-viewport-btn="mobile"]').click();
    const reloadedSurface = page.locator("[data-studio-page-surface]");
    const reloadedSurfaceBox = (await reloadedSurface.boundingBox())!;
    const reloadedHeaderBox = (await reloadedSurface.locator('[data-studio-region="header"]').boundingBox())!;
    const reloadedShapeBox = (await reloadedSurface.locator(`[data-canvas-id="${shapeId}"]`).boundingBox())!;

    expect(Math.abs((reloadedShapeBox.x - reloadedSurfaceBox.x) - mobileRelXAfter)).toBeLessThanOrEqual(3);
    expect(Math.abs((reloadedShapeBox.y - reloadedSurfaceBox.y) - mobileRelYAfter)).toBeLessThanOrEqual(3);
    expect(reloadedShapeBox.y).toBeGreaterThanOrEqual(reloadedHeaderBox.y + reloadedHeaderBox.height - 1);
  });
});

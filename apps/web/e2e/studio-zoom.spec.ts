import { expect, test } from "@playwright/test";
import { db, eq, users } from "@builder/db";

test("zoom preserves selection and drag coordinates, fit and panel controls", async ({ page }) => {
  const username = `zoom_test_${Date.now()}`;
  try {
    const registration = await page.request.post("/api/auth/register", { data: { username, password: "test-password-only" } });
    expect(registration.status()).toBe(201);
    const created = await page.request.post("/api/v1/projects", { data: { name: "Zoom test", template: "blank" } });
    expect(created.ok()).toBeTruthy();
    const { project } = await created.json();
    await page.goto(`/editor/${project.id}`);
    await page.getByRole("button", { name: /Header/ }).click();
    await page.getByRole("button", { name: "Thêm Chữ nhật" }).click();
    const surface = page.locator("[data-studio-page-surface]");
    const shape = surface.locator('[data-canvas-type="ShapeBlock"]').first();
    const select = page.getByLabel("Tỷ lệ thu phóng");
    await expect(shape).toBeVisible();
    const header = surface.locator('[data-studio-region="header"]');
    const headerHeight = (await header.boundingBox())!.height;
    for (const percent of [50, 150, 100]) {
      await select.selectOption(String(percent));
      await expect(select).toHaveValue(String(percent));
      await shape.scrollIntoViewIfNeeded();
      if (percent === 150) await page.locator(".studio-v2-viewport").evaluate(element => { element.scrollLeft += 60; element.scrollTop += 40; });
      await shape.click();
      const outline = surface.locator(".studio-v2-selection-outline.is-primary");
      await expect(outline).toBeVisible();
      const measuredHeader = (await header.boundingBox())!;
      expect(Math.abs(measuredHeader.height / (percent / 100) - headerHeight)).toBeLessThan(2);
      const before = (await shape.boundingBox())!;
      const outlineBox = (await outline.boundingBox())!;
      expect(Math.abs(outlineBox.x - before.x)).toBeLessThan(2);
      expect(Math.abs(outlineBox.width - before.width)).toBeLessThan(2);
      const screenBefore = (await surface.boundingBox())!;
      const x = before.x + before.width / 2;
      const y = before.y + before.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 30, y + 15, { steps: 5 });
      await page.mouse.up();
      const after = (await shape.boundingBox())!;
      const screenAfter = (await surface.boundingBox())!;
      const localDelta = (after.x - screenAfter.x - (before.x - screenBefore.x)) / (percent / 100);
      expect(Math.abs(localDelta - 30 / (percent / 100))).toBeLessThan(3);
      if (percent === 150) {
        const handle = surface.locator('[data-resize-handle="se"]');
        const handleBox = (await handle.boundingBox())!;
        await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
        await page.mouse.down();
        await page.mouse.move(handleBox.x + handleBox.width / 2 + 30, handleBox.y + handleBox.height / 2 + 15, { steps: 5 });
        await page.mouse.up();
        const resized = (await shape.boundingBox())!;
        expect(Math.abs(resized.width - after.width - 30)).toBeLessThan(4);
      }
    }
    await page.getByRole("button", { name: "Thu gọn hai bảng" }).click();
    await expect(page.locator(".studio-v2-layers")).toBeHidden();
    await expect(page.locator(".studio-v2-inspector")).toBeHidden();
    await page.getByRole("button", { name: "Mở rộng hai bảng" }).click();
    await expect(page.locator(".studio-v2-layers")).toBeVisible();
    await expect(page.locator(".studio-v2-inspector")).toBeVisible();
    await expect(page.getByLabel("Tên lớp")).toHaveValue("Hình chữ nhật");
    await expect(surface.locator(".studio-v2-selection-outline.is-primary")).toBeVisible();
    await page.getByRole("button", { name: "Vừa khung" }).click();
    const viewport = (await page.locator(".studio-v2-viewport").boundingBox())!;
    const fitted = (await surface.boundingBox())!;
    expect(fitted.width).toBeLessThanOrEqual(viewport.width);
    expect(fitted.height).toBeLessThanOrEqual(viewport.height);
    const fittedPercent = Number(await select.inputValue());
    await page.getByRole("button", { name: "Phóng to", exact: true }).click();
    expect(Number(await select.inputValue())).toBeGreaterThan(fittedPercent);
    await page.getByRole("button", { name: "Thu nhỏ", exact: true }).click();
    expect(Number(await select.inputValue())).toBe(fittedPercent);
  } finally {
    await db.delete(users).where(eq(users.username, username));
  }
});

import { expect, test, type Page } from "@playwright/test";
import { db, eq, users } from "@builder/db";

test.use({ hasTouch: true, isMobile: true });

async function checkSwitch(page: Page, label: string, width: number) {
  const group = page.getByRole("group", { name: "Chủ đề giao diện" });
  const dark = group.getByRole("button", { name: "Chủ đề Đêm Bắc Cực" });
  const light = group.getByRole("button", { name: "Chủ đề Hoa anh đào" });
  await expect(group).toBeVisible();
  await expect(dark).toBeInViewport({ ratio: 1 });
  await expect(light).toBeInViewport({ ratio: 1 });
  await light.tap();
  await expect(light).toHaveAttribute("aria-pressed", "true");
  if (label === "login") await expect(page.locator(".sakura-auth-stage")).toBeVisible();
  else await expect(page.locator(".jetb-studio-shell")).toHaveAttribute("data-theme", "sakura");
  await page.screenshot({ path: `/tmp/jetb-theme-${label}-${width}.png` });
  await dark.tap();
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  if (label === "login") await expect(page.locator(".sakura-auth-stage")).toHaveCount(0);
  else await expect(page.locator(".jetb-studio-shell")).toHaveAttribute("data-theme", "winter");
}

for (const width of [320, 390]) test(`theme switch stays visible and works at ${width}px`, async ({ page }) => {
  const username = `mobile_theme_${Date.now()}`;
  await page.setViewportSize({ width, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await page.goto("/login");
    await checkSwitch(page, "login", width);
    const registration = await page.request.post("/api/auth/register", { data: { username, password: "test-password-only" } });
    expect(registration.status()).toBe(201);
    const created = await page.request.post("/api/v1/projects", { data: { name: "Theme mobile test", template: "blank" } });
    expect(created.ok()).toBeTruthy();
    const { project } = await created.json();
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Mở menu tài khoản" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Tạo mới", exact: true })).toBeInViewport({ ratio: 1 });
    await checkSwitch(page, "home", width);
    await page.goto(`/editor/${project.id}`);
    await checkSwitch(page, "editor", width);
    await page.getByRole("button", { name: "Thành phần", exact: true }).tap();
    await page.getByRole("button", { name: "Thu gọn hai bảng" }).tap();
    await expect(page.locator(".studio-v2-layers")).toBeHidden();
    await page.getByRole("button", { name: "Mở rộng hai bảng" }).tap();
    await expect(page.locator(".studio-v2-layers")).toBeVisible();
    await expect(page.locator(".studio-v2-inspector")).toBeHidden();
    await page.getByRole("button", { name: "Thêm Chữ nhật" }).tap();
    await page.getByRole("button", { name: "Thuộc tính", exact: true }).tap();
    await expect(page.locator(".studio-v2-inspector")).toBeVisible();
    await expect(page.getByLabel("Tên lớp")).toHaveValue("Hình chữ nhật");
    await page.getByRole("button", { name: "Thu gọn hai bảng" }).tap();
    await expect(page.locator(".studio-v2-inspector")).toBeHidden();
    await page.getByRole("button", { name: "Mở rộng hai bảng" }).tap();
    await expect(page.locator(".studio-v2-inspector")).toBeVisible();
    await expect(page.getByLabel("Tên lớp")).toHaveValue("Hình chữ nhật");
    await expect(page.locator(".studio-v2-layers")).toBeHidden();
    await page.getByRole("button", { name: "Đóng", exact: true }).tap();
    await page.getByRole("button", { name: "Thu gọn hai bảng" }).tap();
    await page.getByRole("button", { name: "Mở rộng hai bảng" }).tap();
    await expect(page.locator(".studio-v2-layers")).toBeHidden();
    await expect(page.locator(".studio-v2-inspector")).toBeHidden();
    await page.getByRole("button", { name: "Thu gọn hai bảng" }).tap();
    await page.getByRole("button", { name: "Thành phần", exact: true }).tap();
    await expect(page.locator(".studio-v2-layers")).toBeVisible();
    await expect(page.getByRole("button", { name: "Thành phần", exact: true })).toHaveAttribute("aria-pressed", "true");
  } finally {
    await db.delete(users).where(eq(users.username, username));
  }
});

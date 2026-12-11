import assert from "node:assert/strict";
import { db, eq, users } from "@builder/db";

// Run against a local server: pnpm --filter @builder/web exec tsx scripts/test-project-thumbnail.ts
async function main() {
  const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
  const username = `thumb_test_${Date.now()}`;
  const otherUsername = `${username}_other`;
  try {
    const registration = await fetch(`${base}/api/auth/register`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password: "test-password-only" }),
    });
    assert.equal(registration.status, 201);
    const cookie = registration.headers.get("set-cookie")!.split(";")[0]!;
    const request = (path: string, init: RequestInit = {}) => fetch(`${base}${path}`, { ...init, headers: { cookie, ...init.headers } });
    const list = await (await request("/api/v1/projects")).json();
    const id = list.projects[0].id;
    const url = `/api/v1/projects/${id}/thumbnail`;
    assert.equal((await fetch(`${base}${url}`)).status, 401);
    const other = await fetch(`${base}/api/auth/register`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: otherUsername, password: "test-password-only" }),
    });
    assert.equal(other.status, 201);
    const otherCookie = other.headers.get("set-cookie")!.split(";")[0]!;
    assert.equal((await fetch(`${base}${url}`, { headers: { cookie: otherCookie } })).status, 404);
    assert.equal((await fetch(`${base}${url}`, { method: "POST", headers: { cookie: otherCookie } })).status, 404);
    const first = await request(url, { method: "POST" });
    assert.equal(first.status, 200);
    assert.equal((await first.json()).updated, true);
    const image = await request(url);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/webp");
    assert.equal(Buffer.from(await image.arrayBuffer()).subarray(8, 12).toString(), "WEBP");
    assert.equal((await (await request(url, { method: "POST" })).json()).updated, false);
    const detail = await (await request(`/api/v1/projects/${id}`)).json();
    const doc = detail.document;
    const save = await request(`/api/v1/documents/${doc.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ dataJson: doc.dataJson }) });
    assert.equal(save.status, 200);
    const refreshed = await request(url, { method: "POST" });
    assert.equal(refreshed.status, 200);
    assert.equal((await refreshed.json()).updated, true);
    console.log("Private thumbnail creation, reuse, and refresh passed.");
  } finally {
    await db.delete(users).where(eq(users.username, username));
    await db.delete(users).where(eq(users.username, otherUsername));
  }
}
main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });

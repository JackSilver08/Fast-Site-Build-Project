import assert from "node:assert/strict";
import { db, eq, users } from "@builder/db";

// Run against a local server: pnpm --filter @builder/web exec tsx scripts/test-project-trash.ts
async function main() {
const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const username = `trash_test_${Date.now()}`;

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
  const url = `/api/v1/projects/${id}`;
  assert.equal((await request(`${url}?permanent=true`, { method: "DELETE" })).status, 404);
  assert.equal((await request(url, { method: "DELETE" })).status, 200);
  assert.equal((await request(url)).status, 404);
  assert.equal((await (await request("/api/v1/projects")).json()).projects.length, 0);
  assert.equal((await request(url, { method: "POST" })).status, 200);
  assert.equal((await request(url)).status, 200);
  assert.equal((await request(url, { method: "DELETE" })).status, 200);
  assert.equal((await request(`${url}?permanent=true`, { method: "DELETE" })).status, 200);
  assert.equal((await request(url, { method: "POST" })).status, 404);
  console.log("Trash, restore, and permanent deletion passed.");
} finally {
  await db.delete(users).where(eq(users.username, username));
}
}
main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });

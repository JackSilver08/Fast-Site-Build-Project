import { NextResponse } from "next/server";
import { db, sql } from "@builder/db";
import { redis } from "@/lib/redis";

export async function GET() {
  const checks = {
    postgres: "unknown",
    redis: "unknown",
  };

  try {
    await db.execute(sql`SELECT 1`);
    checks.postgres = "ok";
  } catch (error) {
    checks.postgres =
      error instanceof Error ? `error: ${error.message}` : "error";
  }

  try {
    const pong = await redis.ping();
    checks.redis = pong === "PONG" ? "ok" : pong;
  } catch (error) {
    checks.redis = error instanceof Error ? `error: ${error.message}` : "error";
  }

  const healthy = checks.postgres === "ok" && checks.redis === "ok";
  return NextResponse.json(
    { status: healthy ? "healthy" : "degraded", checks },
    { status: healthy ? 200 : 503 }
  );
}

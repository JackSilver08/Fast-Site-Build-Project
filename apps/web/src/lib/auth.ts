import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db, eq, users } from "@builder/db";

export const SESSION_COOKIE_NAME = "aiwb_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: string;
  username: string;
  name: string;
  exp: number;
}

export interface AuthUser {
  id: string;
  username: string | null;
  email: string | null;
  name: string;
}

function getAuthSecret(): string {
  return process.env.AUTH_SECRET ?? "dev-fallback-secret-change-in-production";
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(user: {
  id: string;
  username: string;
  name: string;
}): string {
  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    name: user.name,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isHttpsRequest(req?: Request): boolean {
  if (req) {
    const proto = req.headers.get("x-forwarded-proto");
    if (proto) return proto === "https";
    if (req.url.startsWith("https://")) return true;
  }
  return Boolean(process.env.APP_URL?.startsWith("https://"));
}

export async function setSessionCookie(
  token: string,
  req?: Request
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: isHttpsRequest(req),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = verifySessionToken(token);
  if (!session) return null;

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      name: users.name,
    })
    .from(users)
    .where(eq(users.id, session.userId));

  return user ?? null;
}

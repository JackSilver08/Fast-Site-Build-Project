import { cookies } from "next/headers";
import {
  getUserFromSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  type AuthUser,
} from "./session";

export {
  createSessionToken,
  getUserFromSessionToken,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type AuthUser,
  type SessionPayload,
} from "./session";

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
  return getUserFromSessionToken(token);
}

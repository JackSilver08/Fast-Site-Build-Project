import { NextResponse } from "next/server";
import { z } from "zod";
import { db, eq, or, users, verifyPassword } from "@builder/db";
import { createSessionToken, setSessionCookie } from "@/lib/auth";

const LoginSchema = z.object({
  identifier: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập hoặc email"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse({
      identifier: body.identifier ?? body.username ?? body.email ?? "",
      password: body.password ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Thông tin không hợp lệ" },
        { status: 400 }
      );
    }

    const identifier = parsed.data.identifier.toLowerCase();

    const [user] = await db
      .select()
      .from(users)
      .where(or(eq(users.username, identifier), eq(users.email, identifier)));

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Tên đăng nhập hoặc mật khẩu không chính xác" },
        { status: 401 }
      );
    }

    const token = createSessionToken({
      id: user.id,
      username: user.username ?? user.email ?? user.name,
      name: user.name,
    });
    await setSessionCookie(token, req);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi đăng nhập" },
      { status: 500 }
    );
  }
}

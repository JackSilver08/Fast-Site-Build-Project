import { NextResponse } from "next/server";
import { z } from "zod";
import {
  db,
  documents,
  documentVersions,
  eq,
  hashPassword,
  or,
  pages,
  projects,
  users,
} from "@builder/db";
import { createSessionToken, setSessionCookie } from "@/lib/auth";

const RegisterSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Tên đăng nhập phải có ít nhất 3 ký tự")
    .max(32, "Tên đăng nhập tối đa 32 ký tự")
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Tên đăng nhập chỉ gồm chữ cái, số và dấu _ . -"
    ),
  name: z.string().trim().max(80).optional(),
  email: z
    .string()
    .trim()
    .email("Email không hợp lệ")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(6, "Mật khẩu phải có ít nhất 6 ký tự")
    .max(100, "Mật khẩu quá dài"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);

    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message ?? "Dữ liệu đăng ký không hợp lệ";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const username = parsed.data.username.toLowerCase();
    const email =
      parsed.data.email && parsed.data.email.length > 0
        ? parsed.data.email.toLowerCase()
        : null;
    const displayName =
      parsed.data.name && parsed.data.name.length > 0
        ? parsed.data.name
        : parsed.data.username;

    const existing = await db
      .select({ id: users.id, username: users.username, email: users.email })
      .from(users)
      .where(
        email
          ? or(eq(users.username, username), eq(users.email, email))
          : eq(users.username, username)
      );

    if (existing.length > 0) {
      const match = existing[0]!;
      const msg =
        match.username === username
          ? "Tên đăng nhập này đã tồn tại"
          : "Email này đã được sử dụng";
      return NextResponse.json({ error: msg }, { status: 409 });
    }

    const passwordHash = hashPassword(parsed.data.password);

    const createdUser = await db.transaction(async (tx) => {
      const [newUser] = await tx
        .insert(users)
        .values({
          username,
          email,
          name: displayName,
          passwordHash,
        })
        .returning({
          id: users.id,
          username: users.username,
          email: users.email,
          name: users.name,
        });

      if (!newUser) {
        throw new Error("Không thể tạo tài khoản");
      }

      // Create an initial starter project so the new user sees a ready design on Home
      const [starterProject] = await tx
        .insert(projects)
        .values({
          ownerId: newUser.id,
          name: "Website đầu tiên của tôi",
          slug: "website-dau-tien",
          status: "draft",
          themeJson: {
            primaryColor: "#4f75ff",
            backgroundColor: "#ffffff",
            textColor: "#0f172a",
            fontFamily: "Inter, system-ui, sans-serif",
            borderRadius: "12px",
          },
        })
        .returning();

      if (starterProject) {
        const initialPuckData = {
          root: { props: { title: "Trang chủ" } },
          content: [
            {
              type: "HeaderNavbar",
              props: {
                id: "header-welcome-1",
                brandText: displayName,
                sticky: true,
                themeTone: "light",
                navItems: [
                  {
                    type: "NavLink",
                    props: {
                      id: "nav-welcome-home",
                      label: "Trang chủ",
                      href: "/",
                      variant: "link",
                      interactions: [
                        {
                          id: "flow-welcome-reload",
                          trigger: "click",
                          preventDefault: true,
                          steps: [
                            {
                              id: "step-welcome-reload",
                              type: "reload_page",
                              params: { scrollToTop: true },
                            },
                          ],
                        },
                      ],
                    },
                  },
                ],
              },
            },
            {
              type: "HeroSection",
              props: {
                id: "hero-welcome-1",
                headline: `Chào mừng ${displayName} đến với AI Website Builder`,
                subheadline:
                  "Kéo thả các khối nội dung hoặc dùng AI Assistant để thiết kế website chuyên nghiệp trong vài phút.",
                ctaText: "Khám phá ngay",
                ctaHref: "#features",
                alignment: "center",
              },
            },
            {
              type: "FeaturesSection",
              props: {
                id: "features-welcome-1",
                sectionTitle: "Tính năng nổi bật",
                items: [
                  {
                    title: "Thiết kế bằng AI",
                    description:
                      "Mô tả ý tưởng của bạn để tạo nhanh cấu trúc và nội dung.",
                  },
                  {
                    title: "Kéo thả trực quan",
                    description:
                      "Chỉnh sửa chữ, màu sắc và bố cục trực tiếp trên Artboard.",
                  },
                  {
                    title: "Xuất mã nguồn ZIP",
                    description:
                      "Tải về toàn bộ HTML/CSS/JS sạch sẽ để tự xuất bản.",
                  },
                ],
              },
            },
          ],
          zones: {},
        };

        const [doc] = await tx
          .insert(documents)
          .values({
            projectId: starterProject.id,
            dataJson: initialPuckData,
            version: 1,
          })
          .returning();

        if (doc) {
          await tx.insert(pages).values({
            projectId: starterProject.id,
            documentId: doc.id,
            route: "/",
            title: "Trang chủ",
            isHome: true,
          });

          await tx.insert(documentVersions).values({
            documentId: doc.id,
            version: 1,
            snapshotJson: initialPuckData,
            actor: "system",
            note: "Starter project created on registration",
          });
        }
      }

      return newUser;
    });

    const token = createSessionToken({
      id: createdUser.id,
      username: createdUser.username ?? username,
      name: createdUser.name,
    });
    await setSessionCookie(token, req);

    return NextResponse.json({ user: createdUser }, { status: 201 });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi tạo tài khoản" },
      { status: 500 }
    );
  }
}

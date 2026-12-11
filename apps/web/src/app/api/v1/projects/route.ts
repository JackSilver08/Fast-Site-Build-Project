import { NextResponse } from "next/server";
import { z } from "zod";
import {
  db,
  desc,
  documents,
  documentVersions,
  eq,
  and,
  isNull,
  pages,
  projects,
} from "@builder/db";
import { getCurrentUser } from "@/lib/auth";

const CreateProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên dự án")
    .max(100, "Tên dự án tối đa 100 ký tự"),
  template: z
    .enum(["blank", "landing", "portfolio", "business"])
    .default("landing"),
  promptHint: z.string().trim().max(400).optional(),
});

function buildDefaultHeader(brandText: string) {
  return {
    type: "HeaderNavbar",
    props: {
      id: "header-main-1",
      brandText,
      sticky: true,
      themeTone: "light",
      navItems: [
        {
          type: "NavLink",
          props: {
            id: "nav-home-1",
            label: "Trang chủ",
            href: "/",
            variant: "link",
            interactions: [
              {
                id: "flow-home-reload-1",
                trigger: "click",
                preventDefault: true,
                steps: [
                  {
                    id: "step-reload-1",
                    type: "reload_page",
                    params: { scrollToTop: true },
                  },
                ],
              },
            ],
          },
        },
        {
          type: "NavLink",
          props: {
            id: "nav-contact-1",
            label: "Liên hệ",
            href: "#contact",
            variant: "pill",
            interactions: [
              {
                id: "flow-contact-scroll-1",
                trigger: "click",
                preventDefault: true,
                steps: [
                  {
                    id: "step-scroll-1",
                    type: "scroll_to",
                    params: { targetElementId: "contact", behavior: "smooth" },
                  },
                ],
              },
            ],
          },
        },
      ],
    },
  };
}

function buildDefaultFooter(brandName: string) {
  return {
    type: "Footer",
    props: {
      id: "footer-main-1",
      brandName,
      copyright: `© 2026 ${brandName}. Built with AI Website Builder.`,
      links: [],
    },
  };
}

function buildTemplateDocument(
  name: string,
  template: "blank" | "landing" | "portfolio" | "business",
  promptHint?: string
) {
  if (template === "blank") {
    return {
      root: { props: { title: name } },
      content: [],
      zones: {},
    };
  }

  if (template === "portfolio") {
    return {
      root: { props: { title: name } },
      content: [
        buildDefaultHeader(name),
        {
          type: "HeroSection",
          props: {
            id: "hero-portfolio-1",
            headline: name,
            subheadline:
              promptHint ||
              "Không gian giới thiệu cá nhân, dự án nổi bật và kỹ năng sáng tạo.",
            ctaText: "Xem dự án",
            ctaHref: "#features-portfolio-1",
            alignment: "center",
          },
        },
        {
          type: "FeaturesSection",
          props: {
            id: "features-portfolio-1",
            sectionTitle: "Dự án & Chuyên môn",
            items: [
              {
                title: "Thiết kế giao diện UI/UX",
                description:
                  "Tối ưu trải nghiệm người dùng hiện đại trên Desktop và Mobile.",
              },
              {
                title: "Phát triển Web Frontend",
                description:
                  "Xây dựng website tốc độ cao với React, Next.js và Tailwind CSS.",
              },
              {
                title: "Tư duy sản phẩm",
                description:
                  "Biến ý tưởng thành sản phẩm hoàn chỉnh từ bản nháp đến triển khai.",
              },
            ],
          },
        },
        {
          type: "ContactForm",
          props: {
            id: "contact-portfolio-1",
            title: "Kết nối hợp tác",
            submitLabel: "Gửi lời nhắn",
            endpointUrl: "",
          },
        },
        buildDefaultFooter(name),
      ],
      zones: {},
    };
  }

  if (template === "business") {
    return {
      root: { props: { title: name } },
      content: [
        buildDefaultHeader(name),
        {
          type: "HeroSection",
          props: {
            id: "hero-biz-1",
            headline: name,
            subheadline:
              promptHint ||
              "Đối tác tin cậy mang lại giải pháp chất lượng cao và bền vững cho khách hàng.",
            ctaText: "Nhận tư vấn miễn phí",
            ctaHref: "#contact",
            alignment: "left",
          },
        },
        {
          type: "FeaturesSection",
          props: {
            id: "features-biz-1",
            sectionTitle: "Dịch vụ cốt lõi",
            items: [
              {
                title: "Tư vấn chuyên sâu",
                description:
                  "Khảo sát nhu cầu thực tế và đề xuất phương án tối ưu chi phí.",
              },
              {
                title: "Triển khai đúng tiến độ",
                description:
                  "Quy trình rõ ràng, minh bạch từng hạng mục bàn giao.",
              },
              {
                title: "Bảo hành & Đồng hành",
                description:
                  "Hỗ trợ kỹ thuật nhanh chóng sau khi hoàn thành dự án.",
              },
            ],
          },
        },
        {
          type: "ContactForm",
          props: {
            id: "contact-biz-1",
            title: "Yêu cầu báo giá",
            submitLabel: "Gửi yêu cầu",
            endpointUrl: "",
          },
        },
        buildDefaultFooter(name),
      ],
      zones: {},
    };
  }

  // Default: landing
  return {
    root: { props: { title: name } },
    content: [
      buildDefaultHeader(name),
      {
        type: "HeroSection",
        props: {
          id: "hero-landing-1",
          headline: name,
          subheadline:
            promptHint ||
            "Ra mắt sản phẩm nhanh hơn với giao diện trực quan và nội dung thuyết phục.",
          ctaText: "Bắt đầu ngay",
          ctaHref: "#contact",
          alignment: "center",
        },
      },
      {
        type: "FeaturesSection",
        props: {
          id: "features-landing-1",
          sectionTitle: "Vì sao chọn chúng tôi",
          items: [
            {
              title: "Khởi tạo trong vài giây",
              description: "Lên khung trang chuẩn chỉnh ngay từ mô tả ban đầu.",
            },
            {
              title: "Chỉnh sửa tự do",
              description: "Kéo thả thay đổi bố cục và nội dung trực tiếp.",
            },
            {
              title: "Sở hữu mã nguồn",
              description: "Xuất trọn bộ HTML/CSS/JS để triển khai mọi nơi.",
            },
          ],
        },
      },
      {
        type: "ContactForm",
        props: {
          id: "contact-landing-1",
          title: "Đăng ký trải nghiệm",
          submitLabel: "Gửi thông tin",
          endpointUrl: "",
        },
      },
      buildDefaultFooter(name),
    ],
    zones: {},
  };
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "website"
  );
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.ownerId, user.id), isNull(projects.deletedAt)))
    .orderBy(desc(projects.updatedAt));

  return NextResponse.json({ projects: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = CreateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { name, template, promptHint } = parsed.data;
    const slug = `${slugify(name)}-${Date.now().toString(36).slice(-4)}`;
    const initialData = buildTemplateDocument(name, template, promptHint);

    const created = await db.transaction(async (tx) => {
      const [project] = await tx
        .insert(projects)
        .values({
          ownerId: user.id,
          name,
          slug,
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

      if (!project) {
        throw new Error("Failed to create project");
      }

      const [doc] = await tx
        .insert(documents)
        .values({
          projectId: project.id,
          dataJson: initialData,
          version: 1,
        })
        .returning();

      if (doc) {
        await tx.insert(pages).values({
          projectId: project.id,
          documentId: doc.id,
          route: "/",
          title: "Trang chủ",
          isHome: true,
        });

        await tx.insert(documentVersions).values({
          documentId: doc.id,
          version: 1,
          snapshotJson: initialData,
          actor: "user",
          note: `Created from template: ${template}`,
        });
      }

      return project;
    });

    return NextResponse.json({ project: created }, { status: 201 });
  } catch (error) {
    console.error("Create project error:", error);
    return NextResponse.json(
      { error: "Không thể tạo dự án mới" },
      { status: 500 }
    );
  }
}

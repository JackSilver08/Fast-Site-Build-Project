import { isNull } from "@builder/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  and,
  asc,
  db,
  documents,
  documentVersions,
  eq,
  pages,
  projects,
} from "@builder/db";
import { getCurrentUser } from "@/lib/auth";

const CreatePageSchema = z.object({
  title: z.string().trim().min(1, "Vui lòng nhập tên trang").max(80),
  route: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập đường dẫn trang")
    .max(80)
    .regex(
      /^\/[a-zA-Z0-9/_-]*$/,
      "Đường dẫn phải bắt đầu bằng / và chỉ gồm chữ, số, dấu - hoặc _"
    ),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)));

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const rows = await db
    .select({
      id: pages.id,
      route: pages.route,
      title: pages.title,
      isHome: pages.isHome,
      documentId: pages.documentId,
      dataJson: documents.dataJson,
      version: documents.version,
    })
    .from(pages)
    .innerJoin(documents, eq(pages.documentId, documents.id))
    .where(eq(pages.projectId, projectId))
    .orderBy(asc(pages.createdAt));

  return NextResponse.json({ pages: rows });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)));

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = CreatePageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dữ liệu trang không hợp lệ" },
      { status: 400 }
    );
  }

  const normalizedRoute =
    parsed.data.route === "/"
      ? "/"
      : parsed.data.route.replace(/\/+$/, "").toLowerCase();

  const existing = await db
    .select({ id: pages.id })
    .from(pages)
    .where(
      and(eq(pages.projectId, projectId), eq(pages.route, normalizedRoute))
    );

  if (existing.length > 0) {
    return NextResponse.json(
      { error: `Đường dẫn "${normalizedRoute}" đã tồn tại` },
      { status: 409 }
    );
  }

  const initialData = {
    root: { props: { title: parsed.data.title } },
    content: [
      {
        type: "HeaderNavbar",
        props: {
          id: `header-${Date.now().toString(36)}`,
          brandText: "MyBrand",
          sticky: true,
          themeTone: "light",
          navItems: [
            {
              type: "NavLink",
              props: {
                id: `nav-home-${Date.now().toString(36)}`,
                label: "Trang chủ",
                href: "/",
                variant: "link",
                interactions: [
                  {
                    id: "flow-go-home",
                    trigger: "click",
                    preventDefault: true,
                    steps: [
                      {
                        id: "step-nav-home",
                        type: "navigate",
                        params: { targetType: "internal_page", route: "/" },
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
          id: `hero-${Date.now().toString(36)}`,
          headline: parsed.data.title,
          subheadline: "Trang con mới được tạo. Hãy kéo thả nội dung tại đây.",
          ctaText: "Quay về trang chủ",
          ctaHref: "/",
          alignment: "center",
          themeVariant: "light",
          ctaInteractions: [
            {
              id: "flow-hero-home",
              trigger: "click",
              preventDefault: true,
              steps: [
                {
                  id: "step-hero-nav",
                  type: "navigate",
                  params: { targetType: "internal_page", route: "/" },
                },
              ],
            },
          ],
          extraActions: [],
        },
      },
    ],
    zones: {},
  };

  const created = await db.transaction(async (tx) => {
    const [doc] = await tx
      .insert(documents)
      .values({
        projectId,
        dataJson: initialData,
        version: 1,
      })
      .returning();

    if (!doc) {
      throw new Error("Failed to create page document");
    }

    const [page] = await tx
      .insert(pages)
      .values({
        projectId,
        documentId: doc.id,
        route: normalizedRoute,
        title: parsed.data.title,
        isHome: false,
      })
      .returning();

    await tx.insert(documentVersions).values({
      documentId: doc.id,
      version: 1,
      snapshotJson: initialData,
      actor: "user",
      note: `Created page ${normalizedRoute}`,
    });

    return { page, doc };
  });

  return NextResponse.json(
    {
      page: {
        ...created.page,
        dataJson: created.doc.dataJson,
        version: created.doc.version,
      },
    },
    { status: 201 }
  );
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)));

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const url = new URL(req.url);
  const pageId = url.searchParams.get("pageId");
  if (!pageId) {
    return NextResponse.json({ error: "Missing pageId" }, { status: 400 });
  }

  const [target] = await db
    .select()
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.projectId, projectId)));

  if (!target) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }

  if (target.isHome) {
    return NextResponse.json(
      { error: "Không thể xóa trang chủ mặc định" },
      { status: 400 }
    );
  }

  await db.delete(pages).where(eq(pages.id, target.id));
  await db.delete(documents).where(eq(documents.id, target.documentId));

  return NextResponse.json({ deletedId: target.id });
}

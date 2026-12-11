import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db, desc, documents, eq, projects, pages, and } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import {
  extractProjectContentPreview,
  type JetBTheme,
} from "@/lib/studio-helpers";
import {
  CanvaHomeDashboard,
  type ProjectSummary,
} from "@/components/CanvaHomeDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const initialTheme: JetBTheme =
    (await cookies()).get("jetb_auth_theme")?.value === "sakura"
      ? "sakura"
      : "winter";

  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      slug: projects.slug,
      status: projects.status,
      updatedAt: projects.updatedAt,
      deletedAt: projects.deletedAt,
    })
    .from(projects)
    .where(eq(projects.ownerId, user.id))
    .orderBy(desc(projects.updatedAt));

  // Load each project's latest real document snapshot to render truthful miniature content previews
  const previewByProject = new Map<
    string,
    ReturnType<typeof extractProjectContentPreview>
  >();
  if (rows.length > 0) {
    const docRows = await db
      .select({
        projectId: documents.projectId,
        dataJson: documents.dataJson,
      })
      .from(documents)
      .innerJoin(pages, eq(pages.documentId, documents.id))
      .innerJoin(projects, eq(documents.projectId, projects.id))
      .where(and(eq(projects.ownerId, user.id), eq(pages.isHome, true)))
      .orderBy(desc(documents.updatedAt));

    for (const doc of docRows) {
      if (!previewByProject.has(doc.projectId)) {
        previewByProject.set(
          doc.projectId,
          extractProjectContentPreview(doc.dataJson)
        );
      }
    }
  }

  const initialProjects: ProjectSummary[] = rows.map((r) => ({
    ...r,
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: r.deletedAt?.toISOString() ?? null,
    contentPreview: previewByProject.get(r.id),
  }));

  return (
    <CanvaHomeDashboard
      user={user}
      initialProjects={initialProjects}
      initialTheme={initialTheme}
    />
  );
}

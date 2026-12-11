import { notFound } from "next/navigation";
import { and, db, documents, eq, pages, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import { ProjectPreview } from "@/components/ProjectPreview";

export const dynamic = "force-dynamic";

export default async function PreviewPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { projectId } = await params;
  const [row] = await db.select({ data: documents.dataJson, title: pages.title, theme: projects.themeJson })
    .from(projects)
    .innerJoin(pages, and(eq(pages.projectId, projects.id), eq(pages.isHome, true)))
    .innerJoin(documents, eq(documents.id, pages.documentId))
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));
  if (!row) notFound();
  return <><style>{"html, body { margin: 0; overflow: hidden; background: white; }"}</style><ProjectPreview data={row.data} title={row.title} theme={row.theme} /></>;
}

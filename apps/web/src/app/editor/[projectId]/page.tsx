import { redirect } from "next/navigation";
import type { Data } from "@puckeditor/core";
import type { ThemeTokens } from "@builder/registry";
import { and, asc, db, desc, documents, eq, pages, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import {
  BuilderWorkspace,
  type WorkspacePageItem,
} from "@/components/BuilderWorkspace";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = "force-dynamic";

export default async function EditorPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { projectId } = await params;

  if (projectId === "demo" || !UUID_REGEX.test(projectId)) {
    const [firstProject] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.ownerId, user.id))
      .orderBy(desc(projects.updatedAt));

    if (firstProject) {
      redirect(`/editor/${firstProject.id}`);
    }
    redirect("/");
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));

  if (!project) {
    redirect("/");
  }

  const pageRows = await db
    .select({
      id: pages.id,
      route: pages.route,
      title: pages.title,
      isHome: pages.isHome,
      documentId: pages.documentId,
      version: documents.version,
      dataJson: documents.dataJson,
    })
    .from(pages)
    .innerJoin(documents, eq(pages.documentId, documents.id))
    .where(eq(pages.projectId, project.id))
    .orderBy(asc(pages.createdAt));

  let initialPages: WorkspacePageItem[] = pageRows.map((row) => ({
    id: row.id,
    route: row.route,
    title: row.title,
    isHome: row.isHome,
    documentId: row.documentId,
    version: row.version,
    dataJson: row.dataJson as unknown as Data,
  }));

  if (initialPages.length === 0) {
    const [doc] = await db
      .select()
      .from(documents)
      .where(eq(documents.projectId, project.id))
      .orderBy(desc(documents.updatedAt));

    if (!doc) {
      redirect("/");
    }

    initialPages = [
      {
        id: "default-home",
        route: "/",
        title: "Trang chủ",
        isHome: true,
        documentId: doc.id,
        version: doc.version,
        dataJson: doc.dataJson as unknown as Data,
      },
    ];
  }

  return (
    <BuilderWorkspace
      projectId={project.id}
      projectName={project.name}
      initialTheme={project.themeJson as Partial<ThemeTokens> | undefined}
      initialPages={initialPages}
    />
  );
}

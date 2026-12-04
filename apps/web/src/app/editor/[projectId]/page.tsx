import { redirect } from "next/navigation";
import type { Data } from "@puckeditor/core";
import { and, db, desc, documents, eq, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import { BuilderWorkspace } from "@/components/BuilderWorkspace";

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

  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.projectId, project.id))
    .orderBy(desc(documents.updatedAt));

  if (!doc) {
    redirect("/");
  }

  return (
    <BuilderWorkspace
      projectId={project.id}
      projectName={project.name}
      documentId={doc.id}
      initialData={doc.dataJson as unknown as Data}
    />
  );
}

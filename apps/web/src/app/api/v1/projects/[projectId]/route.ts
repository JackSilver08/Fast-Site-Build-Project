import { NextResponse } from "next/server";
import { z } from "zod";
import { and, db, documents, eq, pages, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";

const UpdateProjectSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["draft", "building", "ready", "archived"]).optional(),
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
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const projectPages = await db
    .select()
    .from(pages)
    .where(eq(pages.projectId, project.id));

  const projectDocs = await db
    .select()
    .from(documents)
    .where(eq(documents.projectId, project.id));

  return NextResponse.json({
    project,
    pages: projectPages,
    document: projectDocs[0] ?? null,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const body = await req.json();
  const parsed = UpdateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const [updated] = await db
    .update(projects)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ project: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const [deleted] = await db
    .delete(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)))
    .returning({ id: projects.id });

  if (!deleted) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, db, documents, eq, pages, projects, isNull, isNotNull } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";

const ThemePatchSchema = z.object({
  primaryColor: z.string().max(40).optional(),
  backgroundColor: z.string().max(40).optional(),
  textColor: z.string().max(40).optional(),
  fontFamily: z.string().max(80).optional(),
  borderRadius: z.string().max(30).optional(),
  animationsEnabled: z.boolean().optional(),
});

const UpdateProjectSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["draft", "building", "ready", "archived"]).optional(),
  themeJson: ThemePatchSchema.optional(),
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
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)));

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
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.themeJson !== undefined
        ? { themeJson: parsed.data.themeJson }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ project: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await context.params;
  const permanent = new URL(req.url).searchParams.get("permanent") === "true";
  const condition = and(eq(projects.id, projectId), eq(projects.ownerId, user.id), permanent ? isNotNull(projects.deletedAt) : isNull(projects.deletedAt));
  const [deleted] = permanent
    ? await db.delete(projects).where(condition).returning({ id: projects.id })
    : await db.update(projects).set({ deletedAt: new Date() }).where(condition).returning({ id: projects.id });
  if (!deleted) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ deletedId: deleted.id });
}

export async function POST(_req: Request, context: { params: Promise<{ projectId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await context.params;
  const [restored] = await db.update(projects).set({ deletedAt: null }).where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNotNull(projects.deletedAt))).returning({ id: projects.id });
  if (!restored) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ restoredId: restored.id });
}

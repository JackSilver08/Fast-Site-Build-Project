import { cookies } from "next/headers";
import { and, db, documents, eq, pages, projects, projectThumbnails } from "@builder/db";
import { getCurrentUser, SESSION_COOKIE_NAME } from "@/lib/auth";
import { captureProjectThumbnail } from "@/lib/project-thumbnail";

export const runtime = "nodejs";

async function projectVersion(projectId: string, ownerId: string) {
  const [row] = await db.select({ updatedAt: projects.updatedAt, documentId: documents.id, version: documents.version })
    .from(projects)
    .innerJoin(pages, and(eq(pages.projectId, projects.id), eq(pages.isHome, true)))
    .innerJoin(documents, eq(documents.id, pages.documentId))
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)));
  return row ? `${row.documentId}:${row.version}:${row.updatedAt.toISOString()}` : null;
}

export async function GET(_req: Request, context: { params: Promise<{ projectId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const { projectId } = await context.params;
  const [row] = await db.select({ image: projectThumbnails.image })
    .from(projectThumbnails).innerJoin(projects, eq(projects.id, projectThumbnails.projectId))
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.image), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function POST(_req: Request, context: { params: Promise<{ projectId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const { projectId } = await context.params;
  const version = await projectVersion(projectId, user.id);
  if (!version) return new Response(null, { status: 404 });
  const [existing] = await db.select({ version: projectThumbnails.version }).from(projectThumbnails).where(eq(projectThumbnails.projectId, projectId));
  if (existing?.version === version) return Response.json({ updated: false });
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return new Response(null, { status: 401 });
  try {
    const image = await captureProjectThumbnail(projectId, token);
    if (await projectVersion(projectId, user.id) !== version) return Response.json({ updated: false, stale: true }, { status: 409 });
    await db.insert(projectThumbnails).values({ projectId, version, image }).onConflictDoUpdate({ target: projectThumbnails.projectId, set: { version, image } });
    return Response.json({ updated: true });
  } catch (error) {
    console.error("Project thumbnail capture failed", error);
    return Response.json({ error: "Không thể tạo ảnh xem trước" }, { status: 503 });
  }
}

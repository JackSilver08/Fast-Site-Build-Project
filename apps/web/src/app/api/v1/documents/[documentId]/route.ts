import { isNull } from "@builder/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  and,
  db,
  documents,
  documentVersions,
  eq,
  projects,
} from "@builder/db";
import { getCurrentUser } from "@/lib/auth";

const SaveDocumentSchema = z.object({
  dataJson: z.record(z.unknown()),
  note: z.string().max(160).optional(),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { documentId } = await context.params;
  const body = await req.json();
  const parsed = SaveDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        document: documents,
        projectOwnerId: projects.ownerId,
      })
      .from(documents)
      .innerJoin(projects, eq(documents.projectId, projects.id))
      .where(
        and(eq(documents.id, documentId), eq(projects.ownerId, user.id), isNull(projects.deletedAt))
      );

    if (!row) {
      return null;
    }

    const nextVersion = row.document.version + 1;

    await tx
      .update(documents)
      .set({
        dataJson: parsed.data.dataJson,
        version: nextVersion,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, documentId));

    await tx
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, row.document.projectId));

    await tx.insert(documentVersions).values({
      documentId,
      version: nextVersion,
      snapshotJson: parsed.data.dataJson,
      actor: "user",
      note: parsed.data.note ?? "Visual Editor autosave",
    });

    return { version: nextVersion };
  });

  if (!updated) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    version: updated.version,
  });
}

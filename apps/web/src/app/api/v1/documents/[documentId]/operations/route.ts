import { isNull } from "@builder/db";
import { NextResponse } from "next/server";
import {
  and,
  db,
  documents,
  documentVersions,
  operations,
  projects,
  eq,
} from "@builder/db";
import {
  applyDocumentOperation,
  OperationEnvelopeSchema,
} from "@builder/document-engine";
import type { CanonicalPuckData } from "@builder/registry";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { documentId } = await context.params;
  const body = await req.json();

  const parsed = OperationEnvelopeSchema.safeParse({
    ...body,
    document_id: documentId,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid operation payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const envelope = parsed.data;

  // Idempotency check by operation_id
  const [existingOp] = await db
    .select()
    .from(operations)
    .where(eq(operations.operationId, envelope.operation_id));

  if (existingOp) {
    return NextResponse.json({
      idempotentReplay: true,
      status: existingOp.resultStatus,
      resultingVersion: existingOp.resultingVersion,
    });
  }

  const result = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ document: documents })
      .from(documents)
      .innerJoin(projects, eq(documents.projectId, projects.id))
      .where(
        and(eq(documents.id, documentId), eq(projects.ownerId, user.id), isNull(projects.deletedAt))
      );

    if (!row) {
      return { httpStatus: 404, body: { error: "Document not found" } };
    }
    const doc = row.document;

    const applied = applyDocumentOperation(
      doc.dataJson as unknown as CanonicalPuckData,
      doc.version,
      envelope
    );

    if (applied.status !== "applied" || !applied.nextDocument || !applied.nextVersion) {
      await tx.insert(operations).values({
        documentId,
        operationId: envelope.operation_id,
        baseVersion: envelope.base_version,
        resultingVersion: null,
        actor: envelope.actor,
        operationType: envelope.operation,
        payloadJson: envelope.payload,
        resultStatus: applied.status,
        errorMessage: applied.error ?? "Rejected",
      });

      return {
        httpStatus: applied.status === "conflict" ? 409 : 422,
        body: {
          status: applied.status,
          currentVersion: doc.version,
          error: applied.error,
        },
      };
    }

    await tx
      .update(documents)
      .set({
        dataJson: applied.nextDocument as unknown as Record<string, unknown>,
        version: applied.nextVersion,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, documentId));

    await tx.insert(documentVersions).values({
      documentId,
      version: applied.nextVersion,
      snapshotJson: applied.nextDocument as unknown as Record<string, unknown>,
      actor: envelope.actor,
      note: `${envelope.operation} (${envelope.operation_id})`,
    });

    await tx.insert(operations).values({
      documentId,
      operationId: envelope.operation_id,
      baseVersion: envelope.base_version,
      resultingVersion: applied.nextVersion,
      actor: envelope.actor,
      operationType: envelope.operation,
      payloadJson: envelope.payload,
      resultStatus: "applied",
    });

    return {
      httpStatus: 200,
      body: {
        status: "applied",
        version: applied.nextVersion,
        document: applied.nextDocument,
      },
    };
  });

  return NextResponse.json(result.body, { status: result.httpStatus });
}

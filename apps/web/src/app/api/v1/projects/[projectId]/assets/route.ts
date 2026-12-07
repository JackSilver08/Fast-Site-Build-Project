import { createHash, randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { and, assets, db, desc, eq, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import { s3Bucket, s3Client } from "@/lib/s3";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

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
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const rows = await db
    .select({
      id: assets.id,
      mimeType: assets.mimeType,
      sizeBytes: assets.sizeBytes,
      originalUrl: assets.originalUrl,
      createdAt: assets.createdAt,
    })
    .from(assets)
    .where(eq(assets.projectId, projectId))
    .orderBy(desc(assets.createdAt));

  return NextResponse.json({
    assets: rows.map((row) => ({
      id: row.id,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      url: row.originalUrl || `/api/v1/assets/${row.id}`,
      createdAt: row.createdAt,
    })),
  });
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
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng chọn tệp ảnh hợp lệ (field 'file')" },
        { status: 400 }
      );
    }

    const ext = ALLOWED_IMAGE_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Định dạng ảnh chưa hỗ trợ. Chỉ chấp nhận PNG, JPG, WebP, GIF, SVG.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Dung lượng ảnh vượt quá giới hạn 5 MB" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const checksum = createHash("sha256").update(buffer).digest("hex");
    const assetId = randomUUID();
    const storageKey = `projects/${projectId}/assets/${assetId}.${ext}`;
    const publicUrl = `/api/v1/assets/${assetId}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: s3Bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: file.type,
      })
    );

    const [created] = await db
      .insert(assets)
      .values({
        id: assetId,
        projectId,
        storageKey,
        mimeType: file.type,
        sizeBytes: buffer.length,
        checksum,
        originalUrl: publicUrl,
      })
      .returning();

    return NextResponse.json(
      {
        asset: {
          id: created!.id,
          mimeType: created!.mimeType,
          sizeBytes: created!.sizeBytes,
          url: publicUrl,
          createdAt: created!.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload asset error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Không thể tải ảnh lên kho lưu trữ",
      },
      { status: 500 }
    );
  }
}

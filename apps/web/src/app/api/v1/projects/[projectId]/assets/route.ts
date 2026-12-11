import { isNull } from "@builder/db";
import { createHash, randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { and, assets, db, desc, eq, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import { s3Bucket, s3Client } from "@/lib/s3";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|tiff?|avif|heic|heif|ico|svg)$/i;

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
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)));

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
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id), isNull(projects.deletedAt)));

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

    const isSupportedImage =
      (file.type && file.type.startsWith("image/")) ||
      ALLOWED_EXT_RE.test(file.name || "");

    if (!isSupportedImage) {
      return NextResponse.json(
        {
          error:
            "Định dạng không phải tệp ảnh hợp lệ (hỗ trợ PNG, JPG, GIF, BMP, TIFF, AVIF, HEIC, SVG, WebP...).",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Dung lượng ảnh gốc vượt quá giới hạn 15 MB" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    let webpBuffer: Buffer;
    try {
      const isAnimated = file.type === "image/gif" || file.type === "image/webp";
      let pipeline = sharp(rawBuffer, { animated: isAnimated });
      if (!isAnimated) {
        pipeline = pipeline.rotate();
      }
      webpBuffer = await pipeline
        .resize({
          width: 1920,
          height: 1920,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82, effort: 4 })
        .toBuffer();
    } catch (convErr) {
      console.error("WebP conversion error:", convErr);
      return NextResponse.json(
        { error: "Không thể giải mã hoặc chuyển đổi tệp ảnh này sang WebP." },
        { status: 400 }
      );
    }

    const checksum = createHash("sha256").update(webpBuffer).digest("hex");
    const assetId = randomUUID();
    const storageKey = `projects/${projectId}/assets/${assetId}.webp`;
    const publicUrl = `/api/v1/assets/${assetId}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: s3Bucket,
        Key: storageKey,
        Body: webpBuffer,
        ContentType: "image/webp",
      })
    );

    const [created] = await db
      .insert(assets)
      .values({
        id: assetId,
        projectId,
        storageKey,
        mimeType: "image/webp",
        sizeBytes: webpBuffer.length,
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
          originalSizeBytes: rawBuffer.length,
          convertedToWebp: true,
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

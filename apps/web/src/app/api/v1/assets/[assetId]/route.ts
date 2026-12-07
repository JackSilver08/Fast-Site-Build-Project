import { GetObjectCommand } from "@aws-sdk/client-s3";
import { eq, assets, db } from "@builder/db";
import { s3Bucket, s3Client } from "@/lib/s3";

export async function GET(
  _req: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const { assetId } = await context.params;
  if (!assetId) {
    return new Response("Missing assetId", { status: 400 });
  }

  const [asset] = await db
    .select({
      storageKey: assets.storageKey,
      mimeType: assets.mimeType,
    })
    .from(assets)
    .where(eq(assets.id, assetId));

  if (!asset) {
    return new Response("Asset not found", { status: 404 });
  }

  try {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: s3Bucket,
        Key: asset.storageKey,
      })
    );

    if (!response.Body) {
      return new Response("Empty object", { status: 404 });
    }

    const bytes = await response.Body.transformToByteArray();

    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Fetch asset error:", error);
    return new Response("Failed to load asset", { status: 500 });
  }
}

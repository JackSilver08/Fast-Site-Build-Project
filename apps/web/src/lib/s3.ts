import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const s3Bucket = process.env.S3_BUCKET ?? "builder-assets";

export const s3Client = new S3Client({
  region: process.env.S3_REGION ?? "us-east-1",
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? "minioadmin",
    secretAccessKey: process.env.S3_SECRET_KEY ?? "minioadmin123",
  },
});

export async function createSignedDownloadUrl(key: string): Promise<string> {
  const ttl = Number(process.env.EXPORT_SIGNED_URL_TTL_SECONDS ?? 900);
  const command = new GetObjectCommand({
    Bucket: s3Bucket,
    Key: key,
  });
  return getSignedUrl(s3Client, command, { expiresIn: ttl });
}

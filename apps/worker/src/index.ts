import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { PassThrough } from "node:stream";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { Archiver } from "archiver";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import {
  and,
  asc,
  db,
  documents,
  documentVersions,
  exportJobs,
  pages,
  projects,
  eq,
} from "@builder/db";
import type { PageCodegenInput } from "@builder/document-engine";
import type { CanonicalPuckData, ThemeTokens } from "@builder/registry";
import { renderFullStaticSite } from "./renderer/static-renderer";
import { sanitizeZipPath } from "./security/ssrf";

const envPath = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
].find((p) => fs.existsSync(p));
if (envPath && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

interface ExportJobPayload {
  exportJobId: string;
  projectId: string;
  documentId: string;
  documentVersion: number;
}

const redisConnection = new IORedis(
  process.env.REDIS_URL ?? "redis://localhost:6379",
  { maxRetriesPerRequest: null }
);

const s3Client = new S3Client({
  region: process.env.S3_REGION ?? "us-east-1",
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? "minioadmin",
    secretAccessKey: process.env.S3_SECRET_KEY ?? "minioadmin123",
  },
});

const s3Bucket = process.env.S3_BUCKET ?? "builder-assets";

async function setJobStatus(
  exportJobId: string,
  status:
    | "PROCESSING"
    | "VALIDATING"
    | "RENDERING"
    | "PACKAGING"
    | "UPLOADING"
    | "COMPLETED"
    | "FAILED",
  extra?: Partial<{
    fileKey: string;
    checksum: string;
    errorMessage: string;
    expiresAt: Date;
  }>
) {
  await db
    .update(exportJobs)
    .set({
      status,
      updatedAt: new Date(),
      ...extra,
    })
    .where(eq(exportJobs.id, exportJobId));
}

const require = createRequire(import.meta.url);
const createArchiver = require("archiver") as (
  format: "zip" | "tar",
  options?: { zlib?: { level?: number } }
) => Archiver;

async function packageToZipBuffer(
  files: Array<{ path: string; content: string | Buffer }>
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = createArchiver("zip", { zlib: { level: 9 } });
    const stream = new PassThrough();
    const chunks: Buffer[] = [];

    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    archive.on("error", reject);

    archive.pipe(stream);
    for (const file of files) {
      archive.append(file.content, { name: sanitizeZipPath(file.path) });
    }
    void archive.finalize();
  });
}

const worker = new Worker<ExportJobPayload>(
  "export-jobs",
  async (job) => {
    const { exportJobId, projectId, documentId, documentVersion } = job.data;

    try {
      await setJobStatus(exportJobId, "PROCESSING");

      const [project] = await db
        .select()
        .from(projects)
        .where(eq(projects.id, projectId));

      const [pinnedSnapshot] = await db
        .select()
        .from(documentVersions)
        .where(
          and(
            eq(documentVersions.documentId, documentId),
            eq(documentVersions.version, documentVersion)
          )
        );

      if (!pinnedSnapshot) {
        throw new Error(
          `Pinned snapshot missing for document ${documentId} v${documentVersion}`
        );
      }

      await setJobStatus(exportJobId, "VALIDATING");

      const pageRows = await db
        .select({
          route: pages.route,
          title: pages.title,
          isHome: pages.isHome,
          documentId: pages.documentId,
          dataJson: documents.dataJson,
        })
        .from(pages)
        .innerJoin(documents, eq(pages.documentId, documents.id))
        .where(eq(pages.projectId, projectId))
        .orderBy(asc(pages.createdAt));

      const codegenPages: PageCodegenInput[] =
        pageRows.length > 0
          ? pageRows.map((row) => ({
              route: row.route,
              title: row.title,
              isHome: row.isHome,
              data: (row.documentId === documentId
                ? pinnedSnapshot.snapshotJson
                : row.dataJson) as unknown as CanonicalPuckData,
            }))
          : [
              {
                route: "/",
                title: project?.name ?? "My Website",
                isHome: true,
                data: pinnedSnapshot.snapshotJson as unknown as CanonicalPuckData,
              },
            ];

      await setJobStatus(exportJobId, "RENDERING");
      const compiled = await renderFullStaticSite({
        pages: codegenPages,
        theme: project?.themeJson as Partial<ThemeTokens>,
      });

      await setJobStatus(exportJobId, "PACKAGING");
      const manifest = {
        projectId,
        exportJobId,
        documentId,
        documentVersion,
        pages: compiled.htmlFiles.map((f) => ({
          route: f.route,
          filePath: f.filePath,
          title: f.title,
        })),
        exportedAt: new Date().toISOString(),
        hasUnconfiguredForm: compiled.hasUnconfiguredForm,
      };

      const readme = [
        `# ${project?.name ?? "Exported Static Website"}`,
        "",
        "## Huong dan su dung",
        "1. Giai nen thu muc nay va mo file `index.html` bang trinh duyet (ho tro mo truc tiep file://).",
        "2. Co the deploy truc tiep len GitHub Pages, Vercel, Netlify hoac bat ky static hosting nao.",
        "",
        "## Cau truc thu muc",
        ...compiled.htmlFiles.map((f) => `- \`${f.filePath}\` (${f.route})`),
        "- `css/style.css` (Tailwind CSS & Theme tokens)",
        "- `js/main.js` (Vanilla JS cho cac Flow tuong tac & widgets)",
        "- `export-manifest.json`",
        compiled.hasUnconfiguredForm
          ? "\n> Luu y: Website co Contact Form chua gan endpointUrl, form se hien thong bao khi submit."
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const zipEntries: Array<{ path: string; content: string | Buffer }> = [
        ...compiled.htmlFiles.map((f) => ({
          path: f.filePath,
          content: f.html,
        })),
        { path: "css/style.css", content: compiled.css },
        { path: "js/main.js", content: compiled.js },
        {
          path: "export-manifest.json",
          content: JSON.stringify(manifest, null, 2),
        },
        { path: "README.md", content: readme },
      ];

      const zipBuffer = await packageToZipBuffer(zipEntries);

      const checksum = createHash("sha256").update(zipBuffer).digest("hex");
      const fileKey = `exports/${projectId}/${exportJobId}-v${documentVersion}.zip`;

      await setJobStatus(exportJobId, "UPLOADING");
      await s3Client.send(
        new PutObjectCommand({
          Bucket: s3Bucket,
          Key: fileKey,
          Body: zipBuffer,
          ContentType: "application/zip",
        })
      );

      await setJobStatus(exportJobId, "COMPLETED", {
        fileKey,
        checksum,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
    } catch (error) {
      await setJobStatus(exportJobId, "FAILED", {
        errorMessage:
          error instanceof Error ? error.message : "Unknown export error",
      });
      throw error;
    }
  },
  { connection: redisConnection, concurrency: 2 }
);

worker.on("ready", () => {
  console.log("Export worker ready and listening on queue: export-jobs");
});

worker.on("failed", (job, err) => {
  console.error(`Export job ${job?.id ?? "unknown"} failed:`, err);
});

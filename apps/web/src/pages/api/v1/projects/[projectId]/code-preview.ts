import type { NextApiRequest, NextApiResponse } from "next";
import { and, asc, db, documents, eq, pages, projects } from "@builder/db";
import type { CanonicalPuckData, ThemeTokens } from "@builder/registry";
import { compileProjectBundle } from "@/lib/codegen";
import { getUserFromSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = req.cookies[SESSION_COOKIE_NAME];
  const user = await getUserFromSessionToken(token);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const projectId = String(req.query.projectId ?? "");
  if (!projectId) {
    return res.status(400).json({ error: "Missing projectId" });
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, user.id)));

  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const body = (req.body ?? {}) as {
    activeDocumentId?: string;
    activeData?: CanonicalPuckData;
    activeTheme?: Partial<ThemeTokens>;
  };

  const rows = await db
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

  const codegenPages = rows.map((r) => ({
    route: r.route,
    title: r.title,
    isHome: r.isHome,
    data:
      body.activeDocumentId &&
      body.activeData &&
      r.documentId === body.activeDocumentId
        ? body.activeData
        : (r.dataJson as unknown as CanonicalPuckData),
  }));

  try {
    const bundle = await compileProjectBundle({
      pages: codegenPages,
      theme:
        body.activeTheme ??
        (project.themeJson as Partial<ThemeTokens>),
    });

    return res.status(200).json(bundle);
  } catch (error) {
    console.error("Code preview compilation error:", error);
    return res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Không thể biên dịch mã nguồn",
    });
  }
}

import { redirect } from "next/navigation";
import { db, desc, eq, projects } from "@builder/db";
import { getCurrentUser } from "@/lib/auth";
import {
  CanvaHomeDashboard,
  type ProjectSummary,
} from "@/components/CanvaHomeDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      slug: projects.slug,
      status: projects.status,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .where(eq(projects.ownerId, user.id))
    .orderBy(desc(projects.updatedAt));

  const initialProjects: ProjectSummary[] = rows.map((r) => ({
    ...r,
    updatedAt: r.updatedAt.toISOString(),
  }));

  return (
    <CanvaHomeDashboard user={user} initialProjects={initialProjects} />
  );
}

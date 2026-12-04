import { db } from "./client";
import { hashPassword } from "./password";
import { documents, documentVersions, pages, projects, users } from "./schema";
import { eq } from "drizzle-orm";

async function seed() {
  const demoEmail = "demo@builder.local";
  const demoUsername = "demo";
  let [user] = await db.select().from(users).where(eq(users.email, demoEmail));

  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        username: demoUsername,
        email: demoEmail,
        name: "Demo Creator",
        passwordHash: hashPassword("demo123"),
      })
      .returning();
  } else if (!user.username) {
    [user] = await db
      .update(users)
      .set({
        username: demoUsername,
        passwordHash: hashPassword("demo123"),
      })
      .where(eq(users.id, user.id))
      .returning();
  }

  if (!user) {
    throw new Error("Failed to create or load demo user");
  }

  const existingProjects = await db
    .select()
    .from(projects)
    .where(eq(projects.ownerId, user.id));

  if (existingProjects.length === 0) {
    const [project] = await db
      .insert(projects)
      .values({
        ownerId: user.id,
        name: "Starter Portfolio Site",
        slug: "starter-portfolio",
        status: "draft",
        themeJson: {
          primaryColor: "#2563eb",
          backgroundColor: "#ffffff",
          textColor: "#0f172a",
          fontFamily: "Inter, system-ui, sans-serif",
          borderRadius: "12px",
        },
      })
      .returning();

    if (!project) {
      throw new Error("Failed to create demo project");
    }

    const initialPuckData = {
      root: { props: { title: "Trang chủ" } },
      content: [
        {
          type: "HeroSection",
          props: {
            id: "hero-initial-1",
            headline: "Xây dựng website nhanh bằng AI, tự do chỉnh sửa",
            subheadline:
              "Mô tả ý tưởng của bạn, tinh chỉnh trực quan bằng kéo thả và tải toàn bộ mã nguồn HTML/CSS/JS về máy.",
            ctaText: "Bắt đầu ngay",
            ctaHref: "#contact",
          },
        },
      ],
      zones: {},
    };

    const [doc] = await db
      .insert(documents)
      .values({
        projectId: project.id,
        dataJson: initialPuckData,
        version: 1,
      })
      .returning();

    if (!doc) {
      throw new Error("Failed to create demo document");
    }

    await db.insert(pages).values({
      projectId: project.id,
      documentId: doc.id,
      route: "/",
      title: "Trang chủ",
      isHome: true,
    });

    await db.insert(documentVersions).values({
      documentId: doc.id,
      version: 1,
      snapshotJson: initialPuckData,
      actor: "system",
      note: "Initial starter snapshot",
    });

    console.log("Seeded starter project:", project.id);
  } else {
    console.log("Demo data already exists, skipping seed.");
  }

  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

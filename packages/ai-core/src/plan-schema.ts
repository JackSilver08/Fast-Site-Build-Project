import { z } from "zod";

export const PageOutlineSchema = z.object({
  route: z.string().min(1),
  title: z.string().min(1),
  sections: z
    .array(
      z.object({
        componentType: z.string().min(1),
        purpose: z.string().min(1),
        keyCopyHint: z.string().optional(),
      })
    )
    .min(1),
});

export const WebsitePlanSchema = z.object({
  businessName: z.string().min(1),
  businessGoal: z.string().min(1),
  targetAudience: z.string().min(1),
  designDirection: z.object({
    tone: z.string().min(1),
    primaryColor: z.string().min(1),
    fontFamily: z.string().min(1),
  }),
  sitemap: z.array(PageOutlineSchema).min(1),
  missingInputs: z.array(z.string()).default([]),
});

export type WebsitePlan = z.infer<typeof WebsitePlanSchema>;

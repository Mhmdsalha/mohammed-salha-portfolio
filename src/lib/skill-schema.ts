// The skills manager's rules (D5-4), shared by the dashboard and the server actions.
import { z } from "zod";
import { bi } from "@/lib/project-schema";
import { SKILL_CATEGORIES } from "@/types";

/** The skill tile's abbreviation box is a fixed 48px: five characters overflow it (D-036). */
export const MAX_ABBR_CHARS = 4;

export const skillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, bi("The name is required.", "الاسم مطلوب."))
    .max(40, bi("Use at most 40 characters.", "استخدم 40 حرفًا على الأكثر.")),
  abbr: z
    .string()
    .trim()
    .min(1, bi("The abbreviation is required.", "الاختصار مطلوب."))
    .max(
      MAX_ABBR_CHARS,
      bi(
        `Use at most ${MAX_ABBR_CHARS} characters: it must fit the tile.`,
        `استخدم ${MAX_ABBR_CHARS} أحرف على الأكثر لتتسع في البطاقة.`
      )
    ),
  category: z.enum(SKILL_CATEGORIES, {
    errorMap: () => ({ message: bi("Choose a category.", "اختر تصنيفًا.") })
  })
});

export type SkillInput = z.input<typeof skillSchema>;

// The project form's rules, shared by the dashboard form (errors next to each field) and the
// server actions, which enforce them (D5-2, D-039). Safe to import in the browser.
import { z } from "zod";
import { PROJECT_CATEGORIES, PROJECT_LABELS } from "@/types";

/** An error in both languages: English, then Arabic on its own line (D5-2). */
export const bi = (en: string, ar: string) => `${en}\n${ar}`;

export const MAX_TAGS = 8;
export const MAX_HIGHLIGHTS = 6;
export const MAX_HIGHLIGHT_CHARS = 200;
export const MAX_GALLERY_IMAGES = 20;
export const MAX_PROJECT_SKILLS = 30;

/** Lowercase words joined by single hyphens, as in the project URL. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/** Where uploaded project images live: this Supabase project's public `projects` bucket. */
export function projectImagePrefix(supabaseUrl: string) {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/projects/`;
}

function isHttpUrl(value: string, protocols = ["https:", "http:"]) {
  try {
    const url = new URL(value);
    return protocols.includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** A repository on github.com: `https://github.com/{owner}/{repo}`. */
export function isGithubRepoUrl(value: string) {
  if (!isHttpUrl(value, ["https:"])) return false;
  const url = new URL(value);
  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return false;
  return url.pathname.split("/").filter(Boolean).length >= 2;
}

/**
 * The project schema. Images must be files uploaded to this site's Supabase Storage: an image
 * on another host makes next/image throw and takes the case study down (A7 review of batch 1).
 * Without Supabase (local mock data) any https or site-relative image is accepted.
 */
export function buildProjectSchema(supabaseUrl: string | undefined) {
  const prefix = supabaseUrl ? projectImagePrefix(supabaseUrl) : null;
  const isImageUrl = (value: string) =>
    prefix
      ? value.startsWith(prefix) && isHttpUrl(value, ["https:", "http:"])
      : value.startsWith("/") || isHttpUrl(value, ["https:"]);
  const imageError = bi(
    "Images must be uploaded here, to this site's Storage.",
    "يجب رفع الصور من هنا، إلى تخزين الموقع."
  );

  const text = (max: number) =>
    z
      .string()
      .trim()
      .max(max, bi(`Use at most ${max} characters.`, `استخدم ${max} حرفًا على الأكثر.`));

  const title = (en: string, ar: string) =>
    text(120).min(2, bi(`${en} title is required.`, `العنوان ${ar} مطلوب.`));

  const highlights = z
    .array(text(MAX_HIGHLIGHT_CHARS).min(1, bi("Remove empty highlights.", "احذف النقاط الفارغة.")))
    .max(
      MAX_HIGHLIGHTS,
      bi(`Add at most ${MAX_HIGHLIGHTS} highlights.`, `أضف ${MAX_HIGHLIGHTS} نقاط على الأكثر.`)
    );

  return z
    .object({
      title_en: title("English", "الإنجليزي"),
      title_ar: title("Arabic", "العربي"),
      slug: z
        .string()
        .trim()
        .min(2, bi("The slug is required.", "الرابط المختصر مطلوب."))
        .max(80, bi("Use at most 80 characters.", "استخدم 80 حرفًا على الأكثر."))
        .regex(
          SLUG_PATTERN,
          bi(
            "Use lowercase English letters, numbers and single hyphens.",
            "استخدم حروفًا إنجليزية صغيرة وأرقامًا وشرطات مفردة."
          )
        ),
      category: z.enum(PROJECT_CATEGORIES, {
        errorMap: () => ({ message: bi("Choose a category.", "اختر تصنيفًا.") })
      }),
      label: z.union([z.enum(PROJECT_LABELS), z.literal("")]),
      description_en: text(2000),
      description_ar: text(2000),
      highlights_en: highlights,
      highlights_ar: highlights,
      live_url: z
        .string()
        .trim()
        .refine((value) => value === "" || isHttpUrl(value), {
          message: bi("Enter a full http(s) link.", "أدخل رابطًا كاملًا يبدأ بـ http(s).")
        }),
      github_url: z
        .string()
        .trim()
        .refine((value) => value === "" || isGithubRepoUrl(value), {
          message: bi(
            "Enter a repository link: https://github.com/owner/repo.",
            "أدخل رابط مستودع: https://github.com/owner/repo."
          )
        }),
      tags: z
        .array(text(40).min(1))
        .max(MAX_TAGS, bi(`Add at most ${MAX_TAGS} tags.`, `أضف ${MAX_TAGS} وسوم على الأكثر.`)),
      thumbnail_url: z.string().refine((value) => value === "" || isImageUrl(value), {
        message: imageError
      }),
      images: z
        .array(z.string().refine(isImageUrl, { message: imageError }))
        .max(
          MAX_GALLERY_IMAGES,
          bi(
            `Keep at most ${MAX_GALLERY_IMAGES} gallery images.`,
            `أبقِ ${MAX_GALLERY_IMAGES} صورة على الأكثر في المعرض.`
          )
        ),
      skill_ids: z.array(z.string().min(1)).max(MAX_PROJECT_SKILLS),
      featured: z.boolean(),
      published: z.boolean()
    })
    .superRefine((value, ctx) => {
      // The public site only shows projects with a repository (D-004, migration 0002's policy),
      // so a project cannot be published without one. A draft may wait for it (Lamsa, Lolo).
      if (value.published && !value.github_url) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["github_url"],
          message: bi(
            "A published project needs its GitHub link.",
            "المشروع المنشور يحتاج رابط GitHub."
          )
        });
      }
      if (new Set(value.images).size !== value.images.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["images"],
          message: bi("An image is in the gallery twice.", "صورة مكررة في المعرض.")
        });
      }
    });
}

export type ProjectInput = z.input<ReturnType<typeof buildProjectSchema>>;
export type ProjectData = z.output<ReturnType<typeof buildProjectSchema>>;

/** The form's starting values for a project, or for a new one. */
export function projectFormDefaults(
  project?: {
    title_en: string;
    title_ar: string;
    slug: string;
    category: ProjectData["category"];
    label: string | null;
    description_en: string | null;
    description_ar: string | null;
    highlights_en: string[];
    highlights_ar: string[];
    live_url: string | null;
    github_url: string | null;
    tags: string[];
    thumbnail_url: string | null;
    images: string[];
    featured: boolean;
    published: boolean;
  },
  skillIds: string[] = []
): ProjectInput {
  return {
    title_en: project?.title_en ?? "",
    title_ar: project?.title_ar ?? "",
    slug: project?.slug ?? "",
    category: project?.category ?? "webapp",
    label: (project?.label ?? "") as ProjectInput["label"],
    description_en: project?.description_en ?? "",
    description_ar: project?.description_ar ?? "",
    highlights_en: project?.highlights_en ?? [],
    highlights_ar: project?.highlights_ar ?? [],
    live_url: project?.live_url ?? "",
    github_url: project?.github_url ?? "",
    tags: project?.tags ?? [],
    thumbnail_url: project?.thumbnail_url ?? "",
    images: project?.images.filter((url) => url !== project.thumbnail_url) ?? [],
    skill_ids: skillIds,
    featured: project?.featured ?? false,
    published: project?.published ?? true
  };
}

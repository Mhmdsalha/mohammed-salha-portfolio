"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireAdmin } from "@/lib/auth/guard";
import { PROJECTS_BUCKET, removeDroppedFiles, removeProjectFiles } from "@/lib/images/cleanup";
import { ImageRejected, toSafeWebp } from "@/lib/images/process";
import { MAX_FILES_PER_UPLOAD, MAX_UPLOAD_BYTES } from "@/lib/images/rules";
import { bi, buildProjectSchema, type ProjectData } from "@/lib/project-schema";
import { createAdminClient } from "@/lib/supabase/admin";

const storageBucket = PROJECTS_BUCKET;

/**
 * After any project change: the public pages (home, project pages, sitemap) and skills, through
 * their cache tags (D1-4, D-029), plus the dashboard lists.
 */
function revalidateProjects() {
  revalidateTag(CACHE_TAGS.projects);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/projects");
}

async function ensureProjectsBucket() {
  const supabase = createAdminClient();
  const { data, error } = await supabase.storage.listBuckets();

  if (error) {
    throw error;
  }

  const exists = data.some((bucket) => bucket.name === storageBucket);
  if (!exists) {
    // Only what toSafeWebp produces (D1-3). The existing production bucket keeps its settings;
    // L-1 reviews its policies.
    const { error: createError } = await supabase.storage.createBucket(storageBucket, {
      public: true,
      fileSizeLimit: MAX_UPLOAD_BYTES,
      allowedMimeTypes: ["image/webp"]
    });

    if (createError) {
      throw createError;
    }
  }
}

/**
 * Stores an already checked and re-encoded image under a random name (D1-3, D-030): the name
 * reveals nothing and cannot be guessed, and `upsert: false` means an upload can never replace
 * an existing file.
 */
async function storeWebp(webp: Buffer, slug: string, prefix: string) {
  const supabase = createAdminClient();
  const path = `projects/${slug}/${prefix}-${crypto.randomUUID()}.webp`;

  const { error } = await supabase.storage.from(storageBucket).upload(path, webp, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false
  });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from(storageBucket).getPublicUrl(path);
  return { path, url: data.publicUrl };
}

export async function uploadProjectImages(formData: FormData) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const slug = String(formData.get("slug") ?? "");

  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return { success: false, message: "Save a valid slug before uploading images." };
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { success: false, message: "Missing Supabase credentials." };
  }

  const thumbnail = formData.get("thumbnail");
  const coverFile = thumbnail instanceof File && thumbnail.size > 0 ? thumbnail : null;
  const imageFiles = formData
    .getAll("images")
    .filter((value): value is File => value instanceof File && value.size > 0);

  if ((coverFile ? 1 : 0) + imageFiles.length > MAX_FILES_PER_UPLOAD) {
    return { success: false, message: `Upload at most ${MAX_FILES_PER_UPLOAD} images at a time.` };
  }

  // Check and convert every file before storing any, so one bad file uploads nothing.
  let cover: Buffer | null;
  let gallery: Buffer[];
  try {
    cover = coverFile ? await toSafeWebp(coverFile) : null;
    gallery = [];
    for (const file of imageFiles) gallery.push(await toSafeWebp(file));
  } catch (error) {
    if (error instanceof ImageRejected) return { success: false, message: error.message };
    throw error;
  }

  try {
    await ensureProjectsBucket();
  } catch (error) {
    console.error("uploadProjectImages: storage bucket check failed", error);
    return { success: false, message: "Image upload failed. Please try again." };
  }

  // Store all, then keep all or none: if one upload fails, remove the ones that succeeded, so
  // a failed request leaves no orphan files (A7 review).
  const jobs = [
    ...(cover ? [{ webp: cover, prefix: "cover" }] : []),
    ...gallery.map((webp, index) => ({ webp, prefix: `gallery-${index + 1}` }))
  ];
  const results = await Promise.allSettled(
    jobs.map((job) => storeWebp(job.webp, slug, job.prefix))
  );
  const failed = results.filter((result) => result.status === "rejected");
  if (failed.length > 0) {
    const stored = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value.path] : []
    );
    if (stored.length > 0) {
      const { error } = await createAdminClient().storage.from(storageBucket).remove(stored);
      if (error)
        console.error("uploadProjectImages: could not remove partial upload", stored, error);
    }
    console.error("uploadProjectImages: storage upload failed", failed);
    return { success: false, message: "Image upload failed. Please try again." };
  }

  const urls = results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value.url] : []
  );
  return {
    success: true,
    message: "Images uploaded.",
    thumbnailUrl: cover ? urls[0]! : null,
    imageUrls: cover ? urls.slice(1) : urls
  };
}

export type ActionResult = {
  success: boolean;
  message: string;
  /** Errors by field name, each in English then Arabic (D5-2). */
  fieldErrors?: Record<string, string[]>;
  /** Saved, but a later step failed: the form stays and shows a warning (A7 review). */
  warning?: true;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hasAdminEnv = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

function parseProject(data: unknown) {
  const parsed = buildProjectSchema(process.env.NEXT_PUBLIC_SUPABASE_URL).safeParse(data);
  if (parsed.success) return { data: parsed.data } as const;
  return {
    failure: {
      success: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>
    } satisfies ActionResult
  } as const;
}

/** The row columns of a parsed project; the cover is never repeated in the gallery. */
function toRow(data: ProjectData) {
  return {
    title_en: data.title_en,
    title_ar: data.title_ar,
    slug: data.slug,
    category: data.category,
    label: data.label || null,
    description_en: data.description_en || null,
    description_ar: data.description_ar || null,
    highlights_en: data.highlights_en,
    highlights_ar: data.highlights_ar,
    live_url: data.live_url || null,
    github_url: data.github_url || null,
    tags: data.tags,
    thumbnail_url: data.thumbnail_url || null,
    images: data.images.filter((url) => url !== data.thumbnail_url),
    featured: data.featured,
    published: data.published
  };
}

function writeFailure(error: { code?: string; message: string }, where: string): ActionResult {
  if (error.code === "23505") {
    return {
      success: false,
      message: "Please check the highlighted fields.",
      fieldErrors: {
        slug: [bi("Another project already uses this slug.", "مشروع آخر يستخدم هذا الرابط.")]
      }
    };
  }
  console.error(`${where}: database write failed`, error);
  return { success: false, message: "Saving failed. Please try again." };
}

/** The next position at the end of a list (`order_num`, or `featured_order` among featured). */
async function nextPosition(column: "order_num" | "featured_order") {
  const query = createAdminClient()
    .from("projects")
    .select(column)
    .order(column, { ascending: false, nullsFirst: false })
    .limit(1);
  const { data, error } = await (column === "featured_order"
    ? query.not("featured_order", "is", null)
    : query);
  if (error) throw error;
  const top = data[0] as { order_num?: number; featured_order?: number | null } | undefined;
  return (top?.[column] ?? 0) + 1;
}

/**
 * Makes the project's skills exactly `skillIds`: removes the others first, then adds the
 * missing ones, so a skill that stays is never briefly unlinked (D5-2).
 */
async function syncProjectSkills(projectId: string, skillIds: string[]) {
  const supabase = createAdminClient();
  const ids = [...new Set(skillIds)];
  let removal = supabase.from("project_skills").delete().eq("project_id", projectId);
  if (ids.length > 0) removal = removal.not("skill_id", "in", `(${ids.join(",")})`);
  const { error: removeError } = await removal;
  if (removeError) throw removeError;
  if (ids.length === 0) return;

  const { error } = await supabase.from("project_skills").upsert(
    ids.map((skill_id) => ({ project_id: projectId, skill_id })),
    { onConflict: "project_id,skill_id", ignoreDuplicates: true }
  );
  if (error) throw error;
}

const badSkills = (ids: string[]) => ids.some((id) => !UUID.test(id));
const SKILLS_ERROR: ActionResult = {
  success: false,
  message: "Please check the highlighted fields.",
  fieldErrors: { skill_ids: [bi("Choose skills from the list.", "اختر المهارات من القائمة.")] }
};

export async function createProject(data: unknown): Promise<ActionResult & { id?: string }> {
  const denied = await requireAdmin();
  if (denied) return denied;

  const parsed = parseProject(data);
  if (parsed.failure) return parsed.failure;

  if (!hasAdminEnv()) {
    return {
      success: true,
      message: "Project validated locally. Add Supabase credentials to persist it."
    };
  }
  if (badSkills(parsed.data.skill_ids)) return SKILLS_ERROR;

  // New projects go to the end of the archive, and of the carousel when featured (D5-1).
  let positions: { order_num: number; featured_order: number | null };
  try {
    positions = {
      order_num: await nextPosition("order_num"),
      featured_order: parsed.data.featured ? await nextPosition("featured_order") : null
    };
  } catch (error) {
    console.error("createProject: could not read the current order", error);
    return { success: false, message: "Saving failed. Please try again." };
  }

  const { data: row, error } = await createAdminClient()
    .from("projects")
    .insert({ ...toRow(parsed.data), ...positions })
    .select("id")
    .single();
  if (error) return writeFailure(error, "createProject");

  revalidateProjects();
  try {
    await syncProjectSkills(row.id, parsed.data.skill_ids);
  } catch (skillsError) {
    console.error("createProject: project saved, skills not linked", skillsError);
    return {
      success: true,
      warning: true,
      id: row.id,
      message: "Project created, but its skills could not be linked. Save again."
    };
  }
  return { success: true, id: row.id, message: "Project created." };
}

export async function updateProject(id: string, data: unknown): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  const parsed = parseProject(data);
  if (parsed.failure) return parsed.failure;

  if (typeof id !== "string") return { success: false, message: "Project not found." };
  if (id.startsWith("mock-") || !hasAdminEnv()) {
    return {
      success: true,
      message: "Project validated locally. Add Supabase credentials and a real row to persist it."
    };
  }
  if (!UUID.test(id)) return { success: false, message: "Project not found." };
  if (badSkills(parsed.data.skill_ids)) return SKILLS_ERROR;

  const supabase = createAdminClient();
  const { data: before, error: readError } = await supabase
    .from("projects")
    .select("thumbnail_url,images,featured_order")
    .eq("id", id)
    .maybeSingle();
  if (readError) return writeFailure(readError, "updateProject");
  if (!before) return { success: false, message: "Project not found." };

  const row = toRow(parsed.data);
  let featured_order: number | null = null;
  try {
    if (row.featured)
      featured_order = before.featured_order ?? (await nextPosition("featured_order"));
  } catch (error) {
    console.error("updateProject: could not read the carousel order", error);
    return { success: false, message: "Saving failed. Please try again." };
  }

  const { error } = await supabase
    .from("projects")
    .update({ ...row, featured_order })
    .eq("id", id);
  if (error) return writeFailure(error, "updateProject");

  revalidateProjects();
  try {
    await syncProjectSkills(id, parsed.data.skill_ids);
  } catch (skillsError) {
    console.error("updateProject: project saved, skills not updated", skillsError);
    return {
      success: true,
      warning: true,
      message: "Project saved, but its skills could not be updated. Save again."
    };
  }

  // Images removed in the form leave Storage too, unless another project uses them (D5-3).
  try {
    await removeDroppedFiles(supabase, before, row, process.env.NEXT_PUBLIC_SUPABASE_URL!);
  } catch (cleanupError) {
    console.error("updateProject: saved, removed images left in Storage", cleanupError);
  }
  return { success: true, message: "Project saved." };
}

/**
 * Turns `published` or `featured` on or off from the projects table (D5-1). A project needs a
 * GitHub link to be published (migration 0002's policy); featuring one puts it at the end of
 * the carousel, and un-featuring clears its place.
 */
export async function setProjectFlag(
  id: string,
  flag: "published" | "featured",
  value: boolean
): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (
    typeof id !== "string" ||
    (flag !== "published" && flag !== "featured") ||
    typeof value !== "boolean"
  ) {
    return { success: false, message: "Unknown change." };
  }
  if (id.startsWith("mock-") || !hasAdminEnv()) {
    return { success: true, message: "Change simulated locally." };
  }
  if (!UUID.test(id)) return { success: false, message: "Project not found." };

  const supabase = createAdminClient();
  const { data: project, error: readError } = await supabase
    .from("projects")
    .select("github_url,featured_order")
    .eq("id", id)
    .maybeSingle();
  if (readError) return writeFailure(readError, "setProjectFlag");
  if (!project) return { success: false, message: "Project not found." };

  let change: { published: boolean } | { featured: boolean; featured_order: number | null };
  if (flag === "published") {
    if (value && !project.github_url) {
      return { success: false, message: "Add the project's GitHub link before publishing it." };
    }
    change = { published: value };
  } else {
    try {
      change = {
        featured: value,
        featured_order: value
          ? (project.featured_order ?? (await nextPosition("featured_order")))
          : null
      };
    } catch (error) {
      console.error("setProjectFlag: could not read the carousel order", error);
      return { success: false, message: "Saving failed. Please try again." };
    }
  }

  const { error } = await supabase.from("projects").update(change).eq("id", id);
  if (error) return writeFailure(error, "setProjectFlag");

  revalidateProjects();
  return {
    success: true,
    message:
      flag === "published"
        ? value
          ? "Project published."
          : "Project hidden."
        : value
          ? "Added to the featured carousel."
          : "Removed from the featured carousel."
  };
}

/**
 * Saves a new order from the projects table (D5-1): the archive (`order_num`) or the featured
 * carousel (`featured_order`, featured projects only). Positions are 1, 2, 3… in list order.
 */
export async function reorderProjects(
  list: "archive" | "featured",
  ids: string[]
): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (
    (list !== "archive" && list !== "featured") ||
    !Array.isArray(ids) ||
    ids.length > 500 ||
    new Set(ids).size !== ids.length
  ) {
    return { success: false, message: "The new order is not valid." };
  }
  if (ids.some((id) => typeof id !== "string")) {
    return { success: false, message: "The new order is not valid." };
  }
  if (!hasAdminEnv() || ids.some((id) => id.startsWith("mock-"))) {
    return { success: true, message: "Order simulated locally." };
  }
  if (ids.some((id) => !UUID.test(id))) {
    return { success: false, message: "The new order is not valid." };
  }

  const supabase = createAdminClient();
  const results = await Promise.all(
    ids.map((id, index) => {
      const update = supabase
        .from("projects")
        .update(list === "archive" ? { order_num: index + 1 } : { featured_order: index + 1 })
        .eq("id", id);
      return list === "featured" ? update.eq("featured", true) : update;
    })
  );
  const failed = results.find((result) => result.error);

  revalidateProjects();
  if (failed?.error) return writeFailure(failed.error, "reorderProjects");
  return { success: true, message: "Order saved." };
}

export async function deleteProject(id: string) {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (typeof id !== "string") return { success: false, message: "Project not found." };

  if (id.startsWith("mock-")) {
    return {
      success: true,
      message: "Mock project ignored. Add real Supabase data to delete persisted rows."
    };
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      success: true,
      message: "Delete simulated locally. Add Supabase credentials to persist it."
    };
  }

  const supabase = createAdminClient();
  const { data: project, error: readError } = await supabase
    .from("projects")
    .select("slug,thumbnail_url,images")
    .eq("id", id)
    .maybeSingle();

  if (readError) {
    return { success: false, message: readError.message };
  }
  if (!project) {
    return { success: false, message: "Project not found." };
  }

  // The row first: it is the source of truth. If this fails, no file is touched.
  const { error } = await supabase.from("projects").delete().eq("id", id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidateProjects();

  // Then its images, so no orphan files stay in Storage (D1-5, D-031).
  try {
    await removeProjectFiles(supabase, project, process.env.NEXT_PUBLIC_SUPABASE_URL);
  } catch (cleanupError) {
    console.error(
      "deleteProject: project deleted, Storage clean-up failed",
      project.slug,
      cleanupError
    );
    return {
      success: true,
      message: "Project deleted, but some of its images could not be removed from Storage."
    };
  }

  return { success: true, message: "Project deleted." };
}

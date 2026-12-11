"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/actions/projects";
import { requireAdmin } from "@/lib/auth/guard";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { bi } from "@/lib/project-schema";
import { skillSchema } from "@/lib/skill-schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types";

// The skills manager (D5-4). Every change revalidates the "skills" tag, so the public skills
// tabs show it on the next request (R7).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hasAdminEnv = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const SIMULATED: ActionResult = {
  success: true,
  message: "Change simulated locally. Add Supabase credentials to persist it."
};
const FAILED: ActionResult = { success: false, message: "Saving failed. Please try again." };

function revalidateSkills() {
  revalidateTag(CACHE_TAGS.skills);
  revalidatePath("/dashboard/skills");
}

function parseSkill(data: unknown) {
  const parsed = skillSchema.safeParse(data);
  if (parsed.success) return { data: parsed.data } as const;
  return {
    failure: {
      success: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>
    } satisfies ActionResult
  } as const;
}

function writeFailure(error: { code?: string; message: string }, where: string): ActionResult {
  if (error.code === "23505") {
    return {
      success: false,
      message: "Please check the highlighted fields.",
      fieldErrors: { name: [bi("A skill with this name exists.", "توجد مهارة بهذا الاسم.")] }
    };
  }
  console.error(`${where}: database write failed`, error);
  return FAILED;
}

/** The position after the last skill of a category. */
async function nextPosition(category: SkillCategory) {
  const { data, error } = await createAdminClient()
    .from("skills")
    .select("order_num")
    .eq("category", category)
    .order("order_num", { ascending: false })
    .limit(1);
  if (error) throw error;
  return (data[0]?.order_num ?? 0) + 1;
}

export async function createSkill(data: unknown): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  const parsed = parseSkill(data);
  if (parsed.failure) return parsed.failure;
  if (!hasAdminEnv()) return SIMULATED;

  let order_num: number;
  try {
    order_num = await nextPosition(parsed.data.category);
  } catch (error) {
    console.error("createSkill: could not read the order", error);
    return FAILED;
  }

  const { error } = await createAdminClient()
    .from("skills")
    .insert({ ...parsed.data, order_num });
  if (error) return writeFailure(error, "createSkill");

  revalidateSkills();
  return { success: true, message: "Skill added." };
}

export async function updateSkill(id: string, data: unknown): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  const parsed = parseSkill(data);
  if (parsed.failure) return parsed.failure;
  if (typeof id !== "string") return { success: false, message: "Skill not found." };
  if (!hasAdminEnv() || id.startsWith("mock-")) return SIMULATED;
  if (!UUID.test(id)) return { success: false, message: "Skill not found." };

  const supabase = createAdminClient();
  const { data: before, error: readError } = await supabase
    .from("skills")
    .select("category")
    .eq("id", id)
    .maybeSingle();
  if (readError) return writeFailure(readError, "updateSkill");
  if (!before) return { success: false, message: "Skill not found." };

  // A skill moved to another category goes to the end of it.
  let order: { order_num?: number } = {};
  if (before.category !== parsed.data.category) {
    try {
      order = { order_num: await nextPosition(parsed.data.category) };
    } catch (error) {
      console.error("updateSkill: could not read the order", error);
      return FAILED;
    }
  }

  const { error } = await supabase
    .from("skills")
    .update({ ...parsed.data, ...order })
    .eq("id", id);
  if (error) return writeFailure(error, "updateSkill");

  revalidateSkills();
  return { success: true, message: "Skill saved." };
}

/** Deletes a skill; its project links go with it (`on delete cascade`, migration 0002). */
export async function deleteSkill(id: string): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (typeof id !== "string") return { success: false, message: "Skill not found." };
  if (!hasAdminEnv() || id.startsWith("mock-")) return SIMULATED;
  if (!UUID.test(id)) return { success: false, message: "Skill not found." };

  const { error } = await createAdminClient().from("skills").delete().eq("id", id);
  if (error) return writeFailure(error, "deleteSkill");

  revalidateSkills();
  return { success: true, message: "Skill deleted." };
}

/** Saves a category's new order: positions 1, 2, 3… in list order. */
export async function reorderSkills(category: string, ids: string[]): Promise<ActionResult> {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (
    !SKILL_CATEGORIES.includes(category as SkillCategory) ||
    !Array.isArray(ids) ||
    ids.length > 200 ||
    new Set(ids).size !== ids.length
  ) {
    return { success: false, message: "The new order is not valid." };
  }
  if (ids.some((id) => typeof id !== "string")) {
    return { success: false, message: "The new order is not valid." };
  }
  if (!hasAdminEnv() || ids.some((id) => id.startsWith("mock-"))) return SIMULATED;
  if (ids.some((id) => !UUID.test(id))) {
    return { success: false, message: "The new order is not valid." };
  }

  const supabase = createAdminClient();
  const results = await Promise.all(
    ids.map((id, index) =>
      supabase
        .from("skills")
        .update({ order_num: index + 1 })
        .eq("id", id)
        .eq("category", category)
    )
  );
  const failed = results.find((result) => result.error);

  revalidateSkills();
  if (failed?.error) return writeFailure(failed.error, "reorderSkills");
  return { success: true, message: "Order saved." };
}

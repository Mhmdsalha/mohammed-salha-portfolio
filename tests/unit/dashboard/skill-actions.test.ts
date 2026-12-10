// D5-4: the skills manager's server actions against a fake Supabase.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { eqValue, fakeSupabase, type Respond } from "../data/fake-supabase";

const state = vi.hoisted(() => ({ respond: (() => undefined) as Respond, revalidateTag: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: state.revalidateTag }));
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => null }));

let fake = fakeSupabase((query) => state.respond(query));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => fake.client }));

const { createSkill, updateSkill, deleteSkill, reorderSkills } = await import("@/actions/skills");

const ID = "11111111-1111-4111-8111-111111111111";
const find = (op: string) => fake.queries.filter((query) => query.op === op);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  fake = fakeSupabase((query) => state.respond(query));
  state.respond = () => undefined;
  state.revalidateTag.mockReset();
});

describe("skills manager actions", () => {
  it("adds a skill at the end of its category and revalidates the skills tabs", async () => {
    state.respond = (query) => (query.op === "select" ? { data: [{ order_num: 4 }] } : undefined);
    expect(await createSkill({ name: " Docker ", abbr: "Dk", category: "infra" })).toMatchObject({
      success: true
    });
    expect(find("insert")[0]!.payload).toEqual({
      name: "Docker",
      abbr: "Dk",
      category: "infra",
      order_num: 5
    });
    expect(state.revalidateTag).toHaveBeenCalledWith("skills");
  });

  it("limits the abbreviation to four characters (it must fit the tile)", async () => {
    const result = await createSkill({ name: "Kubernetes", abbr: "K8sXX", category: "infra" });
    expect(result.fieldErrors?.abbr?.[0]).toContain("at most 4");
    expect(fake.queries).toHaveLength(0);
  });

  it("explains a name that is taken", async () => {
    state.respond = (query) =>
      query.op === "insert" ? { error: { code: "23505", message: "dup" } } : { data: [] };
    const result = await createSkill({ name: "React", abbr: "Re", category: "frontend" });
    expect(result.fieldErrors?.name?.[0]).toContain("A skill with this name exists.");
  });

  it("moves a skill to the end of its new category", async () => {
    state.respond = (query) => {
      if (query.single) return { data: { category: "frontend" } };
      if (query.op === "select") return { data: [{ order_num: 2 }] };
      return undefined;
    };
    await updateSkill(ID, { name: "Claude", abbr: "Cl", category: "ai" });
    expect(find("update")[0]!.payload).toEqual({
      name: "Claude",
      abbr: "Cl",
      category: "ai",
      order_num: 3
    });
  });

  it("keeps the place of a skill that stays in its category", async () => {
    state.respond = (query) => (query.single ? { data: { category: "ai" } } : undefined);
    await updateSkill(ID, { name: "Claude", abbr: "Cl", category: "ai" });
    expect(find("update")[0]!.payload).toEqual({ name: "Claude", abbr: "Cl", category: "ai" });
  });

  it("deletes by id and revalidates", async () => {
    expect(await deleteSkill(ID)).toMatchObject({ success: true });
    expect(eqValue(find("delete")[0]!, "id")).toBe(ID);
    expect(state.revalidateTag).toHaveBeenCalledWith("skills");
  });

  it("reorders within one category only, and refuses bad input", async () => {
    const OTHER = "22222222-2222-4222-8222-222222222222";
    await reorderSkills("ai", [OTHER, ID]);
    expect(
      find("update").map((query) => [eqValue(query, "id"), eqValue(query, "category")])
    ).toEqual([
      [OTHER, "ai"],
      [ID, "ai"]
    ]);

    fake.queries.length = 0;
    expect(await reorderSkills("music", [ID])).toMatchObject({ success: false });
    expect(await reorderSkills("ai", [ID, ID])).toMatchObject({ success: false });
    expect(await reorderSkills("ai", ["x"])).toMatchObject({ success: false });
    expect(fake.queries).toHaveLength(0);
  });
});

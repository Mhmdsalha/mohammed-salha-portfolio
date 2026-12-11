// D5-1 and D5-2 server actions against a fake Supabase: positions, the GitHub rule, skill
// links, image clean-up on edit, and reordering.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { eqValue, fakeSupabase, type Query, type Respond } from "../data/fake-supabase";

const state = vi.hoisted(() => ({ respond: (() => undefined) as Respond, removed: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => null }));
vi.mock("@/lib/images/cleanup", async (original) => ({
  ...(await original<typeof import("@/lib/images/cleanup")>()),
  removeDroppedFiles: async (...args: unknown[]) => state.removed(...args)
}));

let fake = fakeSupabase((query) => state.respond(query));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => fake.client }));

const { createProject, updateProject, setProjectFlag, reorderProjects } =
  await import("@/actions/projects");

const SUPABASE = "https://abc.supabase.co";
const ID = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f";
const SKILL_A = "11111111-1111-4111-8111-111111111111";
const SKILL_B = "22222222-2222-4222-8222-222222222222";
const image = (name: string) =>
  `${SUPABASE}/storage/v1/object/public/projects/projects/arzaq/${name}`;

const project = {
  title_en: "Arzaq",
  title_ar: "أرزاق",
  slug: "arzaq-marketplace",
  category: "webapp",
  label: "training",
  description_en: "",
  description_ar: "",
  highlights_en: ["Fast"],
  highlights_ar: ["سريع"],
  live_url: "",
  github_url: "https://github.com/Mhmdsalha/arzaq",
  tags: [],
  thumbnail_url: image("cover.webp"),
  images: [image("one.webp")],
  skill_ids: [SKILL_A, SKILL_B],
  featured: true,
  published: true
};

const find = (op: Query["op"], table = "projects") =>
  fake.queries.filter((query) => query.table === table && query.op === op);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  fake = fakeSupabase((query) => state.respond(query));
  state.removed.mockReset();
  state.respond = () => undefined;
});

describe("createProject", () => {
  it("adds the project at the end of the archive and of the carousel, with its skills", async () => {
    state.respond = (query) => {
      if (query.op === "select" && query.columns === "order_num")
        return { data: [{ order_num: 7 }] };
      if (query.op === "select" && query.columns === "featured_order") {
        return { data: [{ featured_order: 3 }] };
      }
      if (query.op === "insert") return { data: { id: ID } };
      return undefined;
    };

    expect(await createProject(project)).toEqual({
      success: true,
      id: ID,
      message: "Project created."
    });
    expect(find("insert")[0]!.payload).toMatchObject({
      order_num: 8,
      featured_order: 4,
      label: "training",
      highlights_ar: ["سريع"],
      thumbnail_url: image("cover.webp"),
      images: [image("one.webp")]
    });
    expect(find("upsert", "project_skills")[0]!.payload).toEqual([
      { project_id: ID, skill_id: SKILL_A },
      { project_id: ID, skill_id: SKILL_B }
    ]);
  });

  it("explains a slug another project uses, next to the slug", async () => {
    state.respond = (query) =>
      query.op === "insert" ? { error: { code: "23505", message: "duplicate key" } } : undefined;

    const result = await createProject(project);
    expect(result.success).toBe(false);
    expect(result.fieldErrors?.slug?.[0]).toContain("Another project already uses this slug.");
  });

  it("returns field errors and writes nothing for an invalid project", async () => {
    const result = await createProject({ ...project, github_url: "", title_ar: "" });
    expect(result.success).toBe(false);
    expect(Object.keys(result.fieldErrors ?? {})).toEqual(
      expect.arrayContaining(["github_url", "title_ar"])
    );
    expect(fake.queries).toHaveLength(0);
  });

  it("refuses skill ids that are not UUIDs, before any query", async () => {
    const result = await createProject({ ...project, skill_ids: ["1) or (1=1"] });
    expect(result.fieldErrors?.skill_ids).toBeDefined();
    expect(fake.queries).toHaveLength(0);
  });
});

describe("updateProject", () => {
  it("keeps the carousel place, syncs the skills and removes dropped images", async () => {
    const before = {
      thumbnail_url: image("old-cover.webp"),
      images: [image("one.webp"), image("gone.webp")],
      featured_order: 2
    };
    state.respond = (query) =>
      query.op === "select" && query.single ? { data: before } : undefined;

    expect(await updateProject(ID, { ...project, skill_ids: [SKILL_A] })).toEqual({
      success: true,
      message: "Project saved."
    });
    expect(find("update")[0]!.payload).toMatchObject({ featured_order: 2, featured: true });

    const removal = find("delete", "project_skills")[0]!;
    expect(eqValue(removal, "project_id")).toBe(ID);
    expect(removal.filters).toContainEqual(["not", "skill_id", "in", `(${SKILL_A})`]);

    expect(state.removed).toHaveBeenCalledOnce();
    const [, previous, after] = state.removed.mock.calls[0]!;
    expect(previous).toEqual(before);
    expect(after).toMatchObject({
      thumbnail_url: image("cover.webp"),
      images: [image("one.webp")]
    });
  });

  it("clears the carousel place when the project is no longer featured", async () => {
    state.respond = (query) =>
      query.op === "select" && query.single
        ? { data: { thumbnail_url: null, images: [], featured_order: 2 } }
        : undefined;
    await updateProject(ID, { ...project, featured: false });
    expect(find("update")[0]!.payload).toMatchObject({ featured: false, featured_order: null });
  });

  it("does not touch Storage or skills when the row update fails", async () => {
    state.respond = (query) => {
      if (query.op === "select" && query.single) {
        return { data: { thumbnail_url: null, images: [], featured_order: null } };
      }
      if (query.op === "update") return { error: { message: "boom" } };
      return undefined;
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await updateProject(ID, project)).toEqual({
      success: false,
      message: "Saving failed. Please try again."
    });
    expect(find("delete", "project_skills")).toHaveLength(0);
    expect(state.removed).not.toHaveBeenCalled();
  });
});

describe("partial failures and bad input", () => {
  it("warns, instead of plain success, when the project saved but its skills did not", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.respond = (query) => {
      if (query.op === "select" && query.single) {
        return { data: { thumbnail_url: null, images: [], featured_order: 1 } };
      }
      if (query.table === "project_skills") return { error: { message: "down" } };
      return undefined;
    };
    expect(await updateProject(ID, project)).toMatchObject({ success: true, warning: true });
  });

  it("refuses ids that are not strings without throwing", async () => {
    const bad = { toString: () => "x" } as unknown as string;
    expect(await updateProject(bad, project)).toMatchObject({ success: false });
    expect(await setProjectFlag(bad, "published", true)).toMatchObject({ success: false });
    expect(await reorderProjects("archive", [bad])).toMatchObject({ success: false });
    expect(fake.queries).toHaveLength(0);
  });
});

describe("setProjectFlag", () => {
  it("refuses to publish a project without a GitHub link", async () => {
    state.respond = (query) =>
      query.single ? { data: { github_url: null, featured_order: null } } : undefined;
    expect(await setProjectFlag(ID, "published", true)).toEqual({
      success: false,
      message: "Add the project's GitHub link before publishing it."
    });
    expect(find("update")).toHaveLength(0);
  });

  it("puts a newly featured project at the end of the carousel", async () => {
    state.respond = (query) => {
      if (query.single)
        return { data: { github_url: "https://github.com/a/b", featured_order: null } };
      if (query.columns === "featured_order") return { data: [{ featured_order: 5 }] };
      return undefined;
    };
    expect(await setProjectFlag(ID, "featured", true)).toMatchObject({ success: true });
    expect(find("update")[0]!.payload).toEqual({ featured: true, featured_order: 6 });
  });

  it("refuses an unknown flag", async () => {
    expect(await setProjectFlag(ID, "slug" as "published", true)).toMatchObject({ success: false });
    expect(fake.queries).toHaveLength(0);
  });
});

describe("reorderProjects", () => {
  const OTHER = "7a1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f";

  it("writes positions 1, 2… in list order", async () => {
    expect(await reorderProjects("archive", [OTHER, ID])).toMatchObject({ success: true });
    expect(find("update").map((query) => [eqValue(query, "id"), query.payload])).toEqual([
      [OTHER, { order_num: 1 }],
      [ID, { order_num: 2 }]
    ]);
  });

  it("orders the carousel among featured projects only", async () => {
    await reorderProjects("featured", [ID]);
    const [query] = find("update");
    expect(query!.payload).toEqual({ featured_order: 1 });
    expect(eqValue(query!, "featured")).toBe(true);
  });

  it("refuses duplicates, bad ids and unknown lists", async () => {
    for (const [list, ids] of [
      ["archive", [ID, ID]],
      ["archive", ["not-a-uuid"]],
      ["sideways", [ID]]
    ] as const) {
      expect(await reorderProjects(list as "archive", [...ids])).toMatchObject({ success: false });
    }
    expect(fake.queries).toHaveLength(0);
  });
});

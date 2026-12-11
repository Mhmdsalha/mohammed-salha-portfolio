// R7 (D1-4, D-029): every dashboard change revalidates the cache tags of the public data it
// affects, so /ar, /en, the project pages and the sitemap show it on the next request.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./fake-supabase";

const mocks = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  saveSiteSettings: vi.fn()
}));

vi.mock("next/cache", () => ({
  revalidateTag: mocks.revalidateTag,
  revalidatePath: mocks.revalidatePath,
  unstable_cache: <T>(read: T) => read
}));
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => null }));
vi.mock("@/lib/site-settings", () => ({
  saveSiteSettings: mocks.saveSiteSettings,
  getDefaultSiteSettings: () => ({ whatsapp: "", email: "", github: "", linkedin: "" })
}));
// Delete also reads the project and cleans its Storage folder (D1-5); that is tested in
// tests/unit/images/cleanup.test.ts, so here it is a no-op.
vi.mock("@/lib/images/cleanup", () => ({
  PROJECTS_BUCKET: "projects",
  removeProjectFiles: async () => 0,
  removeDroppedFiles: async () => 0
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => fake.client }));

const fake = fakeSupabase((query) => {
  if (query.table === "projects" && query.op === "insert") return { data: { id: ID } };
  if (query.table === "projects" && query.op === "select" && query.single) {
    return {
      data: { slug: "arzaq-marketplace", thumbnail_url: null, images: [], featured_order: 1 }
    };
  }
  return undefined;
});

const { createProject, deleteProject, updateProject } = await import("@/actions/projects");
const { updateSiteSettings } = await import("@/actions/settings");

const ID = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f";
const project = {
  title_en: "Arzaq",
  title_ar: "أرزاق",
  slug: "arzaq-marketplace",
  category: "webapp",
  description_en: "",
  description_ar: "",
  live_url: "",
  github_url: "https://github.com/Mhmdsalha/arzaq",
  tags: [],
  thumbnail_url: "",
  images: [],
  label: "",
  highlights_en: [],
  highlights_ar: [],
  skill_ids: [],
  featured: true,
  published: true
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  mocks.revalidateTag.mockReset();
  mocks.revalidatePath.mockReset();
  fake.queries.length = 0;
});

describe("project changes revalidate the projects tag", () => {
  it.each([
    ["create", () => createProject(project)],
    ["update", () => updateProject(ID, project)],
    ["delete", () => deleteProject(ID)]
  ])("%s", async (_name, run) => {
    expect(await run()).toMatchObject({ success: true });
    const writes = fake.queries.filter(
      (query) => query.table === "projects" && query.op !== "select"
    );
    expect(writes).toHaveLength(1);
    expect(mocks.revalidateTag).toHaveBeenCalledWith("projects");
  });

  it("does not revalidate when the change is rejected", async () => {
    expect(await createProject({ ...project, category: "salla" })).toMatchObject({
      success: false
    });
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });
});

describe("settings changes revalidate the settings tag", () => {
  it("update", async () => {
    expect(await updateSiteSettings({ github: "https://github.com/Mhmdsalha" })).toMatchObject({
      success: true
    });
    expect(mocks.saveSiteSettings).toHaveBeenCalledOnce();
    expect(mocks.revalidateTag).toHaveBeenCalledWith("settings");
  });
});

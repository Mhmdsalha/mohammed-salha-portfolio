// P4-5 (D-035): "Projects without a GitHub URL never render" in the archive.
import { describe, expect, it } from "vitest";
import { archiveProjects, archiveStack } from "@/lib/archive";
import type { Project } from "@/types";

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "1",
    slug: "sample",
    title_ar: "مشروع",
    title_en: "Project",
    description_ar: "وصف",
    description_en: "Description",
    category: "webapp",
    tags: [],
    thumbnail_url: null,
    images: [],
    live_url: null,
    github_url: "https://github.com/example/sample",
    featured: false,
    featured_order: null,
    order_num: 0,
    label: null,
    highlights_ar: [],
    highlights_en: [],
    published: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides
  };
}

describe("archiveProjects", () => {
  it("drops projects without a GitHub URL and keeps the order of the rest", () => {
    const list = [
      makeProject({ id: "a" }),
      makeProject({ id: "b", github_url: null }),
      makeProject({ id: "c", github_url: "" }),
      makeProject({ id: "d" })
    ];
    expect(archiveProjects(list).map((p) => p.id)).toEqual(["a", "d"]);
  });

  it("returns an empty list when no project has a repository", () => {
    expect(archiveProjects([makeProject({ github_url: null })])).toEqual([]);
  });
});

describe("archiveStack", () => {
  it("shows the first two stack items", () => {
    expect(archiveStack(makeProject({ tags: ["Next.js", "Supabase", "RTL"] }))).toEqual([
      "Next.js",
      "Supabase"
    ]);
    expect(archiveStack(makeProject({ tags: [] }))).toEqual([]);
  });
});

// P4-5 acceptance at the component (A7 review of #20): "Projects without a GitHub URL never
// render", even when the data source returns them. The mock data path already drops them, so the
// e2e tests alone would pass without the filter; this renders the section with such a list.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Project } from "@/types";

const getProjects = vi.fn<() => Promise<Project[]>>();

vi.mock("@/lib/projects", () => ({
  getProjects: () => getProjects(),
  getProjectTitle: (project: Project, locale: "ar" | "en") =>
    locale === "ar" ? project.title_ar : project.title_en
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}#${String(values.count)}` : key
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: React.ComponentProps<"a">) => (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}));

const { ArchiveSection } = await import("@/components/sections/home/ArchiveSection");

function makeProject(slug: string, github_url: string | null): Project {
  return {
    id: slug,
    slug,
    title_ar: `عنوان ${slug}`,
    title_en: `Title ${slug}`,
    description_ar: "",
    description_en: "",
    category: "webapp",
    tags: ["Next.js"],
    thumbnail_url: null,
    images: [],
    live_url: null,
    github_url,
    featured: false,
    featured_order: null,
    order_num: 0,
    label: null,
    highlights_ar: [],
    highlights_en: [],
    published: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z"
  };
}

const render = async (locale: "ar" | "en" = "en") =>
  renderToStaticMarkup((await ArchiveSection({ locale }))!);

describe("ArchiveSection", () => {
  beforeEach(() => getProjects.mockReset());

  it("renders only projects with a GitHub URL, numbered and counted without the others", async () => {
    getProjects.mockResolvedValue([
      makeProject("kept-one", "https://github.com/example/one"),
      makeProject("no-repo", null),
      makeProject("empty-repo", ""),
      makeProject("kept-two", "https://github.com/example/two")
    ]);
    const html = await render("en");
    const hrefs = [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(["/en/projects/kept-one", "/en/projects/kept-two"]);
    expect(html).not.toContain("no-repo");
    expect(html).not.toContain("empty-repo");
    expect(html).toContain("(02)");
    expect(html).toContain("archive.countLabel#2");
    expect(html).toContain(">02</span>");
    expect(html).not.toContain(">03</span>");
  });

  it("renders nothing when no project has a repository", async () => {
    getProjects.mockResolvedValue([makeProject("no-repo", null)]);
    expect(await ArchiveSection({ locale: "ar" })).toBeNull();
  });
});

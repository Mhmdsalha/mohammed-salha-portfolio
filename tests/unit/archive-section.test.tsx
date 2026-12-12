// The archive lists every published project, with or without a GitHub repository (D-041). Every
// mock project has one, so the e2e tests cannot show this; here the section gets a mixed list.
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

  it("lists, numbers and counts projects without a GitHub URL like the others", async () => {
    getProjects.mockResolvedValue([
      makeProject("with-repo", "https://github.com/example/one"),
      makeProject("no-repo", null)
    ]);
    const html = await render("en");
    const hrefs = [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(["/en/projects/with-repo", "/en/projects/no-repo"]);
    expect(html).toContain("(02)");
    expect(html).toContain("archive.countLabel#2");
    expect(html).toContain(">02</span>");
    expect(html).not.toContain(">03</span>");
  });

  it("renders nothing when there are no projects", async () => {
    getProjects.mockResolvedValue([]);
    expect(await ArchiveSection({ locale: "ar" })).toBeNull();
  });
});

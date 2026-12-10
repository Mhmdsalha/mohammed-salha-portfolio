// D5-2: the project form's rules, shared by the form and the server actions.
import { describe, expect, it } from "vitest";
import {
  buildProjectSchema,
  isGithubRepoUrl,
  projectFormDefaults,
  slugify
} from "@/lib/project-schema";

const SUPABASE = "https://abc.supabase.co";
const IMAGE = `${SUPABASE}/storage/v1/object/public/projects/projects/arzaq/cover-1.webp`;
const schema = buildProjectSchema(SUPABASE);

const valid = {
  ...projectFormDefaults(),
  title_en: "Arzaq",
  title_ar: "أرزاق",
  slug: "arzaq-marketplace",
  github_url: "https://github.com/Mhmdsalha/arzaq"
};

const errorsOf = (input: unknown) => {
  const result = schema.safeParse(input);
  return result.success ? {} : result.error.flatten().fieldErrors;
};

describe("project schema", () => {
  it("accepts a complete project", () => {
    expect(schema.safeParse({ ...valid, thumbnail_url: IMAGE, images: [] }).success).toBe(true);
  });

  it("gives every error in English and Arabic", () => {
    const errors = errorsOf({ ...valid, title_en: "", slug: "Bad Slug" });
    for (const message of [...errors.title_en!, ...errors.slug!]) {
      const [en, ar] = message.split("\n");
      expect(en).toMatch(/[A-Za-z]/);
      expect(ar).toMatch(/[\u0600-\u06ff]/);
    }
  });

  it("needs a GitHub repository to publish, but not for a draft", () => {
    expect(errorsOf({ ...valid, github_url: "" }).github_url?.[0]).toContain(
      "A published project needs its GitHub link."
    );
    expect(schema.safeParse({ ...valid, github_url: "", published: false }).success).toBe(true);
  });

  it("accepts only repository links on github.com", () => {
    expect(isGithubRepoUrl("https://github.com/Mhmdsalha/arzaq")).toBe(true);
    expect(isGithubRepoUrl("https://github.com/Mhmdsalha")).toBe(false);
    expect(isGithubRepoUrl("http://github.com/a/b")).toBe(false);
    expect(isGithubRepoUrl("https://github.com.evil.example/a/b")).toBe(false);
    expect(isGithubRepoUrl("javascript:alert(1)")).toBe(false);
  });

  it("accepts only http(s) live links", () => {
    expect(errorsOf({ ...valid, live_url: "javascript:alert(1)" }).live_url).toBeDefined();
    expect(errorsOf({ ...valid, live_url: "ftp://example.com" }).live_url).toBeDefined();
    expect(errorsOf({ ...valid, live_url: "https://arzaq.example" }).live_url).toBeUndefined();
  });

  it("accepts only images uploaded to this site's Storage (A7 review of batch 1)", () => {
    for (const url of [
      "https://evil.example/x.webp",
      "https://other.supabase.co/storage/v1/object/public/projects/projects/a/b.webp",
      `${SUPABASE}/storage/v1/object/public/cv/cv.pdf`
    ]) {
      expect(errorsOf({ ...valid, thumbnail_url: url }).thumbnail_url, url).toBeDefined();
      expect(errorsOf({ ...valid, images: [url] }).images, url).toBeDefined();
    }
  });

  it("refuses a gallery image listed twice, and more than six highlights", () => {
    expect(errorsOf({ ...valid, images: [IMAGE, IMAGE] }).images).toBeDefined();
    expect(
      errorsOf({ ...valid, highlights_ar: Array(7).fill("نقطة") }).highlights_ar
    ).toBeDefined();
    expect(errorsOf({ ...valid, highlights_en: [" "] }).highlights_en).toBeDefined();
  });

  it("allows local images when there is no Supabase (mock data)", () => {
    const local = buildProjectSchema(undefined);
    expect(local.safeParse({ ...valid, thumbnail_url: "/projects/a.webp" }).success).toBe(true);
    expect(local.safeParse({ ...valid, thumbnail_url: "http://x.example/a.webp" }).success).toBe(
      false
    );
  });
});

describe("slugify", () => {
  it("makes a URL slug from an English title", () => {
    expect(slugify("  Al-Nakhba Real Estate!  ")).toBe("al-nakhba-real-estate");
    expect(slugify("Café POS 2.0")).toBe("cafe-pos-2-0");
    expect(slugify("أرزاق")).toBe("");
  });
});

describe("projectFormDefaults", () => {
  it("keeps the cover out of the gallery", () => {
    const defaults = projectFormDefaults(
      {
        ...valid,
        label: null,
        description_ar: null,
        description_en: null,
        live_url: null,
        thumbnail_url: IMAGE,
        images: [IMAGE, `${IMAGE}?2`]
      },
      ["skill-1"]
    );
    expect(defaults.images).toEqual([`${IMAGE}?2`]);
    expect(defaults.label).toBe("");
    expect(defaults.skill_ids).toEqual(["skill-1"]);
  });
});

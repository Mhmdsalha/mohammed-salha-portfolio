// D5-5 (D-038): what the settings form accepts, the CV upload checks, and /cv.pdf.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  saveSiteSettings: vi.fn(),
  revalidatePath: vi.fn(),
  download: vi.fn(),
  upload: vi.fn(),
  listBuckets: vi.fn(),
  createBucket: vi.fn(),
  updateBucket: vi.fn()
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: vi.fn(),
  unstable_cache: <T>(read: T) => read
}));
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => null }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({ download: mocks.download, upload: mocks.upload }),
      listBuckets: mocks.listBuckets,
      createBucket: mocks.createBucket,
      updateBucket: mocks.updateBucket
    }
  })
}));

const { updateSiteSettings, uploadCv } = await import("@/actions/settings");
const { GET } = await import("@/app/cv.pdf/route");
const { MAX_CV_BYTES } = await import("@/lib/cv-rules");

const ok = { data: {}, error: null };
const PDF = "%PDF-1.4\n…\n%%EOF\n";
const upload = (content: BlobPart, type = "application/pdf") => {
  const data = new FormData();
  data.set("cv", new File([content], "cv.pdf", { type }));
  return uploadCv(data);
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  mocks.upload.mockResolvedValue(ok);
  mocks.createBucket.mockResolvedValue(ok);
  mocks.updateBucket.mockResolvedValue(ok);
  mocks.listBuckets.mockResolvedValue({ data: [], error: null });
});

describe("updateSiteSettings", () => {
  it("accepts usable values and empty fields", async () => {
    const result = await updateSiteSettings({
      whatsapp: "+1 202 555 0123",
      email: "hello@example.com",
      github: "https://github.com/example",
      linkedin: "#"
    });
    expect(result.success).toBe(true);
    const saved = JSON.parse(mocks.upload.mock.calls[0]![1] as string);
    expect(saved).toEqual({
      whatsapp: "+1 202 555 0123",
      email: "hello@example.com",
      github: "https://github.com/example",
      linkedin: ""
    });
  });

  it("refuses what the site could not show, and says which field", async () => {
    for (const [values, message] of [
      [{ whatsapp: "0590000000" }, /WhatsApp/],
      [{ email: "hello" }, /Email/],
      [{ github: "javascript:alert(1)" }, /GitHub/],
      [{ github: "https://example.com/me" }, /GitHub/],
      [{ github: "https://github.com.example.org/me" }, /GitHub/],
      [{ linkedin: "https://github.com/example" }, /LinkedIn/]
    ] as const) {
      const result = await updateSiteSettings(values);
      expect(result.success, JSON.stringify(values)).toBe(false);
      expect(result.message).toMatch(message);
    }
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("makes the old public bucket private", async () => {
    mocks.listBuckets.mockResolvedValue({
      data: [{ name: "site-settings", public: true }],
      error: null
    });
    await updateSiteSettings({});
    expect(mocks.updateBucket).toHaveBeenCalledWith(
      "site-settings",
      expect.objectContaining({ public: false })
    );
  });
});

describe("uploadCv", () => {
  it("stores a PDF in a private bucket and refreshes /cv.pdf", async () => {
    expect((await upload(PDF)).success).toBe(true);
    expect(mocks.createBucket).toHaveBeenCalledWith(
      "cv",
      expect.objectContaining({ public: false })
    );
    expect(mocks.upload).toHaveBeenCalledOnce();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/cv.pdf");
  });

  it("accepts a real PDF that the browser sent with no type or the old one (A7 review)", async () => {
    expect((await upload(PDF, "")).success).toBe(true);
    expect((await upload(PDF, "application/x-pdf")).success).toBe(true);
  });

  it("refuses other files, also when they claim to be a PDF, and large ones", async () => {
    expect((await upload("<html>", "text/html")).message).toMatch(/must be a PDF/);
    expect((await upload("<html>%%EOF")).message).toMatch(/not a valid PDF/);
    expect((await upload("%PDF-1.4 cut off")).message).toMatch(/not a valid PDF/);
    expect((await upload("")).message).toMatch(/Choose a PDF/);
    expect((await upload(PDF + "x".repeat(MAX_CV_BYTES))).message).toMatch(/limit is 3 MB/);
    expect((await uploadCv(new FormData())).success).toBe(false);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("keeps the old file and says so when Storage fails", async () => {
    mocks.upload.mockResolvedValue({ data: null, error: new Error("down") });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await upload(PDF)).success).toBe(false);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe("GET /cv.pdf", () => {
  it("serves the file, named and kept out of search results", async () => {
    mocks.download.mockResolvedValue({ data: new Blob([PDF]), error: null });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("Mohammed-Salha-CV.pdf");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(await response.text()).toBe(PDF);
  });

  it("is a 404 without a CV, and throws on any other failure", async () => {
    mocks.download.mockResolvedValue({ data: null, error: { statusCode: "404" } });
    expect((await GET()).status).toBe(404);
    mocks.download.mockResolvedValue({ data: null, error: { statusCode: "500" } });
    await expect(GET()).rejects.toThrow(/CV/);
  });
});

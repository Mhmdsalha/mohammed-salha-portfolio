import "server-only";
import { mockDataAllowed } from "@/lib/mock-data";
import { MAX_CV_BYTES } from "@/lib/cv-rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensurePrivateBucket, isStorageNotFound } from "@/lib/supabase/storage";

// The CV file (D5-5, D-014): uploaded in the dashboard into a private bucket, one file that each
// upload replaces, and served only by src/app/cv.pdf/route.ts. Never in the repository.

const BUCKET = "cv";
const FILE = "cv.pdf";

const hasAdminEnv = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** A blank one-page PDF for local development and CI, where there is no Storage. */
const MOCK_CV = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj
trailer<</Root 1 0 R>>
%%EOF
`;

/** The current CV, or null when none was uploaded. Any other failure throws. */
export async function readCv(): Promise<Blob | null> {
  if (!hasAdminEnv()) {
    if (mockDataAllowed()) return new Blob([MOCK_CV], { type: "application/pdf" });
    throw new Error("The Supabase admin environment variables are not set.");
  }
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(FILE);
  if (error) {
    if (isStorageNotFound(error)) return null;
    throw new Error("Could not load the CV from Supabase Storage.", { cause: error });
  }
  return data;
}

/** When the current CV was uploaded and its size, for the dashboard; null without one. */
export async function getCvInfo(): Promise<{ updatedAt: string | null; bytes: number } | null> {
  if (!hasAdminEnv()) return null;
  const { data, error } = await createAdminClient().storage.from(BUCKET).list();
  if (error) {
    if (isStorageNotFound(error)) return null;
    throw new Error("Could not read the CV's details from Supabase Storage.", { cause: error });
  }
  const file = data.find((entry) => entry.name === FILE);
  if (!file) return null;
  return {
    updatedAt: file.updated_at ?? file.created_at ?? null,
    bytes: Number(file.metadata?.size ?? 0)
  };
}

export async function saveCv(bytes: Uint8Array): Promise<void> {
  await ensurePrivateBucket(BUCKET, {
    fileSizeLimit: MAX_CV_BYTES,
    allowedMimeTypes: ["application/pdf"]
  });
  const { error } = await createAdminClient()
    .storage.from(BUCKET)
    .upload(FILE, bytes, { contentType: "application/pdf", upsert: true, cacheControl: "0" });
  if (error) throw error;
}

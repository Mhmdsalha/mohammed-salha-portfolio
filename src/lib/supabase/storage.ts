import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Helpers for the private Storage buckets (D5-5): the settings file and the CV.

/** Storage answers a missing file or bucket with HTTP 400 and `statusCode: "404"`. */
export function isStorageNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    String((error as { statusCode: unknown }).statusCode) === "404"
  );
}

type BucketLimits = { fileSizeLimit: number; allowedMimeTypes: string[] };

/** Creates the bucket when it is missing, and makes it private when it is not. */
export async function ensurePrivateBucket(name: string, limits: BucketLimits): Promise<void> {
  const { storage } = createAdminClient();
  const { data: buckets, error } = await storage.listBuckets();
  if (error) throw error;

  const bucket = buckets.find((candidate) => candidate.name === name);
  if (!bucket) {
    const { error: createError } = await storage.createBucket(name, { public: false, ...limits });
    if (createError) throw createError;
  } else if (bucket.public) {
    const { error: updateError } = await storage.updateBucket(name, { public: false, ...limits });
    if (updateError) throw updateError;
  }
}

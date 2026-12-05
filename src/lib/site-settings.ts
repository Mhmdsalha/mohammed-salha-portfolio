import { unstable_cache } from "next/cache";
import { mockSiteSettings } from "@/data/mock-settings";
import { CACHE_REVALIDATE_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";
import { mockDataAllowed } from "@/lib/mock-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensurePrivateBucket, isStorageNotFound } from "@/lib/supabase/storage";
import type { SiteSettings } from "@/types";

const bucketName = "site-settings";
const filePath = "settings.json";

export function getDefaultSiteSettings(): SiteSettings {
  return {
    whatsapp: "",
    email: "",
    github: "",
    linkedin: ""
  };
}

/** Only the known fields: files saved before D5-5 also hold a phone number and old profiles. */
function mergeSettings(value: Partial<SiteSettings> | null | undefined): SiteSettings {
  const defaults = getDefaultSiteSettings();
  return {
    whatsapp: value?.whatsapp ?? defaults.whatsapp,
    email: value?.email ?? defaults.email,
    github: value?.github ?? defaults.github,
    linkedin: value?.linkedin ?? defaults.linkedin
  };
}

// Cached under the "settings" tag; updateSiteSettings revalidates it (D1-4, D-029).
//  * No settings file yet (Storage 404): the defaults, which is the real state, so it is cached.
//  * Any other failure throws. It is never cached, and a page being regenerated keeps its last
//    good version instead of being cached for an hour without contact links (A7 review).
const readSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    const supabase = createAdminClient();
    const { data, error } = await supabase.storage.from(bucketName).download(filePath);
    if (error) {
      if (isStorageNotFound(error)) return getDefaultSiteSettings();
      throw new Error("Could not load the site settings from Supabase Storage.", { cause: error });
    }
    return mergeSettings(JSON.parse(await data.text()) as Partial<SiteSettings>);
  },
  ["data", "site-settings"],
  { tags: [CACHE_TAGS.settings], revalidate: CACHE_REVALIDATE_SECONDS }
);

export async function getSiteSettings(): Promise<SiteSettings> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (mockDataAllowed()) return mockSiteSettings;
    throw new Error("The Supabase admin environment variables are not set.");
  }
  return readSiteSettings();
}

export async function saveSiteSettings(settings: SiteSettings) {
  // Private: the site reads the file with the service key. The bucket was public until D5-5, so
  // anyone who guessed its URL could read the stored contact details, shown on the site or not.
  await ensurePrivateBucket(bucketName, {
    fileSizeLimit: 1024 * 20,
    allowedMimeTypes: ["application/json"]
  });

  const body = JSON.stringify(settings, null, 2);
  const { error } = await createAdminClient()
    .storage.from(bucketName)
    .upload(filePath, body, { contentType: "application/json", upsert: true });
  if (error) throw error;
}

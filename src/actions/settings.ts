"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guard";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { contactLinks, type ContactKind } from "@/lib/contact";
import { saveCv } from "@/lib/cv";
import { checkCvFile, isPdf } from "@/lib/cv-rules";
import { getDefaultSiteSettings, saveSiteSettings } from "@/lib/site-settings";

// Contact settings and the CV (D5-5). A value is accepted exactly when the site can show it: the
// same contactLinks() decides here and on the page, so nothing saved is silently left out there.

const usable = (kind: ContactKind, value: string) =>
  contactLinks({ ...getDefaultSiteSettings(), [kind]: value }).length > 0;

const onHost = (value: string, host: string) => {
  try {
    const { hostname } = new URL(value);
    return hostname === host || hostname.endsWith(`.${host}`);
  } catch {
    return false;
  }
};

/** An optional field: empty (or the old site's "#") means "not shown". */
const field = (kind: ContactKind, message: string, host?: string) =>
  z.preprocess(
    (value) => {
      const text = String(value ?? "").trim();
      return text === "#" ? "" : text;
    },
    z
      .string()
      .refine(
        (value) => value === "" || (usable(kind, value) && (!host || onHost(value, host))),
        message
      )
  );

// Every save replaces all four values: a field left out of the payload is cleared, not kept.
const settingsSchema = z.object({
  whatsapp: field(
    "whatsapp",
    "WhatsApp: write the number with its country code, for example +970 5x xxx xxxx."
  ),
  email: field("email", "Email: write one plain address, for example name@example.com."),
  github: field("github", "GitHub: write the full address, https://github.com/…", "github.com"),
  linkedin: field(
    "linkedin",
    "LinkedIn: write the full address, https://www.linkedin.com/in/…",
    "linkedin.com"
  )
});

const missingEnv = () =>
  !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function updateSiteSettings(data: unknown) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const parsed = settingsSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }
  if (missingEnv()) return { success: false, message: "Missing Supabase credentials." };

  try {
    await saveSiteSettings(parsed.data);
  } catch (error) {
    console.error("updateSiteSettings: could not save", error);
    return { success: false, message: "The settings could not be saved. Please try again." };
  }
  // Every public page that shows contact links (D1-4, D-029).
  revalidateTag(CACHE_TAGS.settings);
  revalidatePath("/dashboard/settings");
  return { success: true, message: "Contact settings updated." };
}

export async function uploadCv(formData: FormData) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const file = formData.get("cv");
  if (!(file instanceof File)) return { success: false, message: "Choose a PDF file first." };
  const problem = checkCvFile(file);
  if (problem) return { success: false, message: problem };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(bytes)) return { success: false, message: "This file is not a valid PDF." };
  if (missingEnv()) return { success: false, message: "Missing Supabase credentials." };

  try {
    await saveCv(bytes);
  } catch (error) {
    console.error("uploadCv: could not store the file", error);
    return { success: false, message: "The CV could not be uploaded. Please try again." };
  }
  revalidatePath("/cv.pdf");
  revalidatePath("/dashboard/settings");
  return { success: true, message: "CV updated. The site now serves this file." };
}

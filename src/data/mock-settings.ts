import type { SiteSettings } from "@/types";

// Local development, CI and Vercel previews only, like mock-projects.ts (D-028, D-029): the contact
// links when no Supabase env is set. Reserved example values, never anyone's real details (D-014).
export const mockSiteSettings: SiteSettings = {
  whatsapp: "+1 202 555 0123",
  phone: "",
  email: "hello@example.com",
  github: "https://github.com/example",
  linkedin: "https://www.linkedin.com/in/example",
  twitter: "",
  khamsat: "",
  mostaql: ""
};

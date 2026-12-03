import type { SiteSettings } from "@/types";

// The contact section's links, from the dashboard settings (P4-7, D-037). Plain functions,
// unit-tested. The settings are free text until D5-5 validates them, so a value that would make a
// dead or unsafe link is left out here instead of being rendered.

export type ContactKind = "email" | "whatsapp" | "github" | "linkedin";

export type ContactLink = {
  kind: ContactKind;
  href: string;
  /** Opens a website, so in a new tab; a mailto link does not. */
  external: boolean;
  /** Shown instead of the translated label: the email address itself, as in the design. */
  text?: string;
};

const EMAIL = /^[^\s@?&#%<>"]+@[^\s@?&#%<>"]+\.[^\s@?&#%<>"]+$/;

function emailLink(value: string): ContactLink | null {
  const email = value.trim();
  if (!EMAIL.test(email)) return null;
  return { kind: "email", href: `mailto:${email}`, external: false, text: email };
}

/**
 * wa.me needs the full international number, digits only: no +, no 00, no leading 0. A local number
 * ("059…") would open a chat with nobody, and its country cannot be guessed, so it is left out.
 */
function whatsappLink(value: string): ContactLink | null {
  const digits = value.replace(/\D/g, "").replace(/^00/, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return { kind: "whatsapp", href: `https://wa.me/${digits}`, external: true };
}

/** http(s) only: the settings form accepts any URL, `javascript:` included. */
function profileLink(kind: "github" | "linkedin", value: string): ContactLink | null {
  const href = value.trim();
  if (!/^https?:\/\/\S+$/i.test(href) || !URL.canParse(href)) return null;
  return { kind, href, external: true };
}

/** The usable contact links, in the design's order. The first is the big "Let's talk" link. */
export function contactLinks(settings: SiteSettings): ContactLink[] {
  return [
    emailLink(settings.email),
    whatsappLink(settings.whatsapp),
    profileLink("github", settings.github),
    profileLink("linkedin", settings.linkedin)
  ].filter((link): link is ContactLink => link !== null);
}

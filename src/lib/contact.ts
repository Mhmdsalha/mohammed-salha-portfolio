import type { SiteSettings } from "@/types";

// The contact section's links, from the dashboard settings (P4-7, D-037). Plain functions,
// unit-tested. A value that would make a dead or unsafe link is left out. The settings form
// accepts a value only when it passes here (D5-5), so this also covers files saved before that.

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

const WHATSAPP_HOSTS = ["api.whatsapp.com", "web.whatsapp.com", "www.whatsapp.com", "whatsapp.com"];

/** The number in a WhatsApp link: `wa.me/<number>` or the `phone` parameter of a send link. */
function numberInLink(link: string): string | null {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  if (url.hostname === "wa.me") return url.pathname.replace(/\//g, "");
  return WHATSAPP_HOSTS.includes(url.hostname) ? url.searchParams.get("phone") : null;
}

/**
 * wa.me needs the full international number, digits only: no +, no 00, no leading 0. The number is
 * never guessed from a longer text: digits from a link's query or a note once made a stranger's
 * number (A7 review). A local number has no country code and would open a chat with nobody.
 */
export function whatsappDigits(value: string): string | null {
  const text = value
    .normalize("NFKC")
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "") // direction marks from a copied number
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 0xf))
    .trim();
  const isLink = /^https?:\/\//i.test(text);
  const number = (isLink ? (numberInLink(text) ?? "") : text).trim().replace(/\(0\)/, "");
  if (!/^\+?[\d\s().-]+$/.test(number)) return null;

  const digits = number
    .replace(/\D/g, "")
    .replace(/^00/, "")
    // "+970 059…": the local 0 after the country code is a common way to write it here.
    .replace(/^(97[02])0/, "$1");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  // Without a +, 00 or a link, a short number is a local one with its 0 left out ("59…").
  const international = isLink || /^(?:\+|00)/.test(number);
  return international || digits.length >= 11 ? digits : null;
}

function whatsappLink(value: string): ContactLink | null {
  const digits = whatsappDigits(value);
  return digits ? { kind: "whatsapp", href: `https://wa.me/${digits}`, external: true } : null;
}

/** http(s) only, never `javascript:`. */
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

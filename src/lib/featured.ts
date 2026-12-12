import { clampDescription } from "@/lib/seo";

// Small helpers for the featured carousel (P4-4, D-034). Plain functions, unit-tested.

/**
 * The short name for a carousel tab: the part of the title before a spaced dash, e.g.
 * "أرزاق - منصة عمل حر" -> "أرزاق". The design uses separate short names; until the dashboard has
 * a field for them (D5-2), the title's first part stands in.
 */
export function shortTitle(title: string): string {
  return title.split(/\s+[-–—]\s+/)[0]!.trim();
}

/**
 * The title split at that dash, for the case-study heading: the short name in display type and the
 * rest under it. `rest` is empty for a title without a dash.
 */
export function titleParts(title: string): { name: string; rest: string } {
  const name = shortTitle(title);
  return {
    name,
    rest: title
      .trim()
      .slice(name.length)
      .replace(/^\s+[-–—]\s+/, "")
      .trim()
  };
}

// Where a sentence ends: after . ! ? or ؟ and a space, or at a line break. Not after a list number
// at the start, a single letter ("م.", "e.g."), a version ("v2.") or a common short title.
const SENTENCE_END =
  /(?<=[.!?؟])(?<!(?:^\d+|(?:^|[\s.(])(?:\p{L}|v\d+|Dr|Mr|Mrs|Ms|Eng|vs))\.)\s+|\n+/u;

/**
 * The carousel's short description: the first sentence of the full one, which the case study shows
 * (D-041). A first sentence over `max` characters is cut at a word.
 */
export function projectSummary(description: string, max = 200): string {
  const first = description.trim().split(SENTENCE_END)[0]!;
  return clampDescription(first, max);
}

/** The host of a project's live URL for the browser-frame bar, e.g. "arzaq-ps.vercel.app". */
export function displayHost(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** "01" for index 0: the two-digit numbers on tabs and the counter. */
export const twoDigits = (n: number) => String(n).padStart(2, "0");

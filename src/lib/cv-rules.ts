// What counts as a CV file (D5-5), shared by the dashboard form (an early, friendly check) and the
// server, which enforces it. Safe to import in the browser.

/**
 * 3 MB, not the plan's 5 MB: /cv.pdf is regenerated in a Vercel Function, whose response is capped
 * at 4.5 MB, and binary bodies may be base64-encoded on the way (A7 review, D-038).
 */
export const MAX_CV_BYTES = 3_000_000;

/** The first problem with the chosen file, or null. The declared type is only a hint. */
export function checkCvFile(file: Pick<File, "size" | "type">): string | null {
  if (file.size === 0) return "Choose a PDF file first.";
  if (file.size > MAX_CV_BYTES) {
    return `The file is ${(file.size / 1_000_000).toFixed(1)} MB; the limit is ${MAX_CV_BYTES / 1_000_000} MB.`;
  }
  // Some systems send no type or "application/x-pdf" for a real PDF; the server checks the bytes.
  if (!["", "application/pdf", "application/x-pdf"].includes(file.type)) {
    return "The CV must be a PDF file.";
  }
  return null;
}

/** A PDF by its content: "%PDF-" at the start and the end-of-file marker near the end. */
export function isPdf(bytes: Uint8Array): boolean {
  const ascii = (part: Uint8Array) => String.fromCharCode(...part);
  return ascii(bytes.subarray(0, 5)) === "%PDF-" && ascii(bytes.subarray(-1024)).includes("%%EOF");
}

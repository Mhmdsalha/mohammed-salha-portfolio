import { readCv } from "@/lib/cv";

// GET /cv.pdf: the CV uploaded in the dashboard settings (D5-5, D-014). Prerendered, so the header's
// download never waits for Storage, and uploadCv revalidates it, so the next request gets the new
// file. A Storage failure throws and the last good file stays cached. "No CV yet" is a cached 404
// until the first upload.
export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  const cv = await readCv();
  if (!cv) return new Response("The CV is not available yet.", { status: 404 });

  return new Response(await cv.arrayBuffer(), {
    headers: {
      "Content-Type": "application/pdf",
      // The header's link has `download`, which takes the file name from here; a direct visit
      // opens the PDF in the browser.
      "Content-Disposition": 'inline; filename="Mohammed-Salha-CV.pdf"',
      "X-Content-Type-Options": "nosniff",
      // It holds contact details: for people, not for search results.
      "X-Robots-Tag": "noindex"
    }
  });
}

// P4-9 (D-038): the static page Next sends when a page fails while it is prerendered. No URL reaches
// it (the middleware sends /500 to /ar/500), so it is tested here and not in e2e.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import ServerErrorPage, { getStaticProps } from "@/pages/500";

it("says what happened in both languages and links both home pages", async () => {
  const result = await getStaticProps({});
  if (!("props" in result)) throw new Error("no props");
  const html = renderToStaticMarkup(<ServerErrorPage {...await result.props} />);
  expect(html).toMatch(/<h1[^>]*>حدث خطأ<\/h1>/);
  expect(html).toMatch(/<div lang="en" dir="ltr"[\s\S]*<h2[^>]*>Something went wrong<\/h2>/);
  expect(html).toContain('href="/ar"');
  expect(html).toContain('href="/en"');
  expect(html.match(/<button/g)).toHaveLength(2);
});

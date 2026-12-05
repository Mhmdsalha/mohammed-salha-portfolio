import type { GetStaticProps } from "next";
import Head from "next/head";
import { StatusPage } from "@/components/site/StatusPage";
import { Button } from "@/components/ui/Button";
import { DEFAULT_LOCALE } from "@/lib/i18n/locales";

// What visitors see when a page that was never rendered before fails, e.g. a new project while the
// database is down (P4-9, D-038). Next does not use src/app/[locale]/error.tsx for a page it is
// prerendering: it sends this file's HTML, or its own unbranded English one without it. One static
// page serves both languages, so it says everything twice.

type Copy = { title: string; body: string; retry: string; backHome: string; logo: string };

export const getStaticProps: GetStaticProps<{ ar: Copy; en: Copy }> = async () => {
  const pick = ({ site }: typeof import("@/messages/en.json")): Copy => ({
    title: site.errors.errorTitle,
    body: site.errors.errorBody,
    retry: site.errors.retry,
    backHome: site.errors.backHome,
    logo: site.nav.logo
  });
  const [ar, en] = await Promise.all([import("@/messages/ar.json"), import("@/messages/en.json")]);
  return { props: { ar: pick(ar as unknown as typeof en), en: pick(en) } };
};

export default function ServerErrorPage({ ar, en }: { ar: Copy; en: Copy }) {
  return (
    <>
      <Head>
        <title>{`${ar.title} — ${en.title}`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <StatusPage
        code="500"
        logo={ar.logo}
        homeHref={`/${DEFAULT_LOCALE}`}
        title={ar.title}
        body={ar.body}
      >
        <Button variant="ink" onClick={() => window.location.reload()}>
          {ar.retry}
        </Button>
        <Button href="/ar" variant="ghost" native>
          {ar.backHome}
        </Button>
        <div lang="en" dir="ltr" className="mt-10 basis-full border-t border-line pt-8">
          <h2 className="font-display text-row-title font-extrabold">{en.title}</h2>
          <p className="mt-2 text-ink-2">{en.body}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button variant="ink" onClick={() => window.location.reload()}>
              {en.retry}
            </Button>
            <Button href="/en" variant="ghost" native>
              {en.backHome}
            </Button>
          </div>
        </div>
      </StatusPage>
    </>
  );
}

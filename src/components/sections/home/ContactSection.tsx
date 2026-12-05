import { getTranslations } from "next-intl/server";
import { FOCUS_RING } from "@/components/ui/focus";
import { UNDERLINE_LINK } from "@/components/ui/underline";
import { contactLinks, type ContactLink } from "@/lib/contact";
import { getSiteSettings } from "@/lib/site-settings";
import type { Locale } from "@/types";

// Contact (P4-7, D-037, SPEC §4.9): a question, a huge "Let's talk." link and a row of links. The
// values come from the dashboard settings only, never from copy or code (D-014); a missing or
// unusable one has no link (src/lib/contact.ts). Server-rendered, no client JavaScript.
//  * The big link opens the first usable way to write: email, as in the design, else the next one.
//    Without any link the words stay, as plain text.

export async function ContactSection({ locale }: { locale: Locale }) {
  const [settings, t] = await Promise.all([
    getSiteSettings(),
    getTranslations({ locale, namespace: "home" })
  ]);
  const links = contactLinks(settings);
  const main = links[0];
  const headingId = "contact-heading";

  const newTab = (link: ContactLink) =>
    link.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const newTabNote = (link: ContactLink) =>
    link.external ? <span className="sr-only"> {t("featured.newTab")}</span> : null;

  const words = (
    <>
      {t("contact.cta")}
      <span className="text-accent">.</span>
    </>
  );

  return (
    <section
      id="contact"
      aria-labelledby={headingId}
      data-contact
      className="pt-[clamp(64px,9vw,110px)] pb-14"
    >
      <p className="mb-[18px] text-[17px] text-ink-4 reveal-on-scroll">{t("contact.question")}</p>
      <h2 id={headingId} className="font-display text-contact font-black reveal-on-scroll">
        {main ? (
          <a href={main.href} {...newTab(main)} className={`inline-block ${FOCUS_RING}`}>
            {words}
            {/* Says where it goes: "Let's talk. Email". */}
            <span className="sr-only"> {t(`contact.${main.kind}`)}</span>
            {newTabNote(main)}
          </a>
        ) : (
          words
        )}
      </h2>

      {links.length > 0 ? (
        <ul className="mt-[34px] flex flex-wrap gap-x-8 gap-y-1 font-semibold">
          {links.map((link) => (
            <li key={link.kind} className="min-w-0">
              <a
                href={link.href}
                {...newTab(link)}
                className={`inline-block py-2.5 leading-6 bg-origin-content [overflow-wrap:anywhere] ${UNDERLINE_LINK} ${FOCUS_RING}`}
              >
                {link.text ? <bdi dir="ltr">{link.text}</bdi> : t(`contact.${link.kind}`)}
                {newTabNote(link)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

import { Head, Html, Main, NextScript } from "next/document";
import { DEFAULT_LOCALE, dirOf } from "@/lib/i18n/locales";

// Only for src/pages/500.tsx, which is in Arabic and English, Arabic first.
export default function PagesDocument() {
  return (
    <Html lang={DEFAULT_LOCALE} dir={dirOf(DEFAULT_LOCALE)}>
      <Head />
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}

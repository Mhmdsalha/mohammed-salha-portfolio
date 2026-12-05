import type { AppProps } from "next/app";
import { fontVariables } from "@/app/fonts";
import "@/app/globals.css";

// Only for src/pages/500.tsx. Every real page is in src/app.
export default function PagesApp({ Component, pageProps }: AppProps) {
  return (
    <div className={fontVariables}>
      <Component {...pageProps} />
    </div>
  );
}

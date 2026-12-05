import type { ReactNode } from "react";

// The layout of the error pages (P4-9, D-038): a giant outlined code, as in the footer's wordmark,
// the message and the ways out. No data and no hooks, so the server-rendered 404s and the
// client-only error boundary share it.

type StatusPageProps = {
  /** "404" or "500"; decorative, the heading says what happened. */
  code: string;
  logo: string;
  homeHref: string;
  title: string;
  body: string;
  /** "alert" for an error that replaces the page while it is in use. */
  role?: "alert";
  children: ReactNode;
};

export function StatusPage({ code, logo, homeHref, title, body, role, children }: StatusPageProps) {
  return (
    <main
      data-status-page
      className="mx-auto flex min-h-screen max-w-page flex-col overflow-hidden bg-paper px-gutter font-body text-ink"
    >
      <p className="py-6 font-display text-[21px] font-black">
        {/* A plain link: it also works when the app's router is what failed. */}
        <a
          href={homeHref}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          {logo}
          <span className="text-accent">.</span>
        </a>
      </p>
      <div role={role} className="my-auto pt-4 pb-section">
        <p
          aria-hidden="true"
          className="text-outline font-display text-[clamp(120px,32vw,420px)] leading-[0.95] font-black"
        >
          {code}
        </p>
        <h1 className="mt-6 font-display text-section font-black">{title}</h1>
        <p className="mt-3 max-w-[560px] text-lead text-ink-2">{body}</p>
        <div className="mt-8 flex flex-wrap gap-2.5">{children}</div>
      </div>
    </main>
  );
}

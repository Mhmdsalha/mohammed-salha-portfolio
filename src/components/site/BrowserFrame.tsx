import Image from "next/image";
import clsx from "clsx";

// The design's dark "browser" frame (SPEC §4.5): three dots, the project's host and a screenshot
// well. Shared by the featured slides (P4-4) and the case-study page (P4-8). Without a screenshot
// the well shows the project's name in outlined type, never a placeholder (V-8).

type BrowserFrameProps = {
  title: string;
  /** e.g. "arzaq-ps.vercel.app"; nothing is shown without a live URL. */
  host: string | null;
  src: string | null;
  alt: string;
  sizes: string;
  /** Load at once instead of when it scrolls near: for images visible at first paint. */
  eager?: boolean;
  /** Also fetch it first: for the page's main image (its LCP), not for one among others. */
  priority?: boolean;
  className?: string;
  /**
   * The screenshot well's size. By default it has a minimum height and grows with the frame. Never
   * give it both a minimum height and an aspect ratio: Safari then widens it past the frame (D-042).
   */
  wellClassName?: string;
};

export function BrowserFrame({
  title,
  host,
  src,
  alt,
  sizes,
  eager = false,
  priority = false,
  className,
  wellClassName = "min-h-[clamp(240px,32vw,440px)] flex-1"
}: BrowserFrameProps) {
  return (
    <div
      className={clsx(
        "flex min-w-0 flex-col rounded-[24px] bg-ink p-[clamp(12px,1.6vw,18px)]",
        className
      )}
    >
      <div aria-hidden="true" dir="ltr" className="flex items-center gap-[7px] px-1.5 pt-1 pb-3.5">
        <span className="size-2.5 rounded-full bg-night-3" />
        <span className="size-2.5 rounded-full bg-night-3" />
        <span className="size-2.5 rounded-full bg-night-3" />
        {host ? (
          <span className="ms-2.5 truncate font-label text-xs text-night-muted">{host}</span>
        ) : null}
      </div>
      <div
        className={clsx(
          "relative flex items-center justify-center overflow-hidden rounded-[14px] bg-night-2 p-6 text-center",
          wellClassName
        )}
      >
        {src ? (
          <Image
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            loading={eager || priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            className="object-cover object-top"
          />
        ) : (
          <span
            aria-hidden="true"
            className="text-outline-light font-display text-[clamp(32px,4.6vw,64px)] leading-[1.25] font-black [--outline-fill:var(--color-night-2)]!"
          >
            {title}
          </span>
        )}
      </div>
    </div>
  );
}

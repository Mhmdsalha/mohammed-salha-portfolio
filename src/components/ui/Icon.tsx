import clsx from "clsx";

type IconProps = { className?: string };

/**
 * Arrow pointing in the reading direction: right in LTR, mirrored to point left in RTL (R2).
 * Decorative: the surrounding link or button carries the accessible name.
 */
export function ArrowIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
      focusable="false"
      className={clsx("shrink-0 rtl:-scale-x-100", className)}
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** Download arrow (not directional). Decorative. */
export function DownloadIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
      focusable="false"
      className={clsx("shrink-0", className)}
    >
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

/** Three-line menu icon (not directional). Decorative. */
export function MenuIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={clsx("shrink-0", className)}
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

/** Close cross (not directional). Decorative. */
export function CloseIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={clsx("shrink-0", className)}
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

const outline = (className?: string) => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  "aria-hidden": true,
  focusable: false,
  className: clsx("shrink-0", className)
});

/** Graduation cap (spec strip: specialty). Decorative. */
export function CapIcon({ className }: IconProps) {
  return (
    <svg {...outline(className)}>
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
    </svg>
  );
}

/** Code brackets (spec strip: role). Not mirrored: code reads left to right. Decorative. */
export function CodeIcon({ className }: IconProps) {
  return (
    <svg {...outline(className)}>
      <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
    </svg>
  );
}

/** Stacked layers (spec strip: core stack). Decorative. */
export function LayersIcon({ className }: IconProps) {
  return (
    <svg {...outline(className)}>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 13l9 5 9-5" />
    </svg>
  );
}

/** Map pin (spec strip: status and location). Decorative. */
export function PinIcon({ className }: IconProps) {
  return (
    <svg {...outline(className)}>
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

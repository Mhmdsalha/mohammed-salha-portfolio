/**
 * The design's text link (`.ulink`): a 2px underline that grows from the start side on hover and
 * keyboard focus. Used by the header links and the contact links (D-032, D-037). The underline sits
 * at the bottom of the padding box; add `bg-origin-content` to keep it by the text when the link has
 * vertical padding for a larger touch target.
 */
export const UNDERLINE_LINK =
  "bg-[linear-gradient(currentColor,currentColor)] bg-[length:0_2px] bg-no-repeat [background-position:100%_100%] hover:bg-[length:100%_2px] focus-visible:bg-[length:100%_2px] ltr:[background-position:0_100%] motion-safe:transition-[background-size] motion-safe:duration-[400ms] motion-safe:ease-reveal";

# Decisions

Owned by A0. Every decision that changes or fills a gap in [PLAN.md](PLAN.md) is recorded here. Status: **Accepted** (agents follow it) · **Open** (needs the owner's answer before the named ticket starts).

---

## D-001 Phase numbering — Accepted (2026-11-20)

The plan names "seven phases (0 to 6)" but labels tickets P0, D1, P2, P3, P4, D5. Mapping used in TASKS.md: 0 tooling and clean-up, 1 security and data, 2 design system, 3 content and i18n, 4 public site, 5 dashboard, 6 launch.

## D-002 Category migration breaks on existing `pos` / `other` rows — Resolved (2026-11-23, D-028)

Code today allows `salla | webapp | pos | other` (`src/types/index.ts`, `src/actions/projects.ts`). The draft `0002_rebuild.sql` remaps only `salla`, then adds `check (category in ('webapp','system','platform','store'))`, so any `pos` or `other` row makes the migration fail.

Proposal: `pos → system`, `other → webapp`, run before the constraint is added, inside one transaction. **Owner (2026-11-23): confirmed**, with `salla → store`. Implemented in `0002_rebuild.sql` (D-028).

## D-003 No baseline migration exists — Accepted

There is no `supabase/` folder; the current schema lives only in README.md. A1 writes `supabase/migrations/0000_baseline.sql` (idempotent `create table if not exists`, matching README) so `0002_rebuild.sql` applies to a fresh database as well as production. (Renamed from `0001_baseline.sql`: D1-1 took `0001` for `login_attempts`; see D-018.)

## D-004 Unpublished and GitHub-less projects stay publicly readable — Accepted

> **Changed by D-041 (2026-12-12):** the policy is now `using (published)`; a GitHub repository is optional.

The existing policy `"Public read" ... using (true)` lets anyone read every row through the public Supabase REST endpoint with the anon key, so `published = false` would hide a project from the site but not from the API. In `0002_rebuild.sql`:

- `published boolean not null default true`.
- Replace the policy with `using (published and github_url is not null)`; this also enforces "only projects with a GitHub repository are shown" at the database.
- The redundant `"Service role full access"` policy can stay (service role bypasses RLS anyway).

## D-005 Site settings and CV storage — Accepted unless the owner objects

Settings are stored today as `settings.json` in the `site-settings` Storage bucket (`src/lib/site-settings.ts`); the plan does not mention this. Decision:

- Move settings to a single-row `site_settings` table in `0002_rebuild.sql` (RLS: anon select, service role write), tagged `settings` for revalidation.
- CV is stored in a `cv` bucket and served by a route handler at `/cv.pdf` (A5 owns the handler under D5-5; A1 owns the upload action).

## D-006 Auth implementation choices — Accepted

- jose-signed JWT, not Supabase Auth: there is one admin and no user table.
- `bcryptjs` (pure JS) instead of native `bcrypt`, so no native build on Vercel. `compare` runs in the server action (Node runtime), never in middleware.
- Rate limit backed by a Supabase `login_attempts` table (no new vendor account). Key: IP from `x-forwarded-for` (first hop) on Vercel.
- Cookie moves from `path=/dashboard` to `path=/`, `sameSite=strict`, 8 h expiry, as in the plan.
- `requireAdmin()` lives in `src/lib/auth/` and returns/throws a 401-equivalent result for actions; pages use a redirecting variant.

## D-007 bcrypt hash in env files is mangled by `$` expansion — Accepted

Next.js loads `.env*` files with variable expansion, so a value like `$2b$12$abc…` is read as variable references and silently truncated, and every login fails. Store the hash base64-encoded as `DASHBOARD_PASSWORD_HASH` and decode it in `src/lib/env.ts`; the Zod env schema checks it decodes to a `$2` prefix. A1 documents the one-line hash command in README.

## D-008 Tagged caching with Supabase — Accepted

`supabase-js` calls are not tagged automatically, and `createServerSupabaseClient()` reads `cookies()`, which cannot run inside a cached function. The public data API wraps each read in `unstable_cache(fn, key, { tags: [...] })` and uses a cookie-less anon client. Dashboard reads stay uncached and use the service-role client after `requireAdmin()`.

## D-009 Risks added to the register — Accepted

| #   | Likely bug                                                                                                           | Where                                 | Prevention                                                                                     | Catching test                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| R16 | bcrypt hash truncated by `$` expansion; login always fails                                                           | Env, D1-1                             | D-007 (base64)                                                                                 | Unit test on env parsing with a real hash                                    |
| R17 | Unpublished project readable (GitHub is optional since D-041) via the anon REST API                                  | RLS, D1-2                             | D-004 policy                                                                                   | Integration test: anon `select` on an unpublished row returns nothing        |
| R18 | `cookies()` called inside a cached data function, so the build fails or caching is silently off                      | Data API, D1-4                        | D-008                                                                                          | Build in CI + e2e for R7                                                     |
| R19 | Framer Motion's full bundle blows the 180 KB JS budget                                                               | Public site                           | CSS-first motion (D-013); if Framer Motion is used, `LazyMotion` + `domAnimation` + `m.*` only | Lighthouse CI JS budget                                                      |
| R20 | `-webkit-text-stroke` outline text shows seams where Arabic glyphs join, or vanishes in forced-colours mode          | Hero h1, section h2s, footer wordmark | Check Alexandria at 800/900; `forced-colors` fallback to solid text                            | Visual snapshot at 360 and 1280 px, AR and EN                                |
| R21 | Logo, ring text or physical-direction keyframes copied from the RTL-only mockup animate from the wrong side in `/en` | All sections                          | SPEC.md §3 and V-2                                                                             | Visual snapshots of `/en` mid-animation (animations paused at a fixed frame) |

## D-010 Ownership gaps — Accepted

Files no agent owned in the roster are assigned here. Only the named owner edits them; anyone else files a request with A0.

| File(s)                                                                                                                                                      | Owner                          | Reason                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/layout.tsx`, `src/app/page.tsx`, `src/i18n/*`                                                                                                       | A4                             | Locale plumbing (P3-2)                                                                                                                 |
| Route-group root layouts `src/app/(site)/`, `src/app/(dashboard)/`                                                                                           | A4 creates, A3 / A5 fill       | `<html lang dir>` must come from the locale while the dashboard stays outside `[locale]`; this needs two root layouts via route groups |
| `next.config.ts`, `src/types/*`, `src/lib/env.ts`, `src/lib/projects.ts`, `src/lib/site-settings.ts`, `src/data/*`, `scripts/*`, `.env.example`, `README.md` | A1                             | Data, env and config                                                                                                                   |
| `package.json`, `package-lock.json`                                                                                                                          | Ticket owner, serialised by A0 | Merge one dependency change at a time to avoid lockfile conflicts                                                                      |

## D-011 Open questions for the owner

1. **D-002** category mapping for `pos` and `other`.
2. ~~**Design source**~~: received 2026-11-20, stored at `docs/design/editorial-cv/`, spec in `docs/design/SPEC.md` (D-012).
3. ~~**CV text**~~: received 2026-11-20, summarised in `docs/CONTENT.md`. Still needed: real project screenshots before P4-4, and answers to CONTENT.md C-1 to C-10.
4. **Supabase access:** who applies migrations to production (L-1), and is there a staging project for e2e tests?
5. **GitHub URLs** for Arzaq, Saree3, the graduation project and Al-Amanah (CONTENT.md, Project inventory). Without them, only Al-Nakhba is publishable and the featured carousel is empty.

## D-012 Design source of truth — Accepted (2026-11-20)

The approved artboard is the export in `docs/design/editorial-cv/Main.dc.html`; `docs/design/SPEC.md` lists its tokens, sections and the required deviations V-1 to V-12. A7 reviews against both. The runtime JS from the export is not committed because the repo-wide `eslint` run lints it and fails; P0-1 should add `docs/design/**` to the ESLint and Prettier ignores.

## D-013 Motion: CSS first, Framer Motion only where needed — Accepted (changes PLAN Tech decisions)

Every effect in the mockup is plain CSS (keyframes, transitions, `animation-timeline: view()`), including scroll reveals. Rebuilding them in Framer Motion would add about 30 KB+ of JS and move work onto the main thread. Decision:

- A2 implements entrances, hover effects, rings, marquee, word cycle and scroll reveals as CSS utilities and keyframes in `globals.css`, gated by `prefers-reduced-motion`.
- Scroll reveals use `animation-timeline: view()` inside `@supports`; browsers without support show content without animation (never hidden).
- Framer Motion is added only if a component needs enter/exit sequencing CSS cannot do (likely candidate: carousel slide change). It then goes through `LazyMotion` (R19).
- `src/lib/motion.ts` still exists: shared durations, easings and the `useReducedMotion` gate for JS timers (carousel autoplay, clock).

## D-014 Content rules — Accepted

The CV is the source of truth for facts; the mockup for tone and structure (see `docs/CONTENT.md`). Contact details are dashboard settings, not copy. The CV PDF itself stays out of the repo; it is uploaded through the dashboard (D5-5) and served at `/cv.pdf`.

## D-015 Seed data contradicts the scope — Accepted

`scripts/seed-projects.mjs` seeds three Salla stores (Lamsa, Oud, Lolo) and leaves `github_url` null for Arzaq and Saree3, although the CV links both repos. P0-3 removes the Salla rows from the seed; D1-2 adds the missing projects once the owner supplies URLs (D-011 item 5). Under D-004's policy, rows without a GitHub URL are invisible to the public site.

## D-016 Portrait asset — Accepted

Use the design's 45 KB cut-out WebP (`docs/design/editorial-cv/assets/…webp`) as the hero portrait, copied into `public/images/` by A3 in P4-2. P0-3 deletes the three old PNGs (4.3 MB).

## D-017 Tooling conventions from P0-1 — Accepted (2026-11-20)

- **One-time reformat:** P0-1 ran Prettier over the whole repo (30 files, formatting only) before any parallel work starts, so later PRs carry no formatting noise. Style keeps the existing code's choices: double quotes, semicolons, no trailing commas, 100-column lines.
- **Merge method exception:** PR #1 merges with a **merge commit**, not squash or rebase, so the reformat commit keeps the hash listed in `.git-blame-ignore-revs`. Every other PR squash-merges as planned.
- **Line endings:** `.gitattributes` forces LF in the working copy; without it, Windows checkouts get CRLF and `prettier --check` fails locally. It does not rewrite files already checked out: an existing Windows clone with `core.autocrlf=true` needs one re-checkout on a clean tree, `git rm --cached -r . && git reset --hard`.
- **Lint:** `npm run lint` fails on any warning. `no-console` (except `warn`/`error`) applies to `src/**` and `middleware.ts`; CLI scripts under `scripts/` may print. ESLint and `tsc` skip `.claude/**` (agent worktrees). lint-staged passes `--no-warn-ignored`, so staging an ignored file never blocks a commit.
- **Node:** 22 (`.nvmrc`, `engines: "22.x"`), so Vercel picks the same major as CI.
- **Build warnings:** CI fails if `next build` prints a `⚠` line (QA gate 1); Next itself exits 0 on warnings.
- **Vitest:** `vitest.config.mts` (ESM, so Vite loads it without warnings); tests live in `tests/**` (A6) and may sit next to code; both `.test.ts` and `.test.tsx` run.
- **Prettier scope:** everything except `docs/design/**` (the mockup export), so the planning docs are format-checked too.
- **CI build without secrets:** the CI build runs with no Supabase env and currently passes on the mock fallback. When D1-2 removes the fallback and R12 makes missing env fail the build, CI needs either repository secrets or explicit dummy values; A1 and A6 settle this in D1-2.
- **Pre-commit:** Husky runs `lint-staged` (ESLint `--fix` + Prettier on staged files). Typecheck and tests run in CI, not in the hook, to keep commits fast.

## D-018 How D1-1 was built — Accepted (2026-11-20)

- **Guard shape:** `requireAdmin()` returns `null` for a valid session or the `{ success: false, message: "Unauthorized." }` result, so the first two lines of every action are `const denied = await requireAdmin(); if (denied) return denied;`. It does not throw, because the dashboard forms (A5) already render result objects and a thrown error would surface as an unhandled rejection. Pages use `requireAdminPage()` (redirects). `src/lib/dashboard-auth.ts` stays as a one-line re-export so A5's pages need no edits.
- **Cookie:** renamed to `dashboard_session`. The old `dashboard_token` is never read; login, logout and the middleware clear it.
- **Fail closed:** without `SESSION_SECRET` (32+ chars), a valid `DASHBOARD_PASSWORD_HASH`, or a reachable `login_attempts` table, login is refused and every dashboard page redirects to login. This makes deploying D1-1 safe even before the env vars are set: the dashboard is locked, not open. It also means local dashboard login needs Supabase env and the migration applied.
- **Migrations:** `0000_baseline` (D1-2), `0001_login_attempts` (D1-1), `0002_rebuild` (D1-2), applied in name order.
- **Rate limit (revised after A7 review):** every attempt is recorded **before** the password is checked, through one Postgres function, `register_login_attempt`, that takes an advisory lock, inserts the attempt and returns the counts including it. A parallel burst is therefore counted in full: the 6th and later attempts are refused without running bcrypt. Limits: 5 attempts per client and 100 from all clients per 15 minutes. A missing table or function, or any unexpected result, is an error, so login fails closed; nothing reads "no answer" as "zero attempts".
- **Lockout resistance (re-review N1):** an attempt from a client already at 5 is refused **without being stored**, and each client counts for at most 5 in the global total. One address can never lock the admin out on its own; doing so takes 20 addresses each at their limit, and only for as long as they keep it up. If it happens, unlock by running `delete from public.login_attempts;` in the Supabase SQL editor.
- **Client key:** the IP only on Vercel (`VERCEL=1`), where `x-real-ip` / `x-forwarded-for` are set by the platform; anywhere else these headers are client-controlled, so all clients share one bucket. Consequence: if Vercel's "Automatically expose System Environment Variables" setting is off, or the app runs anywhere else, every visitor shares one bucket and 5 bad attempts by anyone lock the login for 15 minutes. Keep that setting on (it is the default). Stored as a salted SHA-256 hash; the salt is `SESSION_SECRET`, so rotating it also resets every bucket.
- **Sessions are stateless:** logout clears the cookie, but a stolen token stays valid until it expires (8 h; `maxTokenAge` also refuses any token older than 8 h whatever its `exp`). Rotating `SESSION_SECRET` ends every session at once, as PLAN.md intends.
- **Middleware location:** with an `src/app` directory Next only loads `src/middleware.ts`; the old root `middleware.ts` was never compiled (A7 finding, also true before D1-1). It now lives in `src/`, and `npm run build` fails through `scripts/check-build.mjs` (`postbuild`) if the middleware manifest is empty. The check runs only through `npm run build`: keep Vercel's Build Command at its default (`npm run build`), because overriding it to `next build` silently skips the check. It also assumes the default `.next` output directory. jose is imported from `jose/jwt/sign` and `jose/jwt/verify` only, because its main entry pulls in compression APIs the Edge runtime lacks and triggers build warnings.
- **Middleware rewrite** also removed the dead branch from audit C1 (part of P0-3).
- **E2E proof:** Vitest covers the middleware (8 forged-token variants), every exported action without and with forged sessions (a missing guard fails the test), a 30-request parallel burst, the store's error handling, and the migration SQL itself, run in PGlite (real Postgres in WASM) including role permissions. HTTP probes against a production build confirmed both layers: forged cookies on dashboard pages get a 307 to login with the cookie cleared; a server action POSTed to a public route is forwarded by Next to its dashboard page, where the middleware stops it before it runs. The Playwright version of the "Attacker" path lands with P0-2, which sets Playwright up.
- **Verified on production (2026-11-20):** a forged `dashboard_token=authenticated` cookie on `/dashboard` got a 307 to login with both cookies cleared; 7 empty-password logins returned "Invalid password." five times, then "Too many attempts." twice; `login_attempts` held 5 rows (refused attempts not stored). The test rows were deleted afterwards. Per-IP bucketing on Vercel was not separately verified (all attempts came from one address).

## D-019 Playwright setup and baseline (P0-2) — Accepted (2026-11-20)

- **Two projects** in `playwright.config.ts`: `e2e` (behaviour tests, `npm run e2e`) and `baseline` (`npm run e2e:baseline`, opt-in through `CAPTURE_BASELINE`, so a plain `playwright test` never overwrites the committed baseline; partial runs never rewrite `metrics.json`). Both target `BASE_URL` (default `http://localhost:3000`), so the same tests run against a local build, a Vercel preview or production.
- **Browser:** `PW_CHANNEL=msedge` uses the installed Edge locally, avoiding a separate browser download. CI does not run e2e yet; when it does (backlog) it installs Playwright's Chromium.
- **Baseline images are references, not snapshots:** full-page JPEGs (quality 60, 2.5 MB total) of the pre-rebuild site, plus `metrics.json` and a Lighthouse summary. Pixel-diff visual tests (QA gate 3) start with the new design in P4, with PNG snapshots stored by Playwright.
- **Attacker path in a browser:** `e2e/security.spec.ts` checks forged cookies (legacy constant, `alg:none`, garbage) and no cookie on three dashboard routes, plus the locale-prefixed redirect. It makes no login attempts, so it never touches the rate limit and is safe to run against production.
- **Not in CI yet:** e2e needs a running deployment. Wiring `npm run e2e` to the Vercel preview URL in CI is a follow-up for A6 (backlog).

## D-020 P0-3 scope: what the clean-up removes now and what waits — Accepted (2026-11-20)

Numbered D-020 because D-019 is on the open P0-2 branch.

- **Removed:** the two unused avatar PNGs (3.2 MB) and the unused `LenosGX.ttf` (264 KB); `src/lib/upload.ts` and `src/lib/supabase/client.ts`, the browser anon-key upload path (audit A4) and its only caller; the three Salla stores (Lamsa, Oud, Lolo) from `scripts/seed-projects.mjs` and `src/data/mock-projects.ts`. The dead middleware branch went with D1-1.
- **`public/` went from 4.7 MB to 1.2 MB, not yet under 300 KB.** What remains is in use by the current site: `mohammed-avatar-hero.png` (1.0 MB, the hero) and three local fonts (189 KB). They go with P4-10, which swaps the new home page in (D-023; P4-2 builds the hero on a preview route, so the old hero still uses the PNG), and with the last old component using the local fonts. The 300 KB criterion is checked again after P2-1 and P4-2.
- **"No salla string in repo" is not met by P0-3 alone**, because the remaining mentions belong to other owners or need a data migration:
  - Copy in `HeroSection`, `AboutSection`, `ServicesSection`, `ProjectFilter` and the message files (A3/A4): removed when P3-1 and P4 rewrite them.
  - Site metadata (A4): done in P3-2 (titles and descriptions now come from `site.meta`, D-026).
  - The `salla` category in `src/types`, the project Zod schema and the dashboard form, plus the Salla rows in the production database (Lamsa and Lolo are still live on the site): D1-2, together with the category migration (D-002), because dropping the enum before the rows are remapped would break editing those projects. Deleting production rows needs the owner's confirmation.
  - **Ownership exception (A7 review):** removing `salla` from `ProjectCategory` makes `src/components/projects/ProjectFilter.tsx` (A3; its `Record<Filter, …>` has a `salla` key) and `src/components/dashboard/ProjectForm.tsx` (A5; enum, default value and option) fail to compile. D1-2 may edit only those `salla` references in both files, in the same PR, so typecheck never breaks between tickets.
  - Mentions in `docs/` are intentional (they describe the rule).
- **Check:** `git grep -il salla -- src scripts` must be empty once P3-1, P4 and D1-2 are merged. Each follow-up is written into its ticket's acceptance in TASKS.md, and L-2 runs the final check; P0-3 stays "partial" until then.
- **Unused code outside A1's files**, found in review: `src/components/projects/ProjectCardFeatured.tsx` and `src/components/dashboard/DeleteModal.tsx` have no importers. They go with P4 (A3) and D5-6 (A5).
- **Risk note:** deleting `upload.ts` removes dead code, not the risk. The anon key is public by design, so only the Storage bucket policies stop anonymous uploads; that check is L-1 (launch checklist).

## D-021 Design tokens and fonts (P2-1) — Accepted (2026-11-20)

D-019 and D-020 were taken by P0-2 and P0-3 while this was open.

- **Tokens** live in one `@theme static` block at the top of `src/app/globals.css`, using the names from `docs/design/SPEC.md` §1: colours (`paper`, `line`, `ink-2…5`, `night-*`, `accent`, `on-accent`); families (`font-display`, `font-body`, `font-label`); a named type scale with line-heights (`text-hero`, `text-section`, `text-statement`, `text-contact`, `text-wordmark`, `text-slide-title`, `text-row-title`, `text-rotator`, `text-closing`, `text-lead`, `text-marquee`, `text-frame-title`); `max-w-page`, `px-gutter`, `py-section`; `rounded-frame/tile/tab/box`; `shadow-lift`, `shadow-portrait`; `--stroke-outline` (1.5px) and `--stroke-outline-thin` (1.2px) for outlined text; `ease-reveal/sweep/pop`. `static` keeps every token as a CSS variable even before a utility uses it. Durations live in `src/lib/motion.ts` (P2-2).
- **No clashes with the old site:** every name is new (the old `--neon`, `--bg-*`, `--radius-card`, `font-mono` stay untouched), so today's site looks the same until each P4 section replaces its old component. The old block in `globals.css` is marked and goes with the last P4 ticket.
- **Fonts:** `src/app/fonts.ts` loads Alexandria (500/700/800/900), IBM Plex Sans Arabic (400/500/600/700) and IBM Plex Mono (500), the weights the design uses, with `next/font/google`, Arabic + Latin subsets, `display: swap` and metric-matched fallbacks. Their variables are set on `<html>`, and each family token gives its `var()` a fallback so it stays valid outside `<html>`. `font-label` falls back to Plex Arabic because Plex Mono has no Arabic glyphs (the design sets Arabic in the label face). **`preload: false`** for now, so the current site does not download fonts it does not use (verified in a browser: requests are identical to `main`); P4-2 turns preload on for the hero's families. The three local fonts in `public/fonts/` stay until the old components that use them are gone.
- **Enforcement:** `npm run lint` (and so CI) also runs `scripts/design-tokens.mjs` over every `src/**/*.{js,jsx,ts,tsx,mjs,cjs,css}` file except `globals.css` and `fonts.ts`. It fails on: hex colours (also inside Tailwind arbitrary values such as `border-[1.5px_solid_#141414]`); `rgb/hsl/hwb/lab/lch/oklch/oklab()` with literal channels, any case; `color()` with a colour space; Tailwind palette utilities (`text-white`, `bg-black`, `text-red-500`…); named colours in `color:`/`background:`-style declarations; any `font-family`/`fontFamily`/`font-[…]` declaration; any `next/font` import. Comments are ignored, and so are link targets (`href="#add"`, `` `${path}#id` ``). Colours derived from tokens (`color-mix(…var(--color-ink)…)`, `rgb(from var(…) …)`) pass. **Known limits:** a hex-looking id used outside an `href` (e.g. `querySelector('#add')`) is flagged, and a named colour used as a bare string outside a colour declaration is not. The 29 old files that already break the rule are in `scripts/design-tokens-legacy.json`; the check fails when a listed file becomes clean or is deleted, so the list only shrinks. Public-site files leave the list with P4; dashboard files with the D5 tickets that touch them (the dashboard keeps its own look under the non-goals, so D5-6 decides whether to tokenise or keep them listed). Unit-tested in `tests/unit/design-tokens.test.ts`, including every bypass the review found.
- **CLS 0:** no element uses the new fonts yet, so CLS is unchanged by this ticket (baseline 0.001 / 0.008). It is measured again when P4-2 first applies them.
- **Layout ownership:** `src/app/layout.tsx` (A4, D-010) only gains the font-variable class on `<html>`; P3-2 restructures it.
- **Tailwind sources:** `globals.css` excludes `tests/`, `e2e/`, `scripts/` and `docs/` with `@source not`, so class names in test strings and docs never add utilities to the production CSS.

## D-022 Design primitives and motion (P2-2) — Accepted (2026-11-21)

- **Primitives** in `src/components/ui/`, all server components and CSS-only (D-013), so they add no client JavaScript:
  - `Button`: accent / ink / ghost, sizes sm 44px, md 48px, lg 54px (all ≥ 44px touch targets); renders a Next `<Link>` when `href` is set; optional `arrow` or `download` icon.
  - `Tag`: accent / outline / chip pills with `dir="auto"` (R15).
  - `SectionHeader`: numbered eyebrow, heading with optional outlined words, aside slot, light/dark tone.
  - `Reveal`: scroll reveal through `animation-timeline: view()`, visible without support.
  - `LineReveal`: hero-style lines rising out of a clip with 0.08em/0.14em padding for Arabic (R3) and a space between lines for screen readers.
  - `Marquee`: always LTR, two copies for a seamless loop (the second hidden from assistive tech), `overflow-hidden` (R4). Each copy repeats the items (`repeat`, default 2) so it stays wider than the screen up to about 3,800px; a single run left a blank band at 1920px and wider (A7 review). Pauses on hover, on focus inside, and with a 44px pause control: a real checkbox, so it works by keyboard and touch with no JavaScript (WCAG 2.2.2). The control is hidden under reduced motion, where nothing moves. Needs a localised `pauseLabel`.
- **Motion tokens** in `globals.css`: `animate-line-rise`, `animate-fade-up`, `animate-rule-draw`, `animate-marquee`, plus the `reveal-on-scroll`, `text-outline` and `text-outline-light` utilities. `src/lib/motion.ts` holds the matching durations (carousel 6.5 s, word cycle 10 s, marquee 30 s, clock 30 s), staggers and easing names; it is server-safe. The reduced-motion hook for JavaScript timers is in `src/lib/use-reduced-motion.ts` (client only). Next refuses a server import of any module that contains a hook, so the two must stay split. On the server the hook returns "reduce", so nothing autoplays before hydration.
- **Reduced motion (R13):** hover movement and transitions are declared only under `motion-safe:`, so with reduced motion they do not exist. The first version used `motion-reduce:` overrides, and one of them lost to a later direction rule: the arrow still slid 4px on hover (A7 review). Animations use `motion-reduce:animate-none`, and the existing global rule in `globals.css` cuts anything else to 0.001ms. Browser tests now hover under reduced motion and check that nothing moves.
- **RTL/LTR (R2, R21):** `rtl:` and `ltr:` are redefined with `@custom-variant` to use `:dir()`, the element's real direction. Tailwind's default matched any `[dir="rtl"]` ancestor, so both variants applied inside an LTR block nested in an RTL page. The arrow icon points to the line end in LTR and is mirrored with `rtl:-scale-x-100`; its hover nudge moves 4px toward the reading direction. Browser tests check both page directions and a nested block. Every animation is vertical or LTR-only (marquee), so nothing else needs mirroring.
- **Outlined text and Arabic seams (R20 confirmed):** a plain `-webkit-text-stroke` draws visible seams where connected Arabic letters overlap (seen in Alexandria at 900). The `text-outline` utilities paint the stroke first and then fill the letters with the background colour (`paint-order: stroke fill`, stroke doubled to 3px because the fill covers its inner half). This hides the inner overlaps; on screen at 1280px the visible outline is about 1.5px, as in the design. Fallbacks: solid text in forced-colours mode and without text-stroke support. **Limits (A7 review):** CSS can only test whether `paint-order` parses, not whether a browser applies it to HTML text. A browser that parses it but ignores it would show a heavy 3px outline with the seams back. Current Chrome, Edge, Firefox and Safari apply it; Firefox and Safari were not checked by hand. **Consequence:** outlined text must sit on the colour given as `--outline-fill` (paper by default, ink for `text-outline-light`); on any other background the letters show as filled blocks.
- **Demo page** `/dev/ui`: every primitive in RTL and LTR, plus a block in the opposite direction nested in each. It returns a plain 404 in production (no demo title; checked on a production build) and is `noindex` in development. Its utility classes are part of the site-wide CSS (about 7.5 KB raw, A7 review); accepted, because the P4 sections will use most of the same utilities.
- **Design sizes** (A7 review): ghost buttons use the design's 26px (lg) and 22px (md) padding and a 1.5px border; the small ghost pill is 14px with a 1px border. Outline tags are 5px/14px and chips 5px/11px, so every md pill is the same height. Colour transitions on ghost buttons and chips use the design's default `ease`. `SectionHeader` has no outer margin: each section sets it (36, 32 or 40px in the design).
- **Tests:** 16 render tests (`tests/unit/ui-primitives.test.tsx`) and 12 browser tests (`e2e/ui-primitives.spec.ts`, against `next dev`). The page tests skip where `/dev/ui` is a 404; the last test checks that 404 is plain. E2E is not in CI yet (D-019 backlog), so run it locally. The browser tests check:
  - motion on and off with reduced motion, including hovering a button under reduced motion;
  - arrow mirroring and hover direction, in both page directions and in a nested block;
  - marquee pause on hover and with the keyboard-operated control, the control hidden under reduced motion, and a seamless loop at 1920px;
  - no horizontal scroll at 360px;
  - the Alexandria font loading;
  - the outline paint order.
- **Seen in the demo, for P4:** a mixed line such as "ومطوّر Full-Stack" can wrap with the Latin word split across lines at 360px. P4-2 should wrap Latin runs in `<bdi>`/`whitespace-nowrap` or choose break points. The old unlayered `[dir="rtl"] { font-family … }` rule in `globals.css` beats Tailwind utilities on any element that carries `dir`, so P4 sections must set `font-body` on a child of the `dir` element, until P3-2 moves `dir` to `<html>` and the old rule is removed.

## D-023 Build the new home page on a preview route; hero findings (P4-2) — Accepted (2026-11-21)

- **Preview route, not a live swap:** the new sections are assembled on `/[locale]/preview` (noindex, unlinked), one P4 ticket at a time. The live home page keeps the old design until **P4-10** swaps the preview in, so the live site never shows a light editorial hero on top of the old dark sections. P4-10 also:
  - deletes the old sections, components and `globals.css` block;
  - removes `mohammed-avatar-hero.png` (moved here from P4-2's P0-3 follow-up) and the old local fonts;
  - moves `fontVariables` to `<html>`.
- **Hero** (`src/components/sections/home/Hero.tsx`): a server component, CSS-only motion, with copy in `home.hero` in both message files. A4's message files gained these keys under an A0 exception: the hero cannot ship without copy, and P3-1 will review them. It has:
  - the availability line with a pulsing dot;
  - `LineReveal` h1 (`id="hero-title"`, which labels the section), with the second line outlined;
  - rotating role words: animated words are `aria-hidden`, and one sentence is announced instead;
  - the lead paragraph;
  - two CTAs. The CV button points at `/cv.pdf`, which exists once D5-5 ships;
  - the portrait: the design's 45 KB WebP, clipped by a `rounded-full overflow-hidden` circle, `priority` + `fetchPriority="high"`, a scale-in that never starts transparent (V-1);
  - a rotating text ring and a dashed ring.
- **Bugs found in the browser while building:**
  1. In an RTL page the SVG ring text starts at the end of the path and runs off it, so nothing was drawn. The text now has `direction="ltr"`; Arabic still reads right-to-left by the bidi rules.
  2. While turning, the square ring SVGs' corners caused 10px of sideways scroll at 360px (R4). They are now clipped by a round wrapper. The test freezes them at 45°, the worst angle.
  3. `Button` now renders a plain `<a>` for real file types (pdf, images, docs) and `download` links; other links, domains and dotted routes keep `<Link>`.
  4. `LineReveal` lines get 0.06em of horizontal slack, so an outline at the end of a line is not shaved by the clip.
- **Ring text:** Arabic repeats the phrase three times to go round the circle (letter-spacing would break the joins, R3). English uses `textLength` with `lengthAdjust="spacing"` to fill it, as the design's 0.6 letter-spacing did. "Full-Stack" is spelt the same in the ring and the title.
- **Fonts were broken in the first version (A7 review).** Moving `fontVariables` from `<html>` to the page left the `static` family tokens resolving on `:root`, where the next/font variables did not exist, so everything rendered in Segoe UI and no web font loaded. The family tokens are now an `@theme inline` block: each `font-*` utility carries the `var()` chain and resolves on the element. Browser tests now check that the title is in Alexandria and the ring in IBM Plex Sans Arabic, and that both font files really loaded.
- **Font preloading:** only Alexandria is preloaded (one variable font, 2 files). Preloading IBM Plex Sans Arabic would add 8 files (about 220 KB) on mobile. **Windows builds emit no preloads at all:** Next 15.5 writes an empty `next-font-manifest.json` there, because it matches the loader path with `/` only (found by the reviewer). Linux builds (CI, Vercel) are unaffected, and nothing in this repo disables preloading.
- **LCP does not meet the 2.0 s budget.** Lighthouse 12.8.2, mobile, local production build with the fonts working, three runs each:

  | Page          | Performance | Accessibility | FCP    | LCP         | CLS | Font files |
  | ------------- | ----------- | ------------- | ------ | ----------- | --- | ---------- |
  | `/ar/preview` | 92          | 100           | 2.13 s | 3.01–3.02 s | 0   | 6          |
  | `/en/preview` | 96–97       | 100           | 1.38 s | 2.52–2.60 s | 0   | 3          |

  The live page's baseline was 65 / 62 performance and 2.9 / 3.4 s LCP. The earlier 2.1 s figure was measured with the fonts broken and is withdrawn. The LCP element is the decorative ring text. On the Arabic page, Lighthouse's simulated slow 4G counts the six font files the first paint needs (Arabic and Latin subsets of Alexandria and of Plex Arabic 400/600), which pushes FCP itself past 2.0 s. These are local Windows numbers without Alexandria's preload, so they are a pessimistic case. **Open for the owner** (P4-2 stays open): accept a higher LCP budget for `/ar`, or cut first-paint font bytes, for example by drawing the decorative ring in a system font, dropping a family or weight from the hero, or self-subsetting. Re-measure on the Vercel production build (Linux, with preloads) once merged. SEO 63 on the preview is expected (its own `noindex`). `/favicon.ico` is a 404 site-wide (P3-3).

- **Production measurement (2026-11-21, after PR #7 merged; Lighthouse 12.8.2 mobile against the Vercel deployment, 3 runs each):** `/ar/preview` performance 69–79, FCP 1.51–2.03 s, LCP 2.62–3.29 s; `/en/preview` 81–95, FCP 1.25–1.36 s, LCP 2.85–3.17 s. Accessibility 100, CLS ≤ 0.013. These runs go over the real internet and their blocking time varies with the measuring machine (0.1–1.15 s), so they are noisy. Vercel's Linux build does emit the font preloads (3 on the preview), which confirms the Windows-only manifest bug.
- **Correction: the font is not why LCP is late.** Drawing the ring in a system font changed nothing (local, 3 runs each: `/ar` LCP 3.0–3.4 s, `/en` 2.5–2.6 s, ring still the LCP element), so that change was reverted and the ring keeps the design font. In the unthrottled trace that Lighthouse simulates from, **first paint and LCP are the same moment: 0.53–0.59 s**. Nothing in the hero paints late. The simulated LCP is high because Lighthouse's mobile model counts every request that started before that paint as something the largest element waited for:

  |               | JavaScript       | CSS   | Fonts            | Images |
  | ------------- | ---------------- | ----- | ---------------- | ------ |
  | `/ar/preview` | 114 KB (8 files) | 16 KB | 158 KB (6 files) | 31 KB  |
  | `/en/preview` | 114 KB (8 files) | 16 KB | 59 KB (3 files)  | 31 KB  |

  The JavaScript is mostly the React and Next.js runtime (54 + 46 KB), which every page carries. The gap between the locales is fonts. **What moves the number:** less JavaScript and fewer font bytes before the first paint, not the ring's font. Concretely, P3-2 drops the old `[locale]` layout's client provider (`NextIntlClientProvider` with every message) and old `Background`, and P4-10 removes the old CSS and components. Fewer font files on `/ar` means, for example, not loading Alexandria's Latin subset only for "Full-Stack", or using one family on the first screen. **Budget decided in D-024:** real-visitor data (Vercel Speed Insights, mobile p75).

- **Local measuring pitfall:** `next dev` and `next start` share `.next`. Starting a dev server while a production server runs overwrites the built CSS, and pages then render in Times New Roman. One measurement was discarded for this reason. Never run both from the same checkout at once.
- **Tests:** `e2e/hero.spec.ts`, 10 tests, which run against production builds too. They check:
  - the portrait stays inside its circle at 360, 768, 1280 and 1920px in both locales;
  - no sideways scroll, with the rings frozen at their worst angle;
  - the accessible heading and words;
  - the LCP-safe portrait (high priority, preloaded, opacity 1 from the start);
  - motion is off under reduced motion and on otherwise;
  - the CV link is a plain download link;
  - `noindex`.

## D-024 LCP budget is measured on real visitors — Accepted (owner, 2026-11-21)

- **Decision:** the plan's "LCP < 2.0 s" means real visitors on mobile: the **75th percentile in Vercel Speed Insights**. Lighthouse's simulated mobile LCP does not count. D-023 shows why: in a real browser the hero's first paint and LCP coincide (about 0.55 s locally), but the simulation counts every request made before that paint, including the ~100 KB Next.js runtime that every page carries.
- **What stays in Lighthouse:** performance, accessibility, best-practices and SEO scores, CLS and the JavaScript budget (QA gate 4) are still checked with Lighthouse CI. Its LCP figure is reported for information and used to spot regressions, not as the pass mark.
- **Implementation:** `@vercel/speed-insights` is mounted in the root layout. The owner enables Speed Insights in the Vercel project (Speed Insights tab → Enable); until then the script loads but nothing is recorded. It sets no cookies and collects only anonymous performance metrics.
- **When it is checked:** field data needs real traffic on the real page, so the budget is checked after P4-10 makes the new design the live home page, and again at launch (L-2). P4-2's LCP criterion moves there; P4-2 is done.
- The levers in D-023 still apply, because simulated and real LCP both improve with less JavaScript and fewer font bytes before the first paint: P3-2 and P4-10 cleanup, and fewer first-screen font files on `/ar`.

## D-025 Message files and the no-hard-coded-copy rule (P3-1) — Accepted (2026-11-21, revised after A7 review)

- **Structure:** `site.*` holds what every page shares: `meta`, `nav`, `footer`, `errors`. `home.*` holds one key per section: `hero`, `spec`, `marquee`, `featured`, `archive`, `skills`, `education`, `contact`, the shared `projectLabels` / `projectLabelsShort` / `projectKinds` / `projectKindsShort`, and `project` for the case-study page. Project and skill text (names, descriptions, highlights) lives in the database in AR/EN columns (D1-2), not here. Contact values (email, phone, links) are dashboard settings, not copy (D-014).
- **Old keys removed:** `nav`, `hero`, `about`, `projects`, `services`, `contact` and `footer` were not read anywhere (the old components hard-code their copy), and they held Salla text. The old live pages are unchanged; their copy goes when P4-10 deletes them.
- **Copy sources:** the CV for facts; the design for tone and the Arabic phrasing (D-014). The owner's answers are in CONTENT.md (C-2, C-3, C-7). The education rows follow the design (4 rows; the graduation project is "منصة لإدارة المشاريع بتحديثات لحظية"). Adding the CV's years (C-9) is still the owner's call.
- **Notes for P4:**
  - `home.archive.countLabel` is the accessible label; the visible count stays the design's "(06)".
  - The archive tag is `projectLabelsShort` for training and graduation projects, and `projectKindsShort` otherwise. This gives the design's "تدريبي", "تخرج", "ويب" and "متجر".
  - `home.skills.total` is the text after the large number. It is pluralised on `count` and `areas`, both from the database.
  - The design's "مرّر على أي بطاقة لترى أين" (hover to see where) is dropped from the skills intro, because hover does not exist on touch and the "used in" line is always visible.
- **Checked by machine:**
  - **Typed keys:** `src/global.d.ts` types next-intl against `en.json`, so a missing or misspelt key fails `npm run typecheck`. This covers `getTranslations`/`useTranslations`, with or without a namespace, `t.rich`/`t.raw`/`t.has` and template-literal keys. next-intl 3 does **not** type the values passed in (a missing `{current}` compiles); the message test's formatting check partly covers that.
  - **No arrays in message files:** next-intl stops checking key names in any namespace that contains an array, so lists use numbered keys (`words.1`…). A test enforces this.
  - **`tests/unit/messages.test.ts`:** parses every message with the ICU parser. It checks:
    - AR and EN have the same keys and no empty values;
    - every message is valid ICU;
    - both languages use the same arguments and rich-text tags (`<latin>`, `<mark>`);
    - every Arabic plural has all six forms (zero, one, two, few, many, other);
    - each message formats for 0, 1, 2, 3, 11 and 100 with no braces left over;
    - no Arabic value equals the English one, except listed names and technologies;
    - no Salla copy.

    The review's breaks (an unclosed plural, a dropped `<mark>`, a missing zero form) all fail it, and a valid English plural passes.

  - **Lint, for the whole of `src/components/ui`, `src/components/site`, `src/components/sections/home` and `src/app/[locale]`:** the old-site files are listed in `ignores` until P4-10.
    - `react/jsx-no-literals` blocks text children; symbols such as ✦, — and · are allowed.
    - `no-restricted-syntax` blocks literal `aria-label`, `aria-description`, `alt`, `title` and `placeholder` values, and text picked by `cond ? "…" : "…"` or `cond && "…"`.
- **Acceptance "/ar and /en show zero untranslated strings":** this holds for the new site on `/[locale]/preview`, the only place the new copy is used. The live `/ar` and `/en` stay the old site until P4-10, which repeats the check on the final pages.

## D-026 Locale plumbing: one root layout per area (P3-2) — Accepted (2026-11-22)

- **No `app/layout.tsx`.** Each area is its own root layout and renders `<html>` with the right `lang` and `dir`, so `curl /ar` returns `<html lang="ar" dir="rtl">` from the first byte:
  - `src/app/[locale]/layout.tsx` for `/ar` (rtl) and `/en` (ltr);
  - `src/app/dashboard/layout.tsx` (English, ltr; A5's file, changed under an A0 exception so it can own `<html>`);
  - `src/app/dev/layout.tsx` (English, ltr, development only).

  Each imports `globals.css` itself. JetBrains Mono, the old site's and the dashboard's `font-mono`, moved into `src/app/fonts.ts` as `legacyMono`. `<SpeedInsights/>` is mounted in the locale layout only: the private dashboard needs no field data.

- **Routing** (`src/middleware.ts`, `src/lib/i18n/locales.ts`):
  - `/` redirects to `/ar` with a 307, temporary so a language-based choice can come later.
  - Any other top-level path outside `/ar`, `/en`, `/dashboard` and `/dev` (e.g. `/xyz`, `/apifoo`) moves to `/ar/xyz`, as next-intl does. Paths with a dot, `_`-prefixed paths and `/api/…` are left alone (static files, Next internals).
  - `/[locale]` takes only `ar` and `en` through the layout's `isLocale()` check. **No `dynamicParams = false`** (A7 review): Next 15.5 applies it to every child route and ignores a child's `dynamicParams = true` (`build/static-paths/app.js`: `segments.every(…dynamicParams !== false)`), so project pages would 404 for slugs added after the build once they are cached (D1-4, R7). Reproduced on a static build.
- **404s:**
  - **Unmatched URLs** (`/ar/xyz`, `/en/a/b`) render `src/app/global-not-found.tsx` on the server (`experimental.globalNotFound`): HTTP 404, `<html lang dir>`, the localised `site.errors` message and title, `noindex`, from the first byte. The middleware passes the URL's locale in the `x-site-locale` request header, always overwriting a visitor's own value. Trade-off: an experimental flag, and `/_not-found` is dynamic.
  - **`notFound()` thrown from a page or layout** (an unknown project slug; a dotted first segment such as `/cv.pdf` or `/x.txt` failing the layout's locale check) renders `src/app/[locale]/not-found.tsx`. **Known limit:** for a thrown `notFound()` Next 15.5 sends its error shell as the first HTML and renders the page on the client (React's server renderer has no error boundary, `app-render.js`). Visitors see the localised page (dotted paths get Next's plain English one), HTTP is 404, and a 404 needs no indexing. P4-9 revisits it with the designed error pages; P3-3 adds the real `robots.txt`, `sitemap.xml` and icon routes, and D5-5 the CV file.
  - The first version used a pass-through `app/layout.tsx` and then a `[locale]/[...rest]` catch-all; both put every unmatched URL through the error shell, a regression from `main` (A7 review).
- **Language switch keeps the page:** `switchLocalePath()` swaps the first segment, keeping any query and hash in its input (`/ar/projects/x` → `/en/projects/x`), and is unit-tested. The old header's switcher uses it now (client component, `hrefLang`) with `usePathname()`, which has no query or hash, so those are dropped there. The new header (P4-1) builds its link on the server with `localePath()` from `@/lib/seo` (D-032).
- **No `NextIntlClientProvider`:** every translation resolves on the server, so the message JSON is no longer embedded in every page. Client components that need copy get it as props (D-023 lever).
- **Metadata:** the title and description now come from `site.meta` per locale, so the site no longer advertises Salla (P0-3 / P3-3 follow-up). Open Graph, hreflang, the sitemap and robots stay in P3-3. The dashboard is `noindex`.
- **Tests:**
  - `tests/unit/locales.test.ts`.
  - `tests/unit/auth/middleware.test.ts` covers the redirects, the paths left alone, and the locale header including a forged one.
  - `e2e/locale.spec.ts` checks:
    - `<html lang dir>` on 5 routes;
    - the `/` and `/xyz` redirects;
    - the raw server HTML of unmatched-URL 404s;
    - what visitors see on every kind of 404;
    - the switch: it fails rather than skips without a project link, and it clicks through.
  - Hero and security suites pass. The forged-cookie test now leaves the login page before setting each cookie, because the sidebar's prefetches were deleting it mid-test (1 in 50 runs failed; 75/75 after the fix).

## D-027 SEO: metadata, hreflang, share cards, sitemap, robots, icons (P3-3) — Accepted (2026-11-22)

- **One origin for absolute URLs** (`src/lib/seo.ts`, `siteUrl()`): `NEXT_PUBLIC_SITE_URL` if set (for a future custom domain), else Vercel's `VERCEL_PROJECT_PRODUCTION_URL` on every deployment, else the production domain whenever `VERCEL` is set (in case its system variables are not exposed), and `http://localhost:3000` only off Vercel. Previews therefore point canonical links at production, never at themselves, and production can never say localhost (A7 review).
- **Metadata:**
  - The locale layout sets site-wide defaults: `metadataBase`, the title with a `%s — {siteName}` template, description, Open Graph (`ar_AR`/`en_US` plus the other as alternate, the 1200×630 card) and a `summary_large_image` Twitter card.
  - **Canonical, hreflang and `og:url` are set per page, never in the layout:** the layout's would be inherited by every page that forgets its own. The first version put `og:url` in the layout, so the preview and thrown 404s claimed the home URL (A7 review).
    - Home: canonical plus `ar`, `en` and `x-default` → `/ar`.
    - Project pages: their own title, a description cut to 160 characters, canonical and hreflang. `og:type` is `article`, and the image is the project's screenshot when it has an `https` thumbnail, else the site card.
    - The preview, the dashboard and the 404s are `noindex` and have no canonical.
  - Next replaces `openGraph`/`twitter` whole when a page sets them, so `socialMetadata()` always builds the full set.
  - New copy is in `site.meta`: `siteName`, `jobTitle`, `location` and `ogImageAlt`. The English description was shortened to 150 characters (it was 176).
  - Known and accepted: project thumbnails from Supabase have no `og:image` width or height, so Facebook may skip the image on a page's very first share. The favicon tag says `sizes="32x32"` (the ICO's first entry; it also holds 16 and 48).
- **Share cards and icons are rendered by the browser, not by `next/og`:** Satori draws Arabic letters unjoined (R3).
  - `/dev/brand` (development only, 404 in production) lays out the card in each language with the real fonts, tokens and portrait, plus the mark "م." (the logo's accent dot) on ink.
  - `node scripts/brand-images.mjs` (with `next dev` running) screenshots them to:
    - `public/og/{ar,en}.jpg`: 57 KB and 65 KB;
    - `src/app/icon.png`: 512px, transparent corners;
    - `src/app/apple-icon.png`: 180px, opaque;
    - `src/app/favicon.ico`: 32, 16 and 48px PNGs in one ICO, written by the script.
  - The files are committed; the build does not run the script. Re-run it when the name, role or portrait changes (P4-10). This also fixes the site-wide `/favicon.ico` 404 noted in D-023.
- **Structured data** (`src/lib/structured-data.ts`, `<JsonLd>`):
  - Home: a `ProfilePage` whose `mainEntity` is a `Person`, with name, the other language's name as `alternateName`, job title, description, portrait, URL, and `sameAs` from the dashboard's GitHub and LinkedIn settings (http/https only).
  - Project pages: a two-item `BreadcrumbList`.
  - No email or phone. The JSON is escaped so `<` can never close the script tag.
- **`/sitemap.xml`:**
  - Lists home and every project in both languages, each with `ar`/`en`/`x-default` alternates, and `lastmod` from `updated_at`.
  - Real data only (`fallbackToMock: false`): if the database fails it lists just the home pages, never the mock projects.
  - The Salla storefronts (category `salla`) are left out; they stay on the site until D1-2 removes them.
  - It reads the projects at request time, so dashboard changes show without a rebuild.
  - The preview, dashboard and dev pages are not listed.
- **`/robots.txt`:**
  - Allows everything except `/dashboard` and `/dev`, and names the sitemap.
  - The preview is not blocked, so crawlers can read its `noindex`.
  - On Vercel preview deployments (`VERCEL_ENV=preview`) it disallows everything.
- **Checks:**
  - Unit: 14 tests in `tests/unit/seo.test.ts`.
  - E2E: `e2e/seo.spec.ts` (7 tests on the served HTML: absolute URLs, one canonical, `og:url` equal to it; robots, sitemap, icons and cards; noindex pages without `og:url`). It passes with the locale, security and hero suites.
  - Lighthouse SEO: 100 on `/ar` and `/en`. Best practices: 96, from the Speed Insights script that only exists on Vercel.
  - **On production (2026-11-23, after merge):**
    - Served from `https://mohammed-salha-portfolio.vercel.app`: canonical, hreflang, `og:url` and `og:image` are absolute on the production domain; `robots.txt` names the production sitemap; the sitemap lists 10 URLs (no Salla, no mock data); the icons, both cards and the portrait return 200.
    - Google Rich Results Test: `/ar` has 1 valid Profile page, and `/en/projects/arzaq-marketplace` has 1 valid Breadcrumbs item, with no warnings.
    - Open Graph: Facebook's Sharing Debugger and LinkedIn's Post Inspector need a sign-in, so opengraph.xyz was used instead. On `/ar` it found 0 errors, 11 passes and 2 warnings: the image has no call-to-action (a marketing suggestion, ignored), and the 134-character description may be cut on mobile previews (accepted; search shows it whole). The Facebook preview shows the Arabic card correctly.
    - Still open for the owner: a first share on Facebook or LinkedIn from a signed-in account.
- **Budget:** the two cards add 122 KB to `public/`. After P4-10 removes the old avatar and fonts, `public/` is about 170 KB, under the 300 KB criterion.

## D-028 Data model rebuild and typed data API (D1-2) — Accepted (2026-11-23)

- **Owner decisions (2026-11-23):**
  - Categories: `salla → store`, `pos → system`, anything else → `webapp` (D-002).
  - GitHub links are filled in for Arzaq (`Mhmdsalha/arzaq`), Saree3 (`Mhmdsalha/saree3-pos-project`) and Oud (`Mhmdsalha/oud-store-design`). Oud is published as a `store`.
  - Lamsa and Lolo stay in the table but are **hidden**, not deleted: no repository was found (`lamsa-store-design` and `lolo-store-design` don't exist). Each one appears again by itself once its GitHub link is added in the dashboard. **Changed by D-041:** both are public without a link.
- **Migrations** (`supabase/migrations/`, applied in name order, each safe to re-run; after re-running 0002, run 0004 again, D-041):
  - `0000_baseline.sql`: the original `projects` table (D-003). Its open `"Public read"` policy is only created on a brand-new table with no policies, so re-running it after 0002 can never reopen hidden rows.
  - `0002_rebuild.sql`, in one transaction:
    1. The category mapping and the `webapp | system | platform | store` check.
    2. The GitHub links above (only where none is set).
    3. New columns: `label` (`training | graduation | applied`; Arzaq and Saree3 get `training`, C-2), `featured_order` (filled from the current order for featured rows), `highlights_ar/en text[] not null default '{}'` and `published boolean not null default true`.
    4. The original nullable columns become `not null` (`tags`, `images`, `featured`, `order_num`, `created_at`, `updated_at`).
    5. A trigger keeps `updated_at` current (the sitemap's `lastmod`).
    6. Public read is now `published and github_url is not null` for `anon` and `authenticated` (D-004, R17). **Changed by 0004 (D-041).**
    7. `skills` and `project_skills` tables. Every skill is public; a project–skill link is public only when its project is, because the policy's subquery runs under the caller's row-level security.
    8. Write privileges on all three tables are revoked from `anon` and `authenticated`. Supabase grants them every privilege by default, so until now only row-level security stopped writes.
    9. **Hand-made table:** an early attempt to apply the migration did not reach the database (it was never run), so nothing changed. The live table was set up by hand in the dashboard and may differ from `0000_baseline`, so the migration no longer assumes names:
       - it drops every check constraint that mentions `category`, whatever its name, before remapping;
       - it drops every policy on `projects` for `anon`, `authenticated` or `public` (any command), whatever its name, before creating its one read policy. Writes go through the service role only;
       - the `updated_at` trigger function has a name of its own (`projects_touch_updated_at`), so an existing `set_updated_at()` is never replaced.
    10. **Guard:** at the end, any public policy other than ours raises an exception and rolls everything back.
    11. `lock_timeout` is 10 s, so a held lock fails the migration instead of queuing the site's reads behind it.
  - Re-running is safe but not a no-op: a project featured since the last run gets a `featured_order`. Hidden featured projects keep a carousel position; the public query skips them.
  - **Order of release:** apply `0002` in the Supabase SQL editor **before** merging the code.
    - The new code reads the new columns: before the migration, a preview of it returns 500 on pages that show data.
    - The old code keeps working on the new schema: it reads with `*`, and row-level security hides Lamsa and Lolo. Its components only print the category text, so nothing crashes.
    - Until the merge, the old dashboard cannot list the two hidden stores. Its form cannot save Oud or Saree3 either, because `store` and `system` fail its old enum. The old "Salla Stores" and "POS Systems" filter tabs are empty.
    - **Before running (read-only, SQL editor):**
      ```sql
      select policyname, roles, cmd, qual from pg_policies where schemaname = 'public' and tablename = 'projects';
      select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.projects'::regclass;
      select tgname from pg_trigger where tgrelid = 'public.projects'::regclass and not tgisinternal;
      ```
      Expected: only `Public read` and `Service role full access`; only the primary key and the slug unique constraint; no triggers.
      If the editor shows an error mid-run, run `rollback;` before anything else.
    - **After running:** as anon, `GET /rest/v1/projects?select=slug` returns 5 slugs, without Lamsa or Lolo.
  - Site settings stay in Storage for now. D-005's `site_settings` table moves to D5-5, the ticket that rebuilds the settings page. `getSiteSettings()` still returns defaults on any Storage error; D5-5 makes that throw too.
  - `scripts/seed-projects.mjs` matches the new model (Saree3 `system`, the real GitHub links, labels, Arzaq featured). It now only **adds** missing projects (`ignoreDuplicates`); it never overwrites a row edited in the dashboard. Before, it reset thumbnails to null.
- **Generated types:** `npm run db:types` (`scripts/gen-db-types.mjs`) writes `src/types/database.ts` in the format `supabase gen types typescript` uses.
  - It runs every migration in PGlite and reads the tables, columns, foreign keys and functions back from the catalog, so it needs no Supabase login or Docker.
  - A unit test fails if the committed file differs from the generated one.
  - `src/types` derives `Project` and `Skill` from it and narrows the check-constrained text columns to unions (`PROJECT_CATEGORIES`, `PROJECT_LABELS`, `SKILL_CATEGORIES`).
  - Both Supabase clients are typed with it; the hand-written `Database` type in `admin.ts` is gone.
- **Public data API** (`src/lib/projects.ts`):
  - Functions: `getProjects`, `getFeatured` (by `featured_order`), `getProjectBySlug` (`.eq("slug")` and `maybeSingle`, not a scan of all projects) and `getSkills` (with each skill's public project slugs).
  - They read with a cookie-less anon client (`src/lib/supabase/public.ts`, D-008). Row-level security decides what is public.
  - The `@supabase/ssr` cookie client and its dependency are removed. With supabase-js 2.108 it lost the row types, and public reads never needed cookies. The login rate limit's store no longer needs a cast: the generated types cover `register_login_attempt`.
  - **A database error throws `DataError`; it never falls back to mock data.**
  - Mock projects are used only when no Supabase env is set at all (local development, CI builds), and never on Vercel, where a missing env throws too.
  - Rows are checked against the unions: a row the constraints should have rejected throws.
  - Each read calls `connection()`, so pages that show data render per request until D1-4 adds tagged caching.
  - `getProjectBySlug` is wrapped in React `cache()`, so a project page and its metadata share one query.
  - **Error page:** `src/app/[locale]/error.tsx` shows a localised message with "try again" and "back to home" when a page fails (`site.errors`), instead of Next's unbranded English 500.
    - Error boundaries are client components, and there is no `NextIntlClientProvider` (D-026). The locale layout therefore passes the four strings through a small context (`ErrorCopyProvider`); the message files never reach the browser.
    - The designed version is P4-9.
  - The sitemap logs the error when projects fail to load, then lists only the home pages.
  - The project page's `generateStaticParams` is removed. It ran at build time without a request, so on Vercel it silently used the mock projects' slugs.
- **Dashboard reads** (`src/lib/admin-projects.ts`):
  - `getAllProjectsForAdmin` and `getProjectForAdmin` use the service-role client, so the dashboard still sees hidden projects.
  - Each calls `requireAdminPage()` first, although the page already did.
  - `admin-projects.ts` and `supabase/admin.ts` import `server-only`, so a client import fails the build. Vitest aliases it to its empty module.
  - A malformed id is a 404 without a query.
- **Salla removed** from the category type, the action's Zod schema, `ProjectForm` (new options, default `webapp`) and `ProjectFilter`, under the D-020 ownership exception. The filter now only shows categories that have projects.
  - `git grep -il salla -- src scripts` still lists three old home sections (`AboutSection`, `HeroSection`, `ServicesSection`). Their copy goes with P4, as D-020 planned, and L-2 runs the final check.
- **Sitemap:** the Salla filter from P3-3 is gone, because row-level security already hides those rows. A database failure still lists only the home pages.
- **Tests:**
  - `tests/unit/db/rebuild-sql.test.ts` (13), run under Supabase's default grants: the migrations on production-shaped rows. It covers:
    - the mapping, links, labels, carousel order, constraints and the `updated_at` trigger;
    - anon visibility: hidden, unpublished, no writes (permission denied despite the default grants), skill links;
    - duplicate slugs (R9);
    - re-runs and a fresh database;
    - a hand-made table: a differently named category check, dashboard-style read and insert policies, and a clashing `set_updated_at()`.
  - `tests/unit/db/database-types.test.ts`: the generated types are current.
  - `tests/unit/data/projects.test.ts` (12): errors throw, the type narrowing, the slug query, featured order, skills, the env fallbacks, and the dashboard reads behind the admin check.
  - The e2e suites (seo, locale, security, hero) pass on a build without database env.
  - **Applied on production on 2026-11-25** (SQL editor, file at commit `c89e80a`, 8131 bytes; "Success").
    - Before running, read-only checks showed the live table matched `0000_baseline` exactly: the policies `Public read` and `Service role full access`, only the primary key and slug unique constraints, no triggers, no clashing functions.
    - After: the service role reads 7 rows.
      - Lamsa, Oud and Lolo are `store`; Saree3 is `system`.
      - Arzaq, Saree3 and Oud have their GitHub links; Arzaq and Saree3 are `training`.
      - Carousel order: Al-Amanah 1, Al-Nakhba 2, Oud 3, Arzaq 4.
    - Anon reads 5 projects, and Lamsa and Lolo are hidden even when asked by slug. `skills` is readable and empty.
    - The live site (old code) kept working: `/ar` and `/en` 200, Lamsa's page 404, sitemap 12 URLs.
    - The new code built against production data: the pages return 200 and the hidden stores 404, the sitemap lists the 5 public projects, and the e2e suites pass (30/30).
    - Not checked: the dashboard listing Lamsa and Lolo after login. It uses the service-role read shown above.
  - Checked by hand on a build pointed at an unreachable database: `/ar` and a project page return 500 with the localised error page (Arabic and English), and the sitemap lists only the two home pages.

## D-029 Tagged caching and revalidation (D1-4) — Accepted (2026-11-25)

- **Every public read is cached** with `unstable_cache` (D-008):
  - `src/lib/projects.ts`: projects, featured projects and project-by-slug under the `projects` tag; skills under `skills` **and** `projects`, because they embed project slugs.
  - `src/lib/site-settings.ts`: the settings, under `settings`.
  - The tags live in `src/lib/cache-tags.ts`.
  - The anon client sends no cookies, so nothing request-specific is read inside a cached function (R18).
  - A thrown error is never cached.
  - **Under page-level caching, a "fallback" is cached too (A7 review).** A page rendered with fallback data stays cached for an hour. So failures throw rather than fall back: a page being regenerated keeps its last good version, and only a page that was never cached shows the error page (500).
    - Settings: a missing settings file (Storage `statusCode: "404"`) is the real state, so the defaults are returned and cached. Any other Storage failure throws. The first version fell back to empty defaults, and ISR then cached `/ar` without contact links for an hour.
    - Sitemap: a database error throws. The first version listed only the home pages, and that was cached for an hour.
  - The cache stores JSON, so "no such project" is cached as `null` and returned as `undefined`.
  - The `connection()` calls from D1-2 are gone.
- **Pages are prerendered and tagged.** Next adds the tags of the cached reads a page uses to that page's cache entry (`unstable-cache.js`: `workUnitStore.tags`). The build output shows:
  - `/ar`, `/en` and every public project page in both languages: SSG, revalidate 1 h, tags `projects,settings`;
  - the sitemap: revalidate 1 h, tag `projects`;
  - a hidden or unknown slug (e.g. Lamsa): a cached 404, also tagged `projects`, so it turns into the page as soon as the project is published.
  - The project page has `generateStaticParams` again (dynamicParams stays true, so later projects render on their first request). If the database can't be read at build time, the build fails (the home page needs it as well), and Vercel keeps serving the previous deployment.
- **Every dashboard change revalidates:**
  - create, update and delete project → `revalidateTag("projects")` (`revalidatePath` only for the dashboard lists);
  - save settings → `revalidateTag("settings")`.
  - The old `revalidatePath("/")` only refreshed `/`, which redirects; it never refreshed `/ar` or `/en`.
  - Skills are edited from D5-4, which must revalidate `skills`.
- **When mock data may stand in** (`src/lib/mock-data.ts`, fail closed): the first preview build of this PR failed. Pages are now prerendered at build, and the preview environment has no Supabase variables, so D-028's "throw on Vercel without env" stopped the build. Mock data is now allowed only:
  - on a Vercel preview (behind Vercel login, blocked by robots.txt);
  - in development and tests;
  - when a production build or server is started with `ALLOW_MOCK_DATA=1` (CI sets it; so do local e2e runs without a database).
  - Never when `VERCEL_ENV=production`, even with `ALLOW_MOCK_DATA`. Any other production run without env throws, including a self-hosted `next start` and Vercel with its system variables hidden. The A7 review found that the first version (throw only when `VERCEL_ENV=production`) failed open there.
- **Unknown slugs fill the page cache (accepted risk, A7 review).** Each never-seen slug renders once and stores a cached 404, with one database query and one ISR write. Repeats are served from the cache.
  - The suggested fix would check the slug against the cached list and call `connection()` before `notFound()`. That turns the 404 dynamic, but it would also break **un**publishing: a prerendered project page being regenerated would switch from static to dynamic, the regeneration would fail, and the old page would stay live.
  - Before this PR every such request was a function invocation plus a query anyway; now repeats are cheaper.
  - Revisit with Vercel's firewall or rate limiting if the ISR write usage ever grows (backlog).
- **Safety net:** `revalidate: 3600` on every cached read, so changes made outside the dashboard (for example in the Supabase SQL editor) show within an hour.
- **Checks:**
  - unit: every read's key, tags and revalidate (projects, skills and settings); each project and settings action revalidating its tag; a rejected change revalidating nothing; the settings 404 vs failure rule; the sitemap throwing; the mock-data guard in each environment;
  - a production build against the live database: `x-nextjs-cache: HIT` with `s-maxage=3600` on `/ar`, `/en` and a project page, and the tags in each page's cache entry;
  - the e2e suites: 30/30.
  - **End to end, without production (A7 review):** a production build against a local mock of PostgREST and Storage. `revalidateTag("projects")` made the next request to `/ar`, `/en` and both project pages a MISS with the new data, and turned a hidden slug's cached 404 into a 200 that the sitemap listed. `revalidateTag("settings")` updated the email on both home pages.
  - **Not automated (R7's e2e):** the same through a real dashboard login on Vercel. Check it by hand on production after merge.

## D-030 Upload hardening (D1-3) — Accepted (2026-11-25)

- **Every upload is checked and re-encoded on the server** (`src/lib/images/process.ts`, `toSafeWebp`):
  1. **Size:** at most 4 MB per file, checked before reading it as an image.
  2. **Type by magic bytes** (`src/lib/images/sniff.ts`): PNG, JPEG, WebP or AVIF. The file name and the declared type are ignored.
     - An SVG (text, can carry script), HTML, a GIF or a renamed executable is rejected.
     - AVIF needs a well-formed `ftyp` box: a size of 16–256 bytes, a multiple of 4, within the file, with `avif` or `avis` as its **major** brand. libvips reports the codec from the major brand, so this keeps the two gates in agreement. An AVIF whose major brand is `mif1` (rare) is refused with the right message, instead of passing here and failing later (A7 re-review).
     - The plan named the `file-type` package; four signatures are a few lines and need no dependency.
  3. **What sharp decodes must be the sniffed format** (`decodedAs`): sharp picks its decoder from the content, not from step 2. For AVIF that means HEIF with AV1. This is defence in depth: in the re-review's probes no real file got past the sniff and then decoded as something else. A HEIC photo is refused because the sniff wants an AVIF major brand, and this sharp build cannot decode HEVC.
     - **A7 review, blocker:** the first version found an `avif` brand anywhere in a file whose first four bytes read as a huge box size. So `<!--ftypavif--><svg…>` passed and sharp rendered it with librsvg. The output was a harmless WebP, but the acceptance ("an SVG is rejected") failed and the SVG renderer was exposed.
     - The two gates now stop it: the tightened sniff rejects that file, and an SVG behind a valid AVIF box fails as HEIF.
  4. **Decode and re-encode to WebP:**
     - Only a real, decodable image survives. Metadata (EXIF, GPS, XMP, ICC) is dropped after the orientation is applied; CMYK and 16-bit inputs become 8-bit sRGB.
     - Images are capped at 2400 px on the long side and never enlarged. An animated image keeps its first frame.
     - A 50-megapixel input limit stops decompression bombs: a 30000×30000 PNG of a few KB is rejected in milliseconds.
     - `failOn: "error"` also rejects damaged files, including a JPEG missing only its end marker, which browsers would still show. Accepted: re-saving the photo fixes it.
     - `sharp` is a direct dependency (it was only Next's optional one; both resolve to 0.34.5). Next loads it as an external module on the server; it is in no browser bundle. The lockfile carries the Linux binary.
- **Request limits (R10):** Vercel rejects function request bodies over **4.5 MB** before the app runs (A7 review). The first version assumed the 8 MB server-action limit.
  - Each request and each file is now capped at 4 MB, and `next.config.ts` limits server actions to 4 MB, so local runs behave like production. The plan's 5 MB per file cannot fit in one request.
  - At most 12 files per request: decoding costs CPU, and functions have a time limit.
  - D5-3 uploads one file per request, or uploads straight to Storage with signed URLs and processes afterwards.
- **All or nothing:**
  - Every file is checked and converted before any is stored, so one bad file uploads nothing.
  - If a Storage upload fails after others succeeded, the stored ones are removed.
  - Files from a successful upload whose project save then fails stay until D1-5 cleans a project's folder. Rarer cases can also leave a stored file behind: Storage writes the file but reports an error, the clean-up call fails, or the function is stopped mid-upload. D1-5's folder clean-up covers them.
- **Storage:**
  - Paths are `projects/{slug}/{cover|gallery-n}-{random UUID}.webp`. The original name never reaches Storage.
  - `upsert: false` means an upload can never replace an existing file.
  - `contentType` is `image/webp`, with a one-year cache (names never repeat). Note for D1-5: a deleted file may stay in CDN caches until then.
  - Storage error details go to the server log; the dashboard shows a general message.
  - A newly created bucket would accept only `image/webp` up to 4 MB. The production bucket has no type or size limit (read-only check by the reviewer), so the server is the only gate; L-1 reviews bucket policies.
  - Old PNG and JPEG thumbnails keep working: the public cards use plain `<img>`, and `*.supabase.co` is in `remotePatterns` (R11).
- **Form:**
  - The pickers accept only the four types.
  - Before uploading, the form checks the file count, each file's size and type, and the request total, and names the problem in a toast.
  - A request that fails before the action runs (too large, expired session, network) now shows a message that names those causes instead of failing silently.
- **Tests** (22 in `tests/unit/images`; 173 in the suite):
  - `tests/unit/images/images.test.ts` uses real images generated with sharp and hand-built hostile files. It covers:
    - sniffing of all four formats and the rejected types, the MP4 case, both SVG polyglots, and the decoded-format check (including HEIC);
    - conversion, EXIF removal, downscaling, the broken image, the decompression bomb, the size limit, and the form's checks (count, size, type, total).
  - `tests/unit/images/upload-action.test.ts` calls the real server action:
    - an SVG named `.png` and a renamed `.exe` are rejected, and nothing reaches Storage;
    - one bad file among good ones stores nothing; 13 files are refused;
    - a failed second upload removes the first, and Storage's error text is hidden;
    - a good image is stored as WebP under a random name with `upsert: false`, even when its name is `../../evil name.png`.

## D-031 Storage clean-up on delete (D1-5) — Accepted (2026-11-26)

- **Order:** `deleteProject` reads the project, deletes the **row first** and revalidates `projects`. Then it reads every other project's image references, lists the project's folder and removes its files (`src/lib/images/cleanup.ts`).
  - The row is the source of truth: if it cannot be deleted, no file is touched.
  - Reading the references after the delete means they no longer include the deleted project.
  - If the clean-up fails after the row is gone, the action still reports the deletion, with a warning that some images stayed in Storage, and logs the details.
  - An unknown id returns "Project not found." and changes nothing.
  - If the function is stopped between the two steps, the files stay orphaned and no sweep finds them later. That is accepted: one admin, a rare event.
- **What is removed** (`filesToRemove`):
  - every file directly in `projects/{slug}/` (sub-folders are skipped), including uploads the project no longer references (an older cover, files left by a failed save, D-030);
  - any of the project's referenced images stored elsewhere in the bucket, for example under its old slug after a rename.
  - Storage `list` treats the prefix as a folder: the reviewer confirmed read-only on production that `projects/arz` lists nothing, so `arzaq` can never pick up `arzaq-2`.
- **Keep broad, delete strict (A7 review):** keeping a file by mistake is harmless; deleting one by mistake is not.
  - **What is kept** (`keptPathsFromUrl`): any file that another project's URL might point to. That covers any host (including a future custom domain), public, signed and transformed (`render/image`) URLs, any letter case, doubled slashes, and escapes that don't decode (the raw path is kept).
  - **What a URL may delete** (`storagePathFromUrl`): only this Supabase project's own public URL form, with a clean path:
    - at least `projects/{folder}/{file}`;
    - no empty, `.` or `..` segment, including an encoded `%2e%2e`;
    - an escape that doesn't decode deletes nothing and throws nothing.
  - The first version recognised only one URL form when keeping, so a shared file referenced by a signed URL could have been deleted. And one malformed `%` in any row made every later clean-up fail.
- **Paging:**
  - The folder is listed and the references are read 1000 at a time, until a short page. Supabase caps both reads at 1000, and an incomplete keep list would be a wrong-delete risk.
- **Known limits:**
  - Files stay in CDN caches for up to their one-year `max-age` (D-030).
  - Files already orphaned in the folder of a project that still exists are not touched until that project is deleted. Production has five: Arzaq, Lamsa, Lolo, Oud and Saree3 each keep an older 2026-06-12 cover next to the one they use (read-only listing by the reviewer).
  - A race between deleting one project and uploading for another under the same slug at the same moment could lose the upload. That needs two tabs at once, with one admin; accepted.
- **Tests** (`tests/unit/images/cleanup.test.ts`, 12):
  - **Strict parsing:** other hosts, a host-suffix trick, other buckets, `..`, `%2e%2e`, a trailing slash, the bucket root, a doubled slash and a broken escape all delete nothing.
  - **Broad keeping:** public, transformed and signed URLs, an uppercase or `http` host, a custom domain and a doubled slash are all kept; a broken escape neither throws nor loses the file.
  - **Selection:** the slug folder, an image under an old slug, and files shared through public and signed URLs.
  - **The real action, against a fake client that records each call:**
    - the order is read, delete row, read the others, list, remove; the list arguments are checked; sub-folders are skipped;
    - a file another project uses is kept, and a 1001-file folder is listed in two pages;
    - nothing is removed if the row delete fails or the project doesn't exist;
    - a failed clean-up reports success with a warning.

## D-032 Site header and mobile menu (P4-1) — Accepted (2026-11-28)

- **Header** (`src/components/site/SiteHeader.tsx`, server component, SPEC §4.1). Measurements match `Main.dc.html` at 1280 and 360px in both directions (A7 review):
  - sticky, translucent (paper at 90% with a 10px blur, V-12), with 18px vertical padding;
  - the logo "محمد صالحة." at 21px/900 with the accent dot;
  - four section links (projects, skills, education, contact) at 15px/500 with a 28px gap. The underline sweep grows from the start side in both directions;
  - the language pill and the CV button (ink, download icon, plain `<a download>` to `/cv.pdf`, which D5-5 serves);
  - a 1px ink rule that draws in from the start side.
  - Its height never changes on scroll (no shrinking header), so it causes no layout shift.
  - Copy comes from `site.nav`.
  - It takes `homePath` (the page holding the sections; `/{locale}/preview` until P4-10) and `currentPath`. The language switch uses `localePath()` to keep the page (P3-2).
  - `html:has([data-site-header])` sets `scroll-padding-top: 6rem`, so section links and the skip link land below the 81px header, not under it (A7 review).
- **Breakpoints:**
  - links from 900px (the design hides them at `max-width: 900px`, i.e. shows them from 901px; one pixel, accepted);
  - below that a menu button opens the sheet (V-11);
  - the CV button moves into the sheet below 640px, so logo, language and menu fit at 360px with no overflow.
- **Mobile sheet** (`MobileMenu.tsx`, client component):
  - A native modal `<dialog>` named "Menu" by its `<h2>`; the nav inside has no name of its own, so the name isn't read twice (A7 review). The browser makes the page behind inert and closes it on Esc.
  - Tab and Shift+Tab loop inside it. A modal dialog alone lets Tab leave for the browser's own toolbar, which the first browser test caught.
  - **Focus on close:** it returns to the menu button on every close (Esc, the close button, a link, the backdrop). When the sheet closes because the window widened past 900px, the button is hidden, so focus goes to the logo instead of being lost to `<body>` (A7 review, R14).
  - The empty part of the sheet does not close it.
  - It opens at the inline end: the left in Arabic, the right in English.
  - Copy comes from the server as props, so no messages are shipped.
- **Scroll lock:** `body:has(dialog[data-menu-sheet][open]) { overflow: hidden }`. Checked with real input: after wheel-scrolling and tapping the button, the page keeps its position, the header stays at the top, the wheel moves nothing, and closing keeps the position.
  - The first version locked `html`. Because the old site sets `body { overflow-x: hidden }`, that made body the scroll container, and the sticky header scrolled away with the page whenever the sheet opened on a scrolled page (A7 review).
  - No `scrollbar-gutter`: on a narrow desktop window the page behind the dark backdrop can move by the scrollbar's width. Phones have overlay scrollbars.
  - Playwright's `locator.click()` scrolls an element in a sticky header into view, which jumps the page to the top. The tests tap the button where it is instead.
- **Accessibility:**
  - **Skip link:** first in the Tab order, and kept just above the viewport until focused, then slid into view at 44px tall. It never takes layout space, so focusing it shifts nothing. The first version used Tailwind's `not-sr-only`, which reset its padding, and it overlapped the logo (A7 review). It moves focus to `<main id="main" tabindex="-1">`.
  - **Focus ring:** the logo, the links, the menu and close buttons and the sheet's links use Button's ring (2px accent, 4px offset, `src/components/ui/focus.ts`). Before, the round buttons only had the browser's default ring over their own 1px border (A7 review).
  - **Language pill:** it shows "EN" / "ع" with the full label in a visually hidden span and `lang` set, so its accessible name contains the visible text (WCAG 2.5.3). It is at least 44×44px; "ع" was 38.9px wide before `min-w-11`.
  - The CV button's label ("Download CV (PDF)") contains its visible text.
- **Known limits:**
  - `/cv.pdf` is a 404 until D5-5. With `download`, the browser records a failed download and the page shows nothing; acceptable on the noindex preview, and a gate for P4-10.
  - On load at 1280px in Arabic, the font swap widens the logo and moves the nav by about 0.001 CLS. Most of that page's load CLS (0.07) comes from the old `Background` layer, which goes in P4-10.
  - Real iOS and Android behaviour (`h-dvh` with the URL bar, the touch scroll lock) and actual screen-reader output were not tested.
- **Tests** (`e2e/header.spec.ts`, 19, both directions): `@axe-core/playwright` is a new dev dependency (QA gate 4). The tests check:
  - **Keyboard:** the exact Tab order (skip link, logo, four sections, language, CV); the skip link is 44px tall, shifts nothing, and moves focus to main; `scroll-padding-top` is set.
  - **Focus rings:** the logo and the menu button, plus the language pill's size.
  - **Scrolling:** no layout shift while scrolling (`layout-shift` observer: 0), and the header keeps its height at the top.
  - **The sheet:**
    - focus stays inside for 12 Tabs and 6 Shift+Tabs; Esc closes it and focus returns to the button;
    - opening it on a scrolled page keeps the header and the position, locks the wheel, and keeps the position after closing;
    - widening the window closes it and moves focus to the logo;
    - a link closes it and goes to its section; a backdrop click closes it.
  - **Other:** no serious or critical axe issues in the header and the open sheet at 1280 and 360px; no animation under reduced motion; no sideways scroll at 360px.
  - The hero's CV test is now scoped to `main`, since the header has a CV link too.

## D-033 Spec strip and Gaza clock (P4-3) — Accepted (2026-11-29)

- **Strip** (`src/components/sections/home/SpecStrip.tsx`, server component, SPEC §4.3), under the hero on the preview route. Four cells:
  - 01 specialty;
  - 02 role (the Latin title is isolated with `<bdi>`, R15);
  - 03 core stack (four `Tag` chips);
  - 04 status, with a pulsing dot, the location and the time in Gaza.
  - Copy is `home.spec`. Padding, gap, the 176px minimum height, the label, the icon box, value, detail, chips, dot, the 24px frame and the 1px line gaps match `Main.dc.html` at 1280, 768 and 360px in both directions (A7 review).
- **Semantics:** a definition list. Each cell holds only a `<dt>` (the mono "01 / label", with the icon inside it, `aria-hidden`; screen readers hear just the label) and a `<dd>`. The accent bar is the cell's `::after`, as in the design's CSS.
  - The first version wrapped the `<dt>` in a flex row and drew the bar as an extra element; axe flagged both (`definition-list`, `dlitem`).
- **Grid (deviation):** one column below 560px (the acceptance), two from 560px, four from 1024px.
  - The design's `repeat(auto-fit, minmax(min(100%, 250px), 1fr))` gives two columns at 559px. Between about 816 and 1066px it also gives three columns with the fourth cell alone next to an empty line-coloured block, for example on an iPad in landscape (A7 review).
  - At 1024px each cell is 240px, slightly under the design's 250px minimum; only the role title wraps.
- **Stack chips:** they read left to right in both languages and align to the line end in Arabic, as in the design (`dir="ltr"` with `justify-content: flex-end`). The first version mirrored their order (A7 review).
- **Motion:**
  - The cells rise 24px and fade in after the hero (delays 1.2–1.5s), using a new `animate-cell-in` that matches the design's `cellin`. `fade-up` moves 18px.
  - On hover, the background lightens and the accent bar sweeps in from the start side. The icon fills with the accent colour, tilts −8° and scales up 108%, moving over 0.5s on the "pop" easing and changing colour over 0.3s, as in the design.
  - The design's `.ico` easing is `(.3,1.4,.5,1)`; the token is SPEC's `(.3,1.3,.5,1)`.
  - Movement exists only under `motion-safe:`; reduced motion stops the entrance, the dot and the hover movement.
- **Gaza clock:** `GazaClock.tsx` is the client component; the helpers live in `src/lib/gaza-time.ts`, a plain module, so a server component or test can import them.
  - **Hydration:** the server and the first client render show only a decorative `--:--`, so hydration always matches (SPEC V-5, R1). There is no `suppressHydrationWarning`, so a mismatch would show; the reviewer checked that React's detection fires when a mismatch is injected.
  - **Format:** after mount it shows `HH:MM`, 24-hour, in `Asia/Gaza`. Gaza's summer time changes on its own dates (2026-03-28 and 10-24), not Jerusalem's.
  - **Updates:** they land on each minute boundary, not every 30s from an arbitrary start, so the minute is never late. The clock resyncs when the tab becomes visible, since background tabs throttle timers.
  - **Markup:** `<time dateTime>` is rendered only with a real value. The placeholder is `aria-hidden`, so screen readers hear "Current time in Gaza" and the time only once it is known; ticks are not announced (A7 review).
- **Tests:**
  - `tests/unit/gaza-clock.test.ts`: winter UTC+2, summer UTC+3, the day rollover, and **2026-03-27 and 10-24, when Gaza and Jerusalem differ**. The A7 review showed that on a machine set to Israel's time zone the first tests passed even without `timeZone`. Plus the minute-boundary wait.
  - `e2e/spec-strip.spec.ts` (9, both directions):
    - 4 `dt`, 4 `dd` and 4 chips;
    - 1 column at 320, 359 and 559px, 2 at 560, 768, 900 and 1023px, 4 at 1024 and 1280px; the strip never overflows;
    - chips read left to right;
    - the clock test runs **in a Los Angeles browser time zone**: the server HTML has the hidden placeholder and no `<time>`; after load it shows Gaza's current time with a matching `dateTime`; no hydration or page errors;
    - no serious axe issues;
    - under reduced motion nothing animates, and hovering applies no rotate or scale.
  - Screenshots in both languages at 1024, 1280 and 360px, plus the hover state, match the design.

## D-034 Featured carousel (P4-4) — Accepted (2026-11-30)

- **Data:** `getFeatured()`, the published featured projects in `featured_order` (D-028). It is cached under the `projects` tag (D-029), so a dashboard change shows at once. The mock path sorts by `featured_order` as well. Nothing is rendered when no project is featured; with one there are no tabs or controls.
- **Structure:**
  - `FeaturedSection` (server) builds the tabs and renders each slide (`FeaturedSlide`, server) as a panel. All slides' text and images are rendered on the server, and no message file reaches the browser.
  - `FeaturedCarousel` (client) only decides which panel is shown.
  - Every slide is in the HTML (crawlers, no JavaScript), with the first one visible.
- **Slide** (SPEC §4.5):
  - A dark "browser" frame with the live URL's host and the screenshot (`thumbnail_url`, lazy except the first; without one, the title outlined on the dark well).
  - Beside it: the label pill (accent, from `label`), the kind pill (from `category`), title, description, up to three highlights, the stack line (`tags`), "Case study" (the project page) and "Live preview" (or "Code on GitHub" when there is no live URL). The external link opens a new tab, which screen readers are told. **Changed by D-041:** a one-sentence summary, no highlights.
  - **Highlights are empty** in the database until the dashboard can edit them (D5-2), so the list only appears when there are some.
  - **Short tab names:** there is no field for them yet (D5-2). The part of the title before a spaced dash stands in ("أرزاق - منصة عمل حر" → "أرزاق").
- **One height for all slides (A7 review):**
  - Every slide sits in the same grid cell; the others are `visibility: hidden`, so they are hidden from assistive tech and the Tab order but still size the cell.
  - The section therefore keeps the tallest slide's height, and autoplay never moves the content below it. The first version changed height on every slide (at 360px in Arabic: 1253 → 1150px), which would have been a layout shift every 6.5s once P4-5 sits below.
  - The cost: every slide's screenshot is in the layout from the start, so the browser may load all of them, not only the first.
- **APG tabbed carousel** (V-3). The section has `aria-roledescription` "carousel" ("عرض شرائح"), and each panel "slide" ("شريحة"), plus:
  - a tablist with a name;
  - tabs with `aria-selected` and `aria-controls`;
  - panels with `role="tabpanel"` and `aria-labelledby`;
  - roving `tabindex`;
  - the arrows (mirrored: Left goes forward in Arabic), Home and End move focus and selection, wrapping at the ends.
  - A visually hidden polite live region announces "Project 2 of 4" only after the buttons or a swipe. Tabs announce themselves, so a keyboard change is never announced twice.
- **Autoplay (6.5 s, V-6):** the active tab's progress bar (`animate-progress`, scaling from the start side) runs 6.5s, and its `animationend` shows the next slide, so the bar and the change can never drift apart. Following APG:
  - **Pauses while it lasts:** a real mouse resting on the section (pointer events, `pointerType === "mouse"`), and a hidden tab (`visibilitychange`).
  - **Stops until Play:**
    - keyboard or mouse focus entering the section from outside;
    - a swipe;
    - the pause button (`aria-pressed`, WCAG 2.2.2).
  - **Play resumes it even with focus or the mouse still on the button.**
  - **A7 review, blocker:** in the first version Play could never resume, because hover and focus also paused it, and the person pressing Play is always hovering or focused on it. Touch also left a "hover" stuck on after a tap.
  - **Reduced motion: it never runs (R13).** The pause button is hidden and the bar is a static full bar, both by CSS. The button and bar are server-rendered (the bar paused at 0), so nothing pops in or snaps after hydration.
- **Controls:**
  - the counter "01 / 03" (decorative, `aria-hidden`);
  - pause/play;
  - previous and next (52px round buttons). Their arrows follow the reading direction: next points left in Arabic.
  - **Deviation:** the design's next button comes first, with a right-pointing arrow.
- **Swipe: touch and pen only.**
  - A horizontal swipe of at least 50px, more horizontal than vertical (`touch-action: pan-y` keeps vertical scrolling), moves toward the line start for the next slide: rightward in Arabic, leftward in English.
  - `pointercancel` resets it.
  - A mouse drag is a text selection and changes nothing. The first version took a mouse drag for a swipe (A7 review).
- **Motion:**
  - On each change the frame reveals from the start side (`vis-in`, a clip-path) and the copy slides in from the inline end, one line after another (`slide-in`, 48px).
  - Both read per-direction variables, so English mirrors Arabic.
- **Overflow:**
  - The section clips on both axes, with `overflow-clip-margin: 8px`. Without the clip, the copy's entrance would add 32px of scrollable width in Arabic for 0.8s.
  - The clip margin only works when both axes clip. The first version clipped only `overflow-x`, which cut off the focus ring of the edge tabs and buttons (A7 review).
- **Mock data:** three mock projects are now featured, so the carousel can be built and tested without a database.
- **Tests:**
  - `tests/unit/featured.test.ts`: the short names, host and two-digit helpers.
  - `e2e/featured.spec.ts` (25, both directions). Pauses and resumes are checked by watching the slides change or not, over a full 6.5s:
    - the full tabbed-carousel wiring (role descriptions, `visibility`);
    - keys and roving tabindex;
    - the buttons, with exactly one announcement;
    - autoplay advancing; the mouse pausing it until it leaves;
    - focus stopping it, and Play resuming it with focus still on the button (the review's blocker), then Pause stopping it again;
    - a hidden tab pausing it;
    - a mouse drag selecting text without changing the slide;
    - the height staying the same across slides at 360px;
    - the edge tab's focus-ring pixel being the accent colour, not the paper colour (it fails with the first version's CSS);
    - no overflow during the entrance at 360px, and axe;
    - **on a touch phone:** a real touch swipe in each direction (through the DevTools protocol), and a tap on the slide text not freezing autoplay;
    - under reduced motion: no autoplay, the button hidden, no animation.
  - The suite passed twice in a row (50/50); the timing-sensitive tests were repeated alone.
  - The axe tests here and in `spec-strip.spec.ts` now wait until the entrance animations finish. The strip's test was flaky: text mid-fade sometimes failed `color-contrast`.
  - The header tests target `[data-site-header]`, since `SectionHeader` renders a `<header>` too.

## D-035 Archive (P4-5) — Accepted (2026-11-30)

- **Data:** `getProjects()`, the published projects in archive order, cached under the `projects` tag (D-029). `archiveProjects()` (`src/lib/archive.ts`) then keeps only projects with a `github_url`. Row-level security already hides the others from public reads (D-004, D-028); the filter keeps the acceptance true even if the list ever comes from a privileged read. Nothing is rendered when the list is empty. **Changed by D-041:** every published project is listed and the filter is gone.
- **Server only:** `ArchiveSection` is a server component with no client JavaScript; the hover and focus effects are CSS.
- **Section** (SPEC §4.6): `id="work"` as in the mockup (the header's "Projects" link points to `#featured`, the first projects section), the numbered header "02 — الأرشيف / كل المشاريع", and the count "(03)" beside it. The count is decorative (`aria-hidden`), with a visually hidden plural for screen readers ("3 مشاريع").
- **Row** (a full-width link to `/{locale}/projects/{slug}`):
  - the number (accent, two digits);
  - the title;
  - the meta line: the kind (`projectKinds[category]`) and the first two stack items (`tags`), separated by decorative dots;
  - a pill: the short label ("تدريبي") when there is one, else the short kind ("ويب");
  - the arrow.
- **Hover and keyboard focus:**
  - The accent fills the row from the bottom (a `::before` scaled on Y, `--ease-sweep`, 0.5s), and the text, pill border and arrow turn white.
  - The title moves 14px toward the line end (left in Arabic, right in English), and the arrow turns 45° to point along the line. The arrow is mirrored in English.
  - `:focus-visible` gets the same fill plus the usual focus ring, so keyboard users see what a mouse sees.
  - The number, meta line and pill change colour over the same 0.45s as the row's text. Without it they turned white at once, on paper, before the fill reached them (A7 review).
  - **Reduced motion:** the fill and colours still change, at once; the title, arrow and the rows' scroll reveal do not move.
- **Below 640px** the number and arrow hide and the meta line takes the full width (SPEC).
- **Long titles** break anywhere rather than overflow: one unbroken 40-letter word overflowed the page by 205px at 320px (A7 review).
- **Link name:** the row's own text names the link (title, kind, stack, label). A first version set `aria-label` to "افتح دراسة حالة {name}" and failed axe `label-content-name-mismatch` (WCAG 2.5.3: visible words missing from the name), so the label was dropped, and the now-unused `home.archive.openCaseStudy` copy was removed.
- **Tests:**
  - `tests/unit/archive.test.ts`: projects without a GitHub URL (null or empty) are dropped and the order kept; the stack helper.
  - `tests/unit/archive-section.test.tsx` renders the section itself with a project list that includes ones without a repository: only the others are linked, numbered and counted, and nothing renders when none has one. The mock data path already drops such projects, so the e2e tests alone would pass without the filter (A7 review); this test fails without it.
  - `e2e/archive.spec.ts` (14, both directions):
    - rows, order and links, the count and its spoken form, the link name, a label winning over the kind;
    - clicking opens the case study;
    - hover: the fill scale 0 → 1 → 0, white text and pill border, the title moving ∓14px, the arrow turning ±45° and mirrored in English;
    - keyboard focus filling the row with a focus ring;
    - number and arrow hidden at 360px and shown at 640px, no sideways scroll;
    - axe, after the rows have finished fading in;
    - under reduced motion, in both directions: the fill without movement, and the fill's colour read from a screenshot pixel, so a fill painted behind the page would fail.

## D-036 Skills (P4-6) — Accepted (2026-11-30)

- **Data:** `getSkills()` (the `skills` table with each skill's public projects from `project_skills`, cached under the `skills` and `projects` tags, D-029) and `getProjects()` for the project names. `groupSkills()` (`src/lib/skills.ts`) builds the tabs:
  - one tab per category, in `SKILL_CATEGORIES` order, leaving out categories with no skills;
  - every skill row is kept, in `order_num` order, so a tab's tile count is its row count (P4-6 acceptance);
  - "Used in" lists only projects in the public list, by short name (the part before a spaced dash, as in the carousel tabs), in archive order, each once. A skill with no public project shows no "Used in" line.
  - Nothing renders when the table is empty.
- **Production has no skill rows yet.** Migration 0002 created the tables empty and the skills manager is D5-4, so the section renders nothing on the live site until the table is filled (a seed reviewed by the owner, or D5-4). The live project tags do not match the CV everywhere (Saree3 is tagged Next.js; the CV says FastAPI; Al-Amanah has no tags), so the links are the owner's call (docs/CONTENT.md, C-1, C-5, C-6).
- **Mock skills** (`src/data/mock-skills.ts`): 14 skills from the CV across the four categories, linked to the three mock projects, so the section can be built and tested without a database. One (React) has no project, to exercise a tile without "Used in".
- **Structure:** `SkillsSection` (server) renders the header, the total and every panel's tiles; `SkillsTabs` (client) only decides which panel is shown. Every tile is in the HTML.
- **Tabs (V-4, the APG tabs pattern):**
  - a vertical tablist (`aria-orientation`) with a name;
  - tabs with `aria-selected` and `aria-controls`, roving `tabindex`, automatic activation;
  - Up and Down move focus and selection, wrapping; Home and End go to the ends; Left and Right do nothing;
  - panels with `role="tabpanel"`, `aria-labelledby` and `tabindex="0"` (their tiles are not focusable), the others `hidden`.
  - Each tab shows its count ("05"); the selected one is ink with an accent count pill (SPEC §4.7).
- **Total:** under the tabs, the number in display type and "tools and technologies across 4 areas" (ICU plural; Arabic "14 أداةً وتقنية" uses the many form).
- **Tile:** abbreviation box, number (decorative), name as an `h3` (a `<bdi dir="ltr">`, so "Next.js" reads correctly in Arabic), "Used in". The grid is `auto-fill, minmax(min(100%, 210px), 1fr)`, one column on phones.
- **Hover** (tiles are not links; hovering adds nothing new, so there is no focus equivalent):
  - an ink circle wipes in from the tile's top start corner (top right in Arabic, top left in English; `clip-path: circle()` from a per-direction `--wipe-at`, 0.7s sweep easing);
  - the text turns paper, the box accent and "Used in" light grey;
  - the tile lifts 4px (motion-safe only).
  - **Deviation:** the design turns the text light over 0.45s while the wipe takes 0.7s, so text far from the corner was light on light for a moment (the same issue as D-035's review). The colours here follow the wipe's 0.7s sweep timing, which shortens that moment to about 0.1s for the text farthest from the corner (A7 review measured roughly 2:1 contrast for that moment).
- **Entrance:** the design's `tilein` (rise 20px and scale from 0.96, staggered 0.06s up to the sixth tile, as in the design) plays when another tab is chosen, not on page load: the first panel is already there when it scrolls into view. Under reduced motion there is no entrance and no lift; the wipe and colours change at once.
- **Tests:**
  - `tests/unit/skills.test.ts`: tab and tile order, empty categories left out, every row kept, "Used in" limited to public projects, by short name, in archive order, once.
  - `tests/unit/skills-section.test.tsx` renders the section from a mocked table: each panel's tile count and each tab's count match the rows, the total, no "Used in" for a hidden project, the first panel shown; nothing renders for an empty table.
  - `e2e/skills.spec.ts` (18, both directions):
    - tabs, panels, per-tab tile counts and tab counts against the mock table, the total;
    - "Used in" text, and none for React;
    - keyboard: arrows (wrapping), Home, End, Left/Right ignored, Tab to the panel;
    - the entrance only after a tab change;
    - hover: the clip-path from the start corner in each direction, the lift, colours, and the ink read from a screenshot pixel at the far corner;
    - one column and no overflow at 360px; axe;
    - under reduced motion: no entrance, no lift, the wipe still painted.
  - The suite passed twice in a row (32/32).
- **A7 review of #21 (no blockers; fixed):**
  - The tabs' `transition-colors` also faded the focus ring in from the paper colour after an arrow key (about 0.35s), and a tab losing selection faded through grey. Only the hover background fades in now. The carousel tabs had the same ring fade and transition only their text colour now.
  - Arrow keys counted from the selected tab, not the focused one (a press dragged off a tab focuses it without selecting it). Both tablists now count from the focused tab.
  - The entrance stagger is capped at the sixth tile; a 20-tile tab left its last tiles blank for over a second.
  - The abbreviation box is a fixed 48px, so an abbreviation of five or more characters overflows it. The skills manager (D5-4) should limit `abbr` to four characters.
  - `tests/unit/skills-copy.test.ts` checks the real ICU plurals of the total in both languages (1, 2, 3, 11, 14, 102 tools; 1, 2, 4 areas).
  - The e2e tests now check that the ring is the accent straight after an arrow key, and that arrows count from a focused but unselected tab.

## D-037 Education, contact, footer (P4-7) — Accepted (2026-12-03)

- **Education** (`EducationSection`, SPEC §4.8) is copy only: a full-bleed ink block outside the page container, the two-line heading, four label/value rows in a `dl`, and the closing statement. No client JavaScript in any of the three sections.
- **Contrast (P4-7 acceptance):** every text in the block is at least 4.5:1 on ink, read from computed colours (for the outlined word, its stroke). The accent is 3.4:1 on ink, so it is never a text colour there, only the eyebrow's bar and the underline; the closing words also have 4.5:1 on the underline they sit on.
- **Contact values come only from the dashboard settings** (D-014). `contactLinks()` (`src/lib/contact.ts`) decides what becomes a link, in the design's order:
  - email: a plain address only, so nothing can add `?bcc=` to the `mailto:`;
  - WhatsApp: an international number, or a `wa.me` or WhatsApp send link; it becomes `https://wa.me/<digits>`. A local number (leading 0) has no country code and would open a dead chat, so it is left out;
  - GitHub and LinkedIn: http(s) URLs only;
  - the phone number and the old site's other profiles (Twitter, Khamsat, Mostaql) are never shown.
  - A missing or unusable value has no link, rather than a dead one.
- **"Let's talk."** opens the first link in that list: the email, as in the design, else the next one. Its accessible name adds the channel ("Let's talk. Email"). With no links at all the words stay as plain text and the row is left out.
- **Links:** profiles and WhatsApp open in a new tab with `rel="noopener noreferrer"` and a screen-reader note, as in the carousel (D-034). Targets are 44px high. The growing underline is shared with the header (`src/components/ui/underline.ts`).
- **Footer** (`SiteFooter`): outside `main`, so it is the page's `contentinfo`; the wordmark is decorative. The year is the one in Gaza when the page was last rendered, so with the cache of D-029 the new year can show up to about an hour late.
- **Deviations from the design** (which is Arabic only), found by measuring at 320–1920px:
  - the English education heading is `clamp(44px, 8vw, 110px)` and its column never shrinks below the longest word. At the Arabic size "Engineering" ran over the rows at 1280px and past the screen at 320px;
  - the wordmark's minimum is 40px, not 56px (SPEC §2): the Arabic name was cut off on phones. English is `clamp(32px, 9.5vw, 150px)`, its name being longer;
  - the stack value is a `<bdi dir="ltr">` inside its `dd`, so when it wraps under its label on Arabic phones it stays on the right.
- **Mock settings** (`src/data/mock-settings.ts`) now hold reserved example values instead of blanks, so the section can be built and tested without a database. They are used only where mock data is allowed (D-029), and the old home page shows them there too.
- **The marquee band (SPEC §4.4) had no ticket.** It was placed with P4-10 (D-038).
- **Tests:**
  - `tests/unit/contact.test.ts`: the order, the WhatsApp forms, unsafe and unusable values, what is never shown.
  - `tests/unit/contact-section.test.tsx`: the big link without an email, no links at all, the footer's year at the turn of the year in Gaza.
  - `e2e/closing.spec.ts` (32, both directions): contrast of every text on the block; structure and full bleed; every header link has its section; link targets, names and heights; the underline on hover and focus; the footer; the giant words inside the screen and clear of the rows at seven widths; no overflow at 360px; axe; the row shift, and none under reduced motion.
- **A7 review of #22 (no blockers; contrast confirmed, 4.68:1 or more everywhere; fixed in the D-038 branch):**
  - The WhatsApp number was made of every digit in the value, so a link with a query or a number with a note could open a stranger's chat. Only the number itself is read now, from the number or from the link's own field. Arabic-Indic digits, `(0)` and `+970 0…` are understood. A bare number under 11 digits is taken as local and left out.
  - Content behind `reveal-on-scroll` printed blank (on main too). The utility applies to screens only.
  - The 12px hover padding narrowed an education row and could wrap its value. Only the label moves now.
  - Arabic text in `font-label` was drawn in Arial, next/font's fallback for Plex Mono, which came before Plex Arabic. The fallback is off.
  - The contrast test ignored opacity, and a long email had no test. Both added, with tests for print, the label fonts and the row height.
  - The design export held a personal email address. It is replaced, but stays in the git history.

## D-038 Launch batch: case study, error pages, CV and settings, skills data, home page swap (P4-8, P4-9, P4-10, D5-5) — Accepted (2026-12-03)

The owner asked for several tickets per PR to launch sooner. This batch also includes the P4-7 branch (#22) with its review fixes.

- **Home page (P4-10):** `/ar` and `/en` are the new design. The preview route, the old sections and their components, the old CSS, the local fonts, JetBrains Mono and `mohammed-avatar-hero.png` are gone; `public/` is about 170 KB. `fontVariables` is on `<html>` in each root layout. Metadata and the ProfilePage JSON-LD are unchanged (D-027).
- **Marquee (SPEC §4.4):** placed between the spec strip and the projects, as in the design (`StackMarquee`).
- **Case study (P4-8):** the design has no page for it, so `CaseStudy` uses the design's parts: the browser frame (now shared with the carousel), pills, highlights, stack chips and the archive's large type.
  - The title is split at its dash: the short name large, the rest under it.
  - Gallery pictures are contained, not cropped, and link to the full image. The cover is not repeated.
  - A part without data is left out with its heading. The last project links on to the first.
  - An unknown slug is a 404 (acceptance).
- **Error pages (P4-9):** one layout (`StatusPage`) for the 404s and the error boundary.
  - Not covered: an error in `[locale]/layout.tsx` itself still gets Next's own page (no `global-error.tsx`). Backlog.
  - **`src/pages/500.tsx`:** Next does not use `error.tsx` for a page it is prerendering. A project that was never rendered, opened while the database was down, got Next's plain English "Internal Server Error" (D-029's caching had broken D-028's error page for this case). One static page in both languages covers it; `_app` and `_document` exist only for it.
  - "Try again" now asks the server again (`router.refresh()`); `reset()` alone showed the same failure.
  - **No `loading.tsx` on the public site, on purpose:** its pages are prerendered, and a loading shell would send an unknown project as 200 before `notFound()` runs. The dashboard has both `loading.tsx` and `error.tsx`.
- **CV (D5-5, D-005, D-014):** uploaded in the dashboard into a private `cv` bucket, one file that each upload replaces.
  - `/cv.pdf` is a prerendered route, revalidated by the upload, so the next download is the new file. Without a CV it is a 404. A Storage failure throws, so the last good file stays.
  - The file must be a PDF by its content, up to 3 MB. Not the plan's 5 MB: `/cv.pdf` is regenerated in a Vercel Function, whose response is capped at 4.5 MB, and a binary body may be base64-encoded on the way (A7 review).
  - **Launch order:** this version puts the CV buttons on the home page, so upload the CV on its preview deployment before promoting it, or right after. The preview and production use the same Storage. Until then the buttons lead to a 404.
  - It is `noindex`: it holds contact details. The settings page says that anyone can download it.
- **Contact settings (D5-5):** a value is accepted exactly when `contactLinks()` can show it, and GitHub and LinkedIn must be on their own domains.
  - The phone number and the Twitter, Khamsat and Mostaql fields are removed: nothing shows them. Saving the form drops their old values from the stored file.
  - **The `site-settings` bucket was public**, so anyone who guessed the file's URL could read it. `0003_skills.sql` makes it private, and so does saving the form. Save it once after launch so the old fields are dropped from the file.
  - A save replaces all four values: a field missing from the payload is cleared.
  - Settings stay a JSON file in Storage. D-005's table would add nothing for four values.
- **Skills data:** `supabase/migrations/0003_skills.sql` fills 25 skills from the owner's two CVs, each linked to the projects that use it, and 5 AI tools. The links follow the CVs and the dependency files of the public repositories (this settles C-5 and C-6 in docs/CONTENT.md).
  - It also allows a fifth category, `ai`, which the owner asked for. Neither CV nor a repository names an AI tool; the owner asked for the AI tools they use, so it lists ChatGPT, Claude, Claude Code, prompt engineering and AI-assisted development, with no project links. It leaves out AI APIs and ML libraries (OpenAI API, LangChain, PyTorch…) until a project uses them. An empty category shows no tab.
  - Docker has no project, so the section's intro no longer says that every tool is tied to one.
  - **Run it after this version is live:** the version before it fails on an unknown category. Run it soon after, since it also closes the old settings bucket.
  - **Applied on production on 2026-12-09** in the Supabase SQL editor, after #25 went live. A read-back gave 30 skills (5 in `ai`), 52 project links and a private `site-settings` bucket. The live `/ar` and `/en` show the AI tab.
  - **The old file's public URL still answers from the Storage CDN's cache** (checked 2026-12-11), though the bucket is private and an uncached request gets a 400. Saving the settings form overwrites the file, which should replace the cached copy; check the URL again after that save.
- **The dashboard keeps its old look** (D-021). Its CSS moved to `src/app/dashboard/dashboard.css`, which the public site does not load.
- **Checked by hand on a production build against a local stand-in for Supabase:**
  - two CV uploads in a row, with `/cv.pdf` giving each new file at once; a renamed HTML file refused;
  - saved settings on the home page at once, and the bucket turned private;
  - with the database down: the home page and the CV stay up from the cache, a project never rendered before shows the 500 page without mock data, and "try again" opens it once the database is back (6 of 6 tries). That first 500 takes about 14 s, because supabase-js retries a failed read; kept, since it also hides short outages.
- **Tests:** `e2e/case-study.spec.ts`; `tests/unit/settings-and-cv.test.ts`; `tests/unit/server-error-page.test.tsx` (no URL reaches the 500 page: the middleware sends `/500` to `/ar/500`); `tests/unit/db/skills-sql.test.ts` runs the migration in a real Postgres engine, twice. The section specs now run on `/ar` and `/en`.

## D-039 Dashboard batch: projects table, project form, image manager, skills manager, polish (D5-1, D5-2, D5-3, D5-4, D5-6) — Accepted (2026-12-11)

- **Projects table (D5-1):** search (`/` focuses it), a Published and a Featured switch per row, and two orders: "All projects" (`order_num`, the projects page) and "Featured carousel" (`featured_order`, featured projects only). A row moves by drag and drop or by its arrow buttons, which also serve the keyboard. Every change shows at once and is undone with an error toast if the server refuses it. Reordering is off while a search is active.
  - `reorderProjects` writes positions 1, 2, 3… with one update per row, in parallel. Not atomic: if one fails the toast says so, the table rolls back, and the next load shows what was saved. An RPC would make it atomic; not worth a migration for a handful of rows.
  - Featuring a project puts it at the end of the carousel; un-featuring clears its place. New projects go to the end of the archive.
  - A project can only be published with a GitHub link (migration 0002's policy hides the others anyway), so `setProjectFlag` refuses it with a message. Rows say why a project is hidden. **Changed by D-041:** the link is optional.
  - Deleting asks first, in a native `<dialog>` (focus moves in and back, Escape cancels).
- **Project form (D5-2):** English and Arabic tabs for the title, description and highlights (up to 6 each, reorderable); slug, category, label; images; GitHub and live links; skills as toggle chips by category; the stack line (tags); Published and Featured.
  - One schema for the form and the server, `src/lib/project-schema.ts`. Every message is English then Arabic, shown next to its field; a tab with an error shows a red dot, and a failed submit opens the tab of the first error. Server errors (a taken slug) land on their field too.
  - **GitHub is required to publish, not to save:** the plan says "required", but Lamsa and Lolo exist without a repository; they stay as drafts until one is added. A link must be a repository on github.com; the live link must be http(s). **Changed by D-041:** optional to publish too.
  - **Images must be files on this site's Storage** (`{SUPABASE_URL}/storage/v1/object/public/projects/…`): this closes the batch 1 backlog item, since an image on another host makes `next/image` throw and takes the case study down.
  - The slug follows the English title until it is edited; an edited project keeps its slug.
  - Unsaved changes: the browser asks before a reload or close, and in-app links ask with a confirm. Ctrl+S (⌘S) saves.
  - Skills are linked through `project_skills`: links that are no longer chosen are removed first, then the missing ones added (`upsert … ignoreDuplicates`), so a kept link is never briefly missing. Skill ids must be UUIDs.
  - The old `order_num` field left the form: order is set in the table.
- **Image manager (D5-3):** drop or choose images; **each file is its own request** (two at a time) through the existing `uploadProjectImages` action, which checks and re-encodes it to WebP (D1-3), so the 4.5 MB request cap (D-030) holds whatever the number of files. Each file shows a row with its own state (waiting, uploading, failed with retry). **Progress is per file, not per byte:** a server action cannot report upload progress, and a route handler with XHR progress was not worth a second upload path. The first image becomes the cover; gallery images reorder by drag or arrows, any can become the cover (the old cover moves into the gallery), and any can be removed. Save waits for the uploads.
  - Saving removes from Storage the images the edit dropped, unless any project still uses them (`droppedFiles`, as strict as `filesToRemove` about what may be deleted). Uploads that are never saved stay in the project's folder until the project is deleted, which removes the whole folder (D-031).
  - **Not checked:** the "6 images of 4 MB on slow 3G" acceptance was not run on a throttled real deployment; one request per file is what makes it pass.
- **Skills manager (D5-4):** `/dashboard/skills`, a card per category: add, edit (name, abbreviation, category), delete (asks first; its project links go with it, `on delete cascade`), and reorder within a category (drag or arrows). The abbreviation is limited to 4 characters (D-036: the tile's box is 48px). A skill moved to another category goes to its end. Every change revalidates the `skills` tag, so the public tabs show it on the next request. Projects are linked from the project form.
- **Polish (D5-6):** empty states (no projects, no featured project, no search match, no skills); toasts for every change; confirm dialogs for deletes; shortcuts `/` (search) and Ctrl+S (save); switches with `role="switch"`; labels on every icon button; `aria-current` in the sidebar, which gains Skills and drops "Add project" (the Projects page has the button).
  - `--text-muted` went from `#555555` (2.6:1 on black) to `#8c8c8c` to pass WCAG AA; axe found no serious or critical issue on any dashboard page.
  - The dashboard stays English and left-to-right (D-026); Arabic fields are `dir="rtl"` and `lang="ar"`, and so is the Arabic half of each error.
  - The dashboard keeps its dark look (D-021). The rebuilt components use only CSS variables and new classes in `dashboard.css`, so they left `scripts/design-tokens-legacy.json` (with the deleted `DeleteModal.tsx` and `ImageUploader.tsx`); the sidebar, overview, login, settings and background stay listed.
- **A7 review fixes:**
  - **One upload queue** (`src/lib/upload-queue.ts`) for every drop and retry. Each drop had its own queue sharing one counter, so a file dropped while two uploads ran waited forever and locked Save. Unit-tested.
  - **A failed change undoes only its own row**, in the table and the skills manager. Restoring the whole list also undid other changes that had succeeded meanwhile.
  - **One save at a time:** Ctrl+S twice no longer creates a project twice.
  - **Fields are checked as you type only after the first submit:** a new empty highlight no longer shows an error at once, and the slug's error clears when the title fills it.
  - **A save whose skills failed to link is a warning, not a success:** the form stays (on the new project's own page) and says to save again.
  - **Smaller fixes:**
    - ids that are not strings are refused, not thrown on;
    - Arabic titles in the table are `dir="rtl"`;
    - the language tab's error dot is `aria-hidden`, with a screen-reader text.
  - **Toasts use sonner's dark theme:** the light error toast failed WCAG AA contrast. The e2e now also runs axe with errors and a toast on screen.
  - **Production images:** every image of the five public projects is on this Supabase's `projects` bucket (checked on the live pages), so the new image rule does not block editing them. The hidden drafts could not be checked from outside. If a draft holds an image from another host, its form shows the error until that image is removed or re-uploaded.
- **Checked:**
  - unit: `tests/unit/dashboard/project-schema.test.ts`, `project-actions.test.ts`, `skill-actions.test.ts` (against `tests/unit/data/fake-supabase.ts`), `droppedFiles` in `tests/unit/images/cleanup.test.ts`, and the new actions in the R8 admin test;
  - browser: `e2e/dashboard.spec.ts` on a local build with mock data: axe on six dashboard pages, the table's switches, order, search and delete dialog, the form's bilingual errors, slug and unsaved-changes guard, and the skills manager. It signs its own session, so it runs only with `DASHBOARD_TEST_SECRET` set to the local server's `SESSION_SECRET`, and is skipped otherwise (CI, production).
  - **Not checked against a real database:** the writes were exercised against the fake client only. The first saves on production are the real test; the owner should edit one project and one skill after the deploy and check the site.

## D-040 L-2 production QA — Accepted (2026-12-12)

Checked on the production URL after #27 (`fe3a745`).

- **E2E against production** (`PW_CHANNEL=msedge BASE_URL=https://mohammed-salha-portfolio.vercel.app`): 145 passed, 30 skipped, 29 failed.
  - **The 29 failures come from the data, not from bugs.** These specs encode the mock data: 3 projects and their slugs, 3 carousel tabs, the mock contact settings, the mock skill counts, and the archive's reduced-motion row at index 2. Production has 5 projects and 30 skills. The affected specs: `archive` (counts, slugs, reduced-motion row), `case-study` (mock-specific projects), `closing` (contact links from `mockSiteSettings`), `featured` (3 tabs) and `skills` (counts). They pass on the mock build in CI.
  - The 3 CV tests failed on the first run and passed on a rerun: the owner uploaded the CV during the run. `/cv.pdf` is now 200.
  - `e2e/hero.spec.ts` expected exactly one image preload. Production has two: the portrait at high priority, plus the first carousel screenshot, which React preloads at normal priority because it is not lazy. The test now counts only high-priority image preloads (exactly one, the portrait) and passes on production.
  - The 30 skipped are the dashboard spec (it needs `DASHBOARD_TEST_SECRET`) and the baseline project.
- **Lighthouse, mobile, production** (12.8.2, headless Edge):

  | Page  | Performance            | Accessibility | Best Practices | SEO | CLS | Script transfer |
  | ----- | ---------------------- | ------------- | -------------- | --- | --- | --------------- |
  | `/ar` | 89, 88, 95 (median 89) | 100           | 96             | 100 | 0   | 130 KB          |
  | `/en` | 97                     | 100           | 96             | 100 | 0   | 130 KB          |
  - **`/ar` performance is under the 95 budget.** Its simulated LCP is 2.6–3.3 s, against 2.3 s on `/en`. The LCP element is the hero ring's `<text>`, the decorative circle of words, which waits for the Arabic font. Per D-024, LCP is judged on real visitors (Speed Insights, mobile p75), not on Lighthouse's simulated LCP. No change now; see the Backlog.
  - **Best Practices 96 is a false positive** from the `font-size` audit ("19% legible text"). It reads the ring text's computed `7.6px`, but that text sits in an SVG with a `0 0 200 200` viewBox, scaled to about 17px on screen, and it is `aria-hidden`.
  - Script transfer is 130 KB, under the 180 KB budget. CLS is 0.

- **Secrets:** the 15 production JS chunks loaded by `/ar`, `/en`, `/dashboard/login` and a case study contain no `service_role`, no JWT, no bcrypt hash and no secret environment-variable name. The signed-in dashboard pages' chunks were not fetched; client code cannot read server-only variables.
- **Error pages:** an unknown project, an unknown path and `/x.txt` each give 404. `/500` redirects (307) to `/ar/500`, as designed (D-038).
- **Analytics:** Speed Insights is on (`/_vercel/speed-insights/script.js` is 200). Vercel Web Analytics is not installed; the checklist accepts Speed Insights alone.
- **P0-3 final check:** `public/` is 168 KB (under 300 KB), and `git grep -il salla -- src scripts` is empty.
- **Data and dashboard:** `0003_skills.sql` is applied (D-038). The owner signed in to the production dashboard after #27 and reported that it works.
- **Left for the owner, before L-2 is done:**
  - test by hand on a real Android phone and a real iPhone, in Arabic and in English;
  - upload real screenshots for every featured project;
  - check Speed Insights' mobile p75 LCP (under 2.0 s) once real traffic arrives.

## D-041 Short slides, GitHub optional, project content — Accepted (2026-12-12)

- **Featured slide:** the slide shows the first sentence of the description (`projectSummary()` in `src/lib/featured.ts`, cut at a word after 200 characters) and no highlights. The full description and all highlights stay on the case study.
  - Why: the frame is as tall as the copy beside it. When the descriptions grew to a full paragraph with highlights, the screenshot's frame grew from about 480px to 700–900px at 1280px wide and cropped the image. It is 480px again for every live project's text, in both languages.
  - For the owner: a description's first sentence is its summary on the home page, so it must stand alone. The form says so under the field.
- **A GitHub repository is optional (owner; replaces the second condition of D-004):** every published project is public. The case study already hides the code button when there is no link.
  - `supabase/migrations/0004_optional_github.sql` changes the read policy to `using (published)`. Unpublished projects stay hidden, and `project_skills` follows the project.
  - The archive filter, the form's and the server action's publish checks, and the dashboard's "no GitHub link" status are gone.
  - Lamsa and Lolo were already `published`, and their old rows mentioned Salla. So 0004's policy change and their new text and tags ran as one transaction, not as 0004 followed by an update.
  - Re-running 0002 restores the old policy; run 0004 again after it.
  - A new project in the form now starts as a draft. The GitHub rule used to stop an unfinished one from going live on its first save.
- **Content, on production (2026-12-12, approved by the owner):**
  - Fuller formal descriptions, 6 highlights and tags for Arzaq, Saree3, Al-Amanah, Al-Nakhba and Oud, written from the live sites.
  - The graduation project's row (`graduation-project-platform`, `platform`, published, not featured, no cover yet).
  - The skills Express, Socket.IO and MongoDB, linked to it.
  - Lamsa and Lolo: 0004's policy, new descriptions, 6 highlights and tags. A change in the SQL editor does not refresh the site's cache: pages show it within an hour, or after the next deploy or dashboard save.
- **Lamsa and Lolo text:** written from their live sites after trying them. Lolo's cart works in the browser; Lamsa's cart page is a design only, and Lolo's age links, filters and sorting do not change the product list, so the text does not claim them as features.
- **Checked:** unit tests, including 0004 in a real Postgres engine (`tests/unit/db/optional-github-sql.test.ts`); `featured`, `archive`, `case-study` and `dashboard` e2e on a local build with mock data.
- **A7 review fixes:** the summary does not stop at an abbreviation, a version or a list number; e2e tests for the slide's summary and frame height; leftover "GitHub link" texts in the dashboard and README; the draft default and the re-run note above.

## D-042 iPhone fixes: the ring as outlines, taller word rows, the project picture — Accepted (2026-12-13)

The owner's iPhone showed three faults.

- **Ring text:** the letters were broken, overlapping, and left a gap. Safari's engine, which every iPhone browser uses, does not shape Arabic along an SVG `<textPath>`. Chromium does, so no test or desktop check showed it.
  - The words are now vector outlines, the same in every browser. `scripts/hero-ring.mjs` shapes them with the site's own font (IBM Plex Sans Arabic 600, from a build's `.next/static/media`) and bends them onto the circle. It writes `src/components/sections/home/hero-ring.ts`: one sector, drawn 3 times in Arabic and 2 in English.
  - It shapes with the `fontkit` copy inside `next/font`, so there is no new dependency. A Next upgrade may move that file; only the script would need a change, not the site.
  - To change the words: edit the phrases in the script, run `npm run build`, then `node scripts/hero-ring.mjs`. They are no longer in the message files. Assistive technology never read them.
  - The Arabic phrases now follow each other right to left, and the circle closes without a gap.
  - The ring is no longer text, so it can no longer be the LCP element (see D-040 and the backlog).
- **Rotating words:** rows were as tall as the line (1.35em), less than Alexandria's Arabic letters need. So the tails of one phrase were cut and showed above the next, in every browser. Rows are now 1.8em, with a negative margin that keeps the layout.
- **Project page, main picture:** on phones it was wider than its frame and left the screen. The well had both a minimum height (240px) and a 16:9 ratio; where 16:9 of the width is under 240px, Safari widens the box to keep both, and Chromium does not. The project page's well now has the ratio only, so phones show the whole 16:9 picture. The home slides keep the minimum height, without a ratio.
- **Checked:** Chromium only, with e2e tests for all three. D-043 checks them in Safari's engine.

## D-043 A check of the whole site in Safari's engine — Accepted (2026-12-14)

Two of the three faults in D-042 show only in Safari, so the site was checked in Playwright's WebKit (27.2, official download): the home page, all 8 project pages and the 404 page, in Arabic and English, at iPhone 14 size on production.

- **Layout:** no horizontal overflow, nothing outside the screen, no broken picture, no script error. The hero ring, the rotating words and the project picture (D-042) are right.
- **Found and fixed:** the keyboard focus ring of the first tab in the featured section was cut at the screen side. The section clipped with `overflow-clip-margin: 8px`, which Safari ignores. The section is now 8px wider on each side, inside the gutter, and needs no margin property.
- **New Playwright project `webkit`:** run `npx playwright install webkit` once, then `npx playwright test --project=webkit` against `BASE_URL`. CI and `npm run e2e` stay on Chromium.
- **Tests skipped in WebKit:** those that Tab to links (Safari's Tab skips links unless the visitor turns it on) and those that use Chromium's DevTools protocol (the touch swipe, the drawn font names). So the swipe is not tested in Safari's engine.
- **Not a site fault, as far as known:** WebKit on Windows draws words that end in a mark (كاملًا, تجربةً) a little above the line, with web fonts. The iPhone shapes text with Apple's own engine, so this should not appear there; the owner's phone check confirms it.

## D-044 The ring's letters join again — Accepted (2026-12-14)

- **Fault:** the owner saw "م ه ندس" instead of "مهندس" in the hero ring. The outlines from D-042 had the unjoined letters drawn in, so every browser showed them. D-042 and D-043 checked the ring and missed it.
- **Cause:** the `fontkit` copy in `next/font` keeps state between calls. With one font object for all phrases, the third phrase lost the joins of its first letters.
- **Fix:** `scripts/hero-ring.mjs` loads the font again for each phrase, and stops with an error if a letter that touches a neighbour has its standalone shape. With the old shared font, the check does stop it.
- The focus-ring test (D-043) now waits for the smooth scroll to end; on the live site it sometimes measured too early.

## D-045 The marquee never pauses — Accepted (2026-12-14)

The owner asked for the stack band to keep moving under the mouse and to lose its pause button. Both are gone, with their message keys; this replaces the pause described in D-022 and the SPEC's "pauses on hover".

- **Trade-off:** WCAG 2.2.2 (level A) asks for a way to pause content that moves for more than 5 seconds. The band no longer meets it, except for visitors whose device asks for reduced motion: there it does not move. The list is still read once by screen readers. axe does not check this rule.

## D-046 Missing files are a 404, not a 500 — Accepted (2026-12-14)

- **Fault:** `/x.txt`, or any first segment with a dot that is no real file, answered 500 with the "something went wrong" page. The middleware lets dots through, so the address reached `[locale]`. The layout answers that with a 404, but the home page and its metadata run alongside it and failed first on the language "x.txt". D-040 had recorded a 404 here.
- **Fix:** an `afterFiles` rewrite in `next.config.ts` sends such addresses to a path no route has, so `global-not-found.tsx` renders the site's own 404. Real files and fixed routes (`/cv.pdf`, `/robots.txt`, the icons) are matched before it. The home page also checks the language itself.
- `e2e/locale.spec.ts` covers it.

## D-047 Project closed — Accepted (2026-12-14)

The owner tested the live site by hand, reported it fine, and asked to close the project.

- **Content:** 8 published projects. The 5 featured ones all have real screenshots; the graduation project is now one of them, and Oud is in the archive only.
- **Supabase (read-only query):**
  - row level security is on for every table in `public` and for `storage.objects`;
  - the only public policies are reads: published projects, skills, and the links of visible projects;
  - Storage has no policy at all, so only the server's service key can write a file;
  - `cv` and `site-settings` are private; the old public address of the settings file no longer serves it. `projects` is public, for the pictures.
- **Tests on a local build:** 268 unit tests. The full e2e suite in Edge: 190 passed; 3 timed out under load and passed when run again. In Safari's engine, the hero, header, featured, closing and case-study specs: 108 passed. After D-046 the affected specs ran again in Edge: 84 passed.
- **Lighthouse:** on the local build accessibility and SEO are 100, and so is Best Practices apart from a script that only Vercel serves. CLS is 0 and script transfer 122 KB. The LCP element is now the portrait, no longer the ring.
- **Known gaps, accepted at closing:**
  - Mobile performance on `/ar` against the budget of 95: the last valid production figure is D-040's median of 89. The connection was too unstable to measure production again; the local build gave 79, 85 and 84 for `/ar` and 88 for `/en`, which D-040 measured at 97 on production, so local figures run lower.
  - Speed Insights' mobile p75 LCP (under 2.0 s) needs real visitors.
  - The touch swipe is not tested automatically in Safari's engine (D-043).
  - PRs #30 to #32 and the closing PR had no separate A7 review.

## Backlog (not in scope until A0 schedules it)

- Run `npm run e2e` in CI against each PR's Vercel preview URL (D-019).
- Report the Windows `next-font-manifest.json` path bug upstream, or measure on Linux only (D-023).
- Content-Security-Policy and security headers in `next.config.ts` (A1).
- Slug redirects table if slugs ever change after publish (R9 alternative).
- `src/app/global-error.tsx`, so an error in `[locale]/layout.tsx` gets a branded page too (A7 review of batch 1).
- The English header overflows by 12px at 320px wide (below the 360–1920px range in PLAN), from P4-1's controls; tighten the logo or gaps if 320px becomes a target (A7 review of P4-3).
- Watch Vercel ISR writes; if random project slugs ever drive them up, add a firewall or rate-limit rule (D-029).
- Make the data-dependent e2e specs (`archive`, `case-study`, `closing`, `featured`, `skills`) data-agnostic, or mark them mock-only, so the whole suite can run against production (D-040).
- If Speed Insights shows a slow mobile LCP on `/ar`: make the Arabic font cheaper to load (D-040). The ring is no longer text (D-042), so measure again first.

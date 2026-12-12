# Content brief

Owner: A4. Inputs: the CV (`Mohammed Salha Junior Full-Stack Developer - CV.pdf`, received 2026-11-20, kept outside the repo) and the design mockup ([design/SPEC.md](design/SPEC.md)).

**Rule:** the CV is the source of truth for facts (dates, stack, claims). The mockup is the source of truth for tone, structure and Arabic phrasing. When they disagree, follow the CV and list the conflict below for the owner. Contact values (email, phone, WhatsApp, LinkedIn) are **not** copy: they come from dashboard settings (D5-5) and are not written into message files or docs.

## Facts from the CV

- **Name:** Mohammed Majed M Salha (site uses "محمد صالحة" / "Mohammed Salha").
- **Title:** Junior Full-Stack Developer. Based in Gaza, Palestine.
- **Summary:** Computer Engineering graduate; builds complete web apps with TypeScript (Next.js, React) and Python (FastAPI). Shipped a real-time POS with WebSocket barcode scanning and an Arabic RTL marketplace with auth, real-time messaging and subscription billing. Strong fundamentals in data structures, algorithms, databases and testing.
- **Skills:**
  - Languages: TypeScript, Python, SQL
  - Frontend: Next.js, React, Tailwind CSS, Framer Motion, responsive design, RTL (Arabic) UI
  - Backend: FastAPI, Node.js, REST APIs, WebSockets, authentication (NextAuth.js), role-based access control
  - Databases: PostgreSQL (Neon), SQLite, Alembic migrations
  - Tools: Git, GitHub, Cloudflare R2, Upstash Redis, unit testing
- **Education:** Islamic University of Gaza, B.Eng. Computer Engineering, Aug 2020 – Jun 2025, GPA 82.49% (Very Good).
- **Experience:** Data Entry & Data Coordinator, Ofoq Academy (Afaq), Gaza, Jan 2026 – Jun 2026; 2,000+ monthly records across 5+ projects at 99% accuracy; automated Excel reporting that saved 10+ hours per cycle.
- **Languages:** Arabic (native), English (B2).

### Projects in the CV

**Saree3 POS: full-stack point-of-sale platform** (GitHub link in CV)
Stack: FastAPI, TypeScript, WebSockets, PostgreSQL, SQLite, PWA.

- FastAPI backend, REST APIs, desktop cashier interface, mobile PWA that scans barcodes over WebSocket.
- Returns, invoicing, role-based access control, Telegram alerts; local-first architecture with local SSL deployment.
- Dual database support (PostgreSQL and SQLite) with Alembic migrations and async SQLAlchemy; 20+ unit tests.

**Arzaq: Arabic RTL services marketplace** (GitHub link in CV)
Stack: Next.js, TypeScript, Neon PostgreSQL, NextAuth.js v5, Cloudflare R2, Upstash Redis.

- Full-stack RTL marketplace connecting service seekers and providers; relational PostgreSQL schema.
- Auth and sessions with NextAuth.js v5, with security hardening across the auth and data layers.
- Real-time messaging and a subscription revenue model; R2 for storage, Upstash Redis for caching.

## Project inventory

Scope rule: a published project needs no GitHub URL (D-041), and has no Salla content (non-goals). The table below is the state before the rebuild; D-041 lists what is live.

| Project                                          | In CV | In mockup               | In seed / DB today                                         | GitHub URL known                                                                          | Publishable now                                                                              |
| ------------------------------------------------ | ----- | ----------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Arzaq                                            | Yes   | Featured 01, archive 01 | `arzaq-marketplace`, live `arzaq-ps.vercel.app`            | Yes: `github.com/Mhmdsalha/arzaq` (repo homepage `arzaq-nine.vercel.app`)                 | Yes                                                                                          |
| Saree3 POS                                       | Yes   | Featured 02, archive 02 | `saree3-pos` (category `pos`), live `saree3pos.vercel.app` | Yes: `github.com/Mhmdsalha/saree3-pos-project`                                            | Yes                                                                                          |
| Graduation project (project-management platform) | No    | Featured 03, archive 03 | No                                                         | Yes: `github.com/Mhmdsalha/graduation-project-platform` (8 screenshots in `screenshots/`) | Yes, needs a DB row (D1-2)                                                                   |
| Al-Amanah car showroom                           | No    | Featured 04, archive 04 | No                                                         | Yes: `github.com/Mhmdsalha/al-amanah-cars` (live `al-amanah-cars.vercel.app`)             | Yes, needs a DB row (D1-2)                                                                   |
| Al-Nakhba real estate                            | No    | Archive 05              | `al-nakhba-real-estate`                                    | Yes                                                                                       | Yes                                                                                          |
| Lamsa beauty store                               | No    | Archive 06              | `lamsa-beauty-store`, category **`salla`**                 | No                                                                                        | **No**: Salla and no repo                                                                    |
| Oud abaya store                                  | No    | No                      | category `salla` (removed from seed in P0-3)               | Yes: `github.com/Mhmdsalha/oud-store-design` (live `oud-store-design.vercel.app`)         | Yes, as category `store` (D1-2): the repo is a standalone Next.js storefront, not Salla code |
| Lolo kids store                                  | No    | No                      | category `salla`                                           | No                                                                                        | Remove (P0-3)                                                                                |

### GitHub repositories (received 2026-11-20, all public)

| Project               | Repository                                                 | What the repo says                                                                                                 |
| --------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Arzaq                 | `https://github.com/Mhmdsalha/arzaq`                       | Next.js 16 App Router, TypeScript, Prisma, React Hook Form + Zod; homepage `arzaq-nine.vercel.app`                 |
| Saree3 POS            | `https://github.com/Mhmdsalha/saree3-pos-project`          | Python backend, React UI for desktop and mobile with phone barcode scanning; TypeScript + Python (+ Rust launcher) |
| Graduation project    | `https://github.com/Mhmdsalha/graduation-project-platform` | React + Tailwind client, Node.js + Express API, MongoDB, JWT, Socket.IO; 8 screenshots in the repo                 |
| Al-Amanah cars        | `https://github.com/Mhmdsalha/al-amanah-cars`              | Next.js, React, Tailwind CSS, optional Supabase; live `al-amanah-cars.vercel.app`                                  |
| Al-Nakhba real estate | `https://github.com/Mhmdsalha/al-nakhba-real-estate`       | already in the seed data                                                                                           |
| Oud abaya store       | `https://github.com/Mhmdsalha/oud-store-design`            | Standalone Next.js App Router + TypeScript storefront, frontend-only with mocked data; no Salla code or mention    |

The Salla rule (non-goals) is about Salla platform work. A standalone Next.js storefront like Oud is publishable under the `store` category; Lamsa and Lolo (also `*-store-design.vercel.app`) are too, without a repository (D-041).

These settle part of the conflicts below: C-1 (the Saree3 UI is React, as the design says, plus TypeScript per the CV) and add a third Arzaq URL to C-3 (`arzaq-nine.vercel.app`, from the repo). The live URL for each project is still the owner's call.

## Conflicts for the owner

| #    | Conflict                           | Mockup says                                           | CV / repo says                                            | A0 proposal                                                                                                                                                                                                                                                                                                                                          |
| ---- | ---------------------------------- | ----------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-1  | Saree3 stack                       | FastAPI · React · WebSocket · Python                  | FastAPI, TypeScript, WebSockets, PostgreSQL, SQLite, PWA  | Use the CV list; add React only if the cashier UI is React                                                                                                                                                                                                                                                                                           |
| C-2  | Saree3 and Arzaq labels            | "مشروع تدريبي" (training)                             | CV says "shipped"; Arzaq copy says complete and published | **Owner (2026-11-21): keep "مشروع تدريبي" (training) for both, as in the design.**                                                                                                                                                                                                                                                                   |
| C-3  | Arzaq URL                          | `arzaq.app`                                           | Seed: `arzaq-ps.vercel.app`                               | **Owner (2026-11-21): live URL is `arzaq-ps.vercel.app`.**                                                                                                                                                                                                                                                                                           |
| C-4  | Saree3 URL                         | `saree3-pos.local`                                    | Seed: `saree3pos.vercel.app`                              | Use the Vercel URL, or hide "live preview"                                                                                                                                                                                                                                                                                                           |
| C-5  | Skills not in the CV               | Prisma, MongoDB, Express, Socket.IO, Supabase, Vercel | Absent from CV                                            | **Settled (2026-12-03, D-038):** Prisma, Supabase and Vercel are in, from the repositories; MongoDB, Express and Socket.IO were added with the graduation project (2026-12-12, D-041)                                                                                                                                                                |
| C-6  | Skills in the CV not in the mockup | —                                                     | SQL, Node.js, REST APIs, RBAC, Alembic, unit testing      | **Settled (2026-12-03, D-038):** Node.js, REST APIs, Alembic and unit testing are in; RBAC stays in project highlights                                                                                                                                                                                                                               |
| C-7  | Lamsa in the archive               | Shown as a store                                      | Salla, no GitHub                                          | **Owner (2026-11-21): Lamsa (and Lolo) have repositories; links still needed** (no repo by that name in the account yet). Publish as `store` once linked, like Oud. **D1-2 (2026-11-23):** both are `store` and hidden until their GitHub link is added in the dashboard (D-028). **Owner (2026-12-12, D-041):** publish both without a GitHub link. |
| C-8  | Experience (Ofoq Academy)          | Not shown                                             | In CV                                                     | Leave off the site (not a dev role); it stays in the downloadable CV                                                                                                                                                                                                                                                                                 |
| C-9  | GPA, dates, languages              | Not shown                                             | In CV                                                     | Optional: add dates to the education rows; skip GPA                                                                                                                                                                                                                                                                                                  |
| C-10 | Hero claim "مهندس حاسوب"           | Used as title                                         | B.Eng. Computer Engineering                               | Fine as-is                                                                                                                                                                                                                                                                                                                                           |

## Message-file structure

Done in P3-1. See `docs/DECISIONS.md` D-025 for the structure (`site.*` and `home.*`) and the checks. The files are `src/messages/ar.json` and `src/messages/en.json`.

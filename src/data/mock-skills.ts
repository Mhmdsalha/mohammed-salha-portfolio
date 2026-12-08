import type { Skill } from "@/types";

// Local development only, like mock-projects.ts: used when no Supabase env is set, never in
// production (D-028, D-029). Lets the skills section (P4-6) be built and tested without a
// database. The stack follows the CV (docs/CONTENT.md); the links use the three mock projects.
// React has no project on purpose, to exercise a tile without a "used in" line.

const NAKHBA = "al-nakhba-real-estate";
const ARZAQ = "arzaq-marketplace";
const SAREE3 = "saree3-pos";

type Row = [name: string, abbr: string, projectSlugs: string[]];

const rows: Record<Skill["category"], Row[]> = {
  frontend: [
    ["Next.js", "Nx", [NAKHBA, ARZAQ]],
    ["TypeScript", "TS", [NAKHBA, ARZAQ, SAREE3]],
    ["React", "Re", []],
    ["Tailwind CSS", "Tw", [NAKHBA]],
    ["Arabic RTL UI", "RTL", [NAKHBA, ARZAQ, SAREE3]]
  ],
  backend: [
    ["Python", "Py", [SAREE3]],
    ["FastAPI", "FA", [SAREE3]],
    ["WebSocket", "WS", [SAREE3]],
    ["NextAuth.js", "Au", [ARZAQ]]
  ],
  database: [
    ["PostgreSQL", "Pg", [ARZAQ, SAREE3]],
    ["SQLite", "SQL", [SAREE3]],
    ["Upstash Redis", "Rd", [ARZAQ]]
  ],
  infra: [
    ["Vercel", "Vc", [NAKHBA, ARZAQ]],
    ["Cloudflare R2", "R2", [ARZAQ]]
  ],
  ai: [
    ["ChatGPT", "GPT", []],
    ["Claude", "Cl", []],
    ["Claude Code", "CC", []],
    ["Prompt engineering", "PE", []],
    ["AI-assisted development", "AI", []]
  ]
};

export const mockSkills: Skill[] = Object.entries(rows).flatMap(([category, list]) =>
  list.map(([name, abbr, projectSlugs], index) => ({
    id: `mock-skill-${abbr.toLowerCase()}`,
    name,
    abbr,
    category: category as Skill["category"],
    order_num: index + 1,
    projectSlugs
  }))
);

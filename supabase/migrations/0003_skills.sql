-- The skills of the site (P4-6, D-038), from the owner's CVs and the dependency files of the public
-- repositories. Safe to re-run: it updates these skills by name, adds missing project links and
-- never deletes a row. Run it after the site version that knows the "ai" category is live.

begin;

-- 0. The old public "site-settings" bucket held contact details that the site no longer shows
--    (D-038). Make it private now instead of waiting for the next save in the dashboard. Storage
--    exists only on Supabase, not in the test engine.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set public = false where id = 'site-settings';
  end if;
end $$;

-- 1. A fifth category for AI skills.
alter table public.skills drop constraint if exists skills_category_check;
alter table public.skills add constraint skills_category_check
  check (category in ('frontend', 'backend', 'database', 'infra', 'ai'));

-- 2. The skills, in tab order.
insert into public.skills (name, abbr, category, order_num) values
  ('TypeScript',     'TS',  'frontend', 1),
  ('React',          'Re',  'frontend', 2),
  ('Next.js',        'Nx',  'frontend', 3),
  ('Tailwind CSS',   'Tw',  'frontend', 4),
  ('Framer Motion',  'FM',  'frontend', 5),
  ('Arabic RTL UI',  'RTL', 'frontend', 6),
  ('PWA',            'PWA', 'frontend', 7),
  ('Python',         'Py',  'backend',  1),
  ('FastAPI',        'FA',  'backend',  2),
  ('Node.js',        'No',  'backend',  3),
  ('REST APIs',      'API', 'backend',  4),
  ('WebSocket',      'WS',  'backend',  5),
  ('NextAuth.js',    'Au',  'backend',  6),
  ('PostgreSQL',     'Pg',  'database', 1),
  ('SQLite',         'SQL', 'database', 2),
  ('Prisma',         'Pr',  'database', 3),
  ('SQLAlchemy',     'SA',  'database', 4),
  ('Alembic',        'Al',  'database', 5),
  ('Supabase',       'Sb',  'database', 6),
  ('Upstash Redis',  'Rd',  'database', 7),
  ('Git & GitHub',   'Git', 'infra',    1),
  ('Vercel',         'Vc',  'infra',    2),
  ('Cloudflare R2',  'R2',  'infra',    3),
  ('Docker',         'Dk',  'infra',    4),
  ('Unit testing',   'UT',  'infra',    5),
  -- AI tools the owner uses day to day (owner's request); no project lists them.
  ('ChatGPT',                 'GPT', 'ai', 1),
  ('Claude',                  'Cl',  'ai', 2),
  ('Claude Code',             'CC',  'ai', 3),
  ('Prompt engineering',      'PE',  'ai', 4),
  ('AI-assisted development', 'AI',  'ai', 5)
on conflict (name) do update
  set abbr = excluded.abbr, category = excluded.category, order_num = excluded.order_num;

-- 3. Which project uses what. A slug that does not exist is skipped.
insert into public.project_skills (project_id, skill_id)
select project.id, skill.id
from (values
  ('arzaq-marketplace', array['TypeScript', 'React', 'Next.js', 'Tailwind CSS', 'Framer Motion',
    'Arabic RTL UI', 'NextAuth.js', 'PostgreSQL', 'Prisma', 'Upstash Redis', 'Git & GitHub',
    'Vercel', 'Cloudflare R2']),
  ('saree3-pos', array['TypeScript', 'React', 'Tailwind CSS', 'Arabic RTL UI', 'PWA', 'Python',
    'FastAPI', 'REST APIs', 'WebSocket', 'PostgreSQL', 'SQLite', 'SQLAlchemy', 'Alembic',
    'Git & GitHub', 'Unit testing']),
  ('al-amanah-cars-website', array['TypeScript', 'React', 'Next.js', 'Tailwind CSS',
    'Arabic RTL UI', 'Supabase', 'Git & GitHub', 'Vercel']),
  ('al-nakhba-real-estate', array['TypeScript', 'React', 'Next.js', 'Tailwind CSS',
    'Framer Motion', 'Arabic RTL UI', 'Git & GitHub', 'Vercel']),
  ('oud-abaya-store', array['TypeScript', 'React', 'Next.js', 'Tailwind CSS', 'Framer Motion',
    'Arabic RTL UI', 'Git & GitHub', 'Vercel'])
) as used (slug, names)
join public.projects project on project.slug = used.slug
join public.skills skill on skill.name = any (used.names)
on conflict do nothing;

commit;

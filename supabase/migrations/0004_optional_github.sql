-- A GitHub link is optional (D-041, the owner's decision of 2026-12-12; it replaces D-004's second
-- condition): every published project is public. Unpublished ones stay hidden. Safe to re-run.
--
--  * Re-running 0002 puts the old rule back: run this file again after it.
--  * This makes rows public that were hidden only because they had no repository. Check them first:
--      select slug, tags from public.projects where published and github_url is null;
--    To change such rows in the same step, put the updates inside the block below. Do not wrap
--    this file in another transaction: its commit would end that one early.

begin;

alter policy "Public read published projects" on public.projects using (published);

commit;

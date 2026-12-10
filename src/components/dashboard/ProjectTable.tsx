"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Edit, GripVertical, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProject, reorderProjects, setProjectFlag } from "@/actions/projects";
import { ConfirmDialog, Switch, move, useSlashToFocus } from "@/components/dashboard/FormParts";
import { GlassCard } from "@/components/dashboard/GlassCard";
import type { Project } from "@/types";

type View = "archive" | "featured";

const byFeaturedOrder = (a: Project, b: Project) =>
  (a.featured_order ?? Infinity) - (b.featured_order ?? Infinity) || a.order_num - b.order_num;

/**
 * The projects table (D5-1): search, published and featured switches, and the archive and
 * carousel orders, changed by dragging a row or with its arrow buttons. Every change shows at
 * once and is undone if the server refuses it.
 */
export function ProjectTable({ projects }: { projects: Project[] }) {
  const [items, setItems] = useState(projects);
  const [view, setView] = useState<View>("archive");
  const [query, setQuery] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [toDelete, setToDelete] = useState<Project | null>(null);
  const [, startTransition] = useTransition();
  const search = useRef<HTMLInputElement>(null);
  useSlashToFocus(search);

  // A server refresh (after a save elsewhere) replaces the local copy.
  useEffect(() => setItems(projects), [projects]);

  const ordered = useMemo(
    () =>
      view === "archive"
        ? [...items].sort((a, b) => a.order_num - b.order_num)
        : items.filter((project) => project.featured).sort(byFeaturedOrder),
    [items, view]
  );

  const visible = useMemo(() => {
    const value = query.toLowerCase().trim();
    if (!value) return ordered;
    return ordered.filter((project) =>
      `${project.title_en} ${project.title_ar} ${project.slug} ${project.category}`
        .toLowerCase()
        .includes(value)
    );
  }, [ordered, query]);

  const canReorder = query.trim() === "" && ordered.length > 1;

  const setBusyFor = (id: string, on: boolean) =>
    setBusy((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /**
   * Undoes one failed change: puts back only the given fields of the given rows, so other
   * changes that succeeded meanwhile stay (A7 review).
   */
  const restore = (rows: Project[], fields: Array<keyof Project>) => {
    const before = new Map(rows.map((row) => [row.id, row]));
    setItems((current) => {
      const restored = current.map((item) => {
        const old = before.get(item.id);
        if (!old) return item;
        return { ...item, ...Object.fromEntries(fields.map((field) => [field, old[field]])) };
      });
      // A deleted row that failed to delete comes back.
      const missing = rows.filter((row) => !current.some((item) => item.id === row.id));
      return [...restored, ...missing];
    });
  };

  const commitOrder = (next: Project[]) => {
    const field = view === "archive" ? "order_num" : "featured_order";
    const position = new Map(next.map((project, index) => [project.id, index + 1]));
    setItems((current) =>
      current.map((project) =>
        position.has(project.id)
          ? view === "archive"
            ? { ...project, order_num: position.get(project.id)! }
            : { ...project, featured_order: position.get(project.id)! }
          : project
      )
    );
    startTransition(async () => {
      const result = await reorderProjects(
        view,
        next.map((project) => project.id)
      ).catch(() => ({ success: false, message: "Saving failed. Check your connection." }));
      if (result.success) {
        toast.success(result.message);
      } else {
        restore(next, [field]);
        toast.error(result.message);
      }
    });
  };

  const moveRow = (from: number, to: number) => {
    if (!canReorder) return;
    const next = move(ordered, from, to);
    if (next !== ordered) commitOrder(next);
  };

  const toggle = (project: Project, flag: "published" | "featured", value: boolean) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== project.id) return item;
        if (flag === "published") return { ...item, published: value };
        const lastPlace = Math.max(0, ...current.map((other) => other.featured_order ?? 0));
        return {
          ...item,
          featured: value,
          featured_order: value ? (item.featured_order ?? lastPlace + 1) : null
        };
      })
    );
    setBusyFor(project.id, true);
    startTransition(async () => {
      const result = await setProjectFlag(project.id, flag, value).catch(() => ({
        success: false,
        message: "Saving failed. Check your connection."
      }));
      setBusyFor(project.id, false);
      if (result.success) {
        toast.success(result.message);
      } else {
        restore([project], flag === "published" ? ["published"] : ["featured", "featured_order"]);
        toast.error(result.message);
      }
    });
  };

  const confirmDelete = () => {
    const project = toDelete;
    setToDelete(null);
    if (!project) return;
    setItems((current) => current.filter((item) => item.id !== project.id));
    startTransition(async () => {
      const result = await deleteProject(project.id).catch(() => ({
        success: false,
        message: "Deleting failed. Check your connection."
      }));
      if (result.success) {
        toast.success(result.message);
      } else {
        restore([project], []);
        toast.error(result.message);
      }
    });
  };

  if (items.length === 0) {
    return (
      <GlassCard className="p-10 text-center">
        <p className="font-duran text-3xl font-black text-[var(--text-primary)]">No projects yet</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--text-secondary)]">
          Add your first project. It shows on the site once it is published and has a GitHub link.
        </p>
        <Link
          href="/dashboard/projects/new"
          className="focus-ring mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-neon)] px-5 text-sm font-semibold text-[var(--text-primary)]"
        >
          <Plus size={16} aria-hidden /> Add a project
        </Link>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--border)] p-4 md:flex-row md:items-center">
        <div
          role="tablist"
          aria-label="Which order to edit"
          className="tint-field inline-flex rounded-full border border-[var(--border)] p-1"
        >
          {(
            [
              ["archive", "All projects"],
              ["featured", "Featured carousel"]
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={`focus-ring min-h-9 rounded-full px-4 text-sm ${
                view === value
                  ? "tint-neon text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="tint-field flex min-h-11 flex-1 items-center gap-3 rounded-2xl border border-[var(--border)] px-4">
          <Search size={16} className="text-[var(--text-muted)]" aria-hidden />
          <span className="sr-only">Search projects</span>
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects (press /)"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
        </label>
      </div>

      <p className="px-5 pt-4 text-xs text-[var(--text-muted)]" aria-live="polite">
        {query.trim()
          ? "Clear the search to change the order."
          : view === "archive"
            ? "Drag a row, or use its arrows, to set the order of the projects page."
            : "Drag a row, or use its arrows, to set the order of the home page carousel."}
      </p>

      {visible.length === 0 ? (
        <p className="p-10 text-center text-sm text-[var(--text-secondary)]">
          {view === "featured" && !query.trim()
            ? "No featured projects. Turn on “Featured” for a project in All projects."
            : "No project matches this search."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">
              {view === "archive" ? "All projects" : "Featured projects"}, in display order
            </caption>
            <thead className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)]">
              <tr>
                <th className="w-10 px-3 py-4">
                  <span className="sr-only">Drag</span>
                </th>
                <th className="w-12 px-2 py-4">#</th>
                <th className="px-3 py-4">Project</th>
                <th className="px-3 py-4">Category</th>
                <th className="px-3 py-4">Published</th>
                <th className="px-3 py-4">Featured</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((project) => {
                const index = ordered.indexOf(project);
                const hiddenReason = !project.published
                  ? "Hidden: not published"
                  : !project.github_url
                    ? "Hidden: no GitHub link"
                    : null;
                return (
                  <tr
                    key={project.id}
                    draggable={canReorder}
                    onDragStart={(event) => {
                      setDragIndex(index);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(event) => {
                      if (dragIndex === null) return;
                      event.preventDefault();
                      setOverIndex(index);
                    }}
                    onDragLeave={() => setOverIndex(null)}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (dragIndex !== null) moveRow(dragIndex, index);
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    className={`border-t border-[var(--border)] ${
                      overIndex === index && dragIndex !== index ? "drop-target" : ""
                    } ${dragIndex === index ? "opacity-50" : ""}`}
                  >
                    <td className="px-3 py-4 text-[var(--text-muted)]">
                      {canReorder ? (
                        <GripVertical size={16} aria-hidden className="cursor-grab" />
                      ) : null}
                    </td>
                    <td className="px-2 py-4 tabular-nums text-[var(--text-secondary)]">
                      {index + 1}
                    </td>
                    <td className="px-3 py-4">
                      <p className="font-semibold text-[var(--text-primary)]">{project.title_en}</p>
                      <p
                        className="font-arabic text-xs text-[var(--text-secondary)]"
                        lang="ar"
                        dir="rtl"
                      >
                        {project.title_ar}
                      </p>
                      {hiddenReason ? (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{hiddenReason}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-4 text-[var(--text-secondary)]">{project.category}</td>
                    <td className="px-3 py-4">
                      <Switch
                        checked={project.published}
                        disabled={busy.has(project.id)}
                        label={`Published: ${project.title_en}`}
                        onChange={(value) => toggle(project, "published", value)}
                      />
                    </td>
                    <td className="px-3 py-4">
                      <Switch
                        checked={project.featured}
                        disabled={busy.has(project.id)}
                        label={`Featured: ${project.title_en}`}
                        onChange={(value) => toggle(project, "featured", value)}
                      />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <IconButton
                          label={`Move ${project.title_en} up`}
                          disabled={!canReorder || index === 0}
                          onClick={() => moveRow(index, index - 1)}
                        >
                          <ArrowUp size={15} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Move ${project.title_en} down`}
                          disabled={!canReorder || index === ordered.length - 1}
                          onClick={() => moveRow(index, index + 1)}
                        >
                          <ArrowDown size={15} aria-hidden />
                        </IconButton>
                        <Link
                          href={`/dashboard/projects/${project.id}/edit`}
                          aria-label={`Edit ${project.title_en}`}
                          title="Edit"
                          className="focus-ring inline-flex size-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <Edit size={15} aria-hidden />
                        </Link>
                        <button
                          type="button"
                          aria-label={`Delete ${project.title_en}`}
                          title="Delete"
                          onClick={() => setToDelete(project)}
                          className="focus-ring border-danger inline-flex size-9 items-center justify-center rounded-full border text-[var(--danger)]"
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this project?"
        body={
          <>
            <strong className="text-[var(--text-primary)]">{toDelete?.title_en}</strong> and its
            images are deleted for good. This cannot be undone.
          </>
        }
        confirmLabel="Delete project"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </GlassCard>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="focus-ring inline-flex size-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}

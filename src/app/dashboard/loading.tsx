// Dashboard pages read the database on every request (P4-9). The public site has no loading.tsx on
// purpose: its pages are prerendered, and a loading shell would send an unknown project as 200
// before notFound() runs.
export default function DashboardLoading() {
  return (
    <p role="status" className="pt-10 text-sm text-[var(--text-secondary)]">
      Loading…
    </p>
  );
}

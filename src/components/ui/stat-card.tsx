import Link from "next/link";

/** Clickable counter; links to the History page pre-filtered to what it counts. */
export function StatCard({ label, value, hint, color, href }: {
  label: string;
  value: number | string;
  hint: string;
  color: string;
  href: string;
}) {
  return (
    <Link className="stat stat-link" href={href} style={{ "--stat-color": color } as React.CSSProperties}>
      <div className="stat-label">{label}</div>
      <div className="stat-number">{value}</div>
      <div className="stat-hint">{hint}</div>
    </Link>
  );
}

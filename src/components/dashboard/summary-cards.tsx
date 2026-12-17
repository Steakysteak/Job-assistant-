import { StatCard } from "@/components/ui/stat-card";
import type { DashboardOverview } from "@/types/api";

type Summary = DashboardOverview["summary"];

/** Cards in the order the user works through them; each opens History pre-filtered. */
const SUMMARY_CARDS: { label: string; hint: string; color: string; href: string; count: (summary: Summary) => number }[] = [
  { label: "Needs category", hint: "Classifier was unsure", color: "#ab7625", href: "/history?category=NEEDS_REVIEW", count: (summary) => summary.needsCategory },
  { label: "Pending review", hint: "Check details & recipient", color: "#e4775d", href: "/history?status=PENDING_REVIEW", count: (summary) => summary.needsDetails },
  { label: "Ready to send", hint: "Reviewed and complete", color: "#2d8b63", href: "/history?status=READY", count: (summary) => summary.countsByStatus.READY ?? 0 },
  { label: "Sent", hint: "Confirmed by Gmail", color: "#4b87a4", href: "/history?status=SENT", count: (summary) => summary.countsByStatus.SENT ?? 0 },
  { label: "Failed", hint: "Fix and retry", color: "#c45447", href: "/history?status=FAILED", count: (summary) => summary.countsByStatus.FAILED ?? 0 },
];

/** Status counters across all records. */
export function SummaryCards({ summary }: { summary: Summary }) {
  return (
    <section className="stats-grid" aria-label="Application summary">
      {SUMMARY_CARDS.map((card) => (
        <StatCard key={card.label} label={card.label} value={card.count(summary)} hint={card.hint} color={card.color} href={card.href} />
      ))}
    </section>
  );
}

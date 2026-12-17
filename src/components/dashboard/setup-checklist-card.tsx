import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { SurfaceSection } from "@/components/ui/surface-section";
import type { SetupStep } from "@/types/api";

/**
 * Onboarding steps with a direct link to finish each one. Hidden once every
 * required step is done, so a configured app shows only daily work.
 */
export function SetupChecklistCard({ steps }: { steps: SetupStep[] }) {
  const requiredSteps = steps.filter((step) => !step.isOptional);
  const completedRequired = requiredSteps.filter((step) => step.isDone).length;
  if (completedRequired === requiredSteps.length) return null;

  return (
    <SurfaceSection
      className="setup-card"
      title="Finish setup to start sending"
      description={`${completedRequired} of ${requiredSteps.length} required steps done. Analyzing posts already works.`}
    >
      <ol className="checklist">
        {steps.map((step) => (
          <li key={step.key} className={`checklist-item${step.isDone ? " done" : ""}`}>
            {step.isDone ? <CheckCircle2 className="checklist-icon done" /> : <Circle className="checklist-icon" />}
            <div className="checklist-text">
              <strong>{step.label}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.isDone && <Link className="button button-secondary button-small" href={step.actionHref}>{step.actionLabel}</Link>}
          </li>
        ))}
      </ol>
    </SurfaceSection>
  );
}

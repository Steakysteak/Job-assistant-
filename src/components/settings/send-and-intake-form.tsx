import { Save, ShieldCheck } from "lucide-react";
import { FeedbackNotice } from "@/components/ui/feedback-notice";
import { SurfaceSection } from "@/components/ui/surface-section";
import { useSettingsForm } from "@/hooks/use-settings-form";

/** Daily cap, cooldown and Gmail alert intake (toggle, query, poll interval). */
export function SendAndIntakeForm({ onSaved }: { onSaved: () => void }) {
  const { settings, updateSetting, save, isSaving, feedback } = useSettingsForm(onSaved);
  if (!settings) return <div className="loading">{feedback?.text ?? "Loading settings…"}</div>;

  return (
    <SurfaceSection id="intake" className="setting-section" title="Send limits and alert intake" description="The worker only reads mail. It never sends or changes messages." aside={<ShieldCheck size={18} color="#176f50" />}>
      <form className="surface-body" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div className="form-grid">
          <NumberField id="daily-cap" label="Daily send cap (0 = unlimited)" min={0} max={10000} value={settings.dailySendCap} onChange={(value) => updateSetting("dailySendCap", value)} />
          <NumberField id="cooldown" label="Cooldown between sends (seconds)" min={0} max={3600} value={settings.sendCooldownSeconds} onChange={(value) => updateSetting("sendCooldownSeconds", value)} />
          <div className="form-field full">
            <label className="check-row"><input type="checkbox" checked={settings.ingestionEnabled} onChange={(event) => updateSetting("ingestionEnabled", event.target.checked)} />Import job-alert emails from Gmail (read-only)</label>
            <p className="field-help">Needs Gmail read-only permission. After turning this on, click Reconnect Gmail so Google asks for it.</p>
          </div>
          <div className="form-field full">
            <label className="field-label" htmlFor="gmail-query">Gmail search query</label>
            <input id="gmail-query" className="text-input" value={settings.query} onChange={(event) => updateSetting("query", event.target.value)} />
            <p className="field-help">Use a dedicated label, e.g. <code>label:Job-Leads/To-Process newer_than:30d</code>. Mailbox-wide searches are rejected.</p>
          </div>
          <NumberField id="poll-interval" label="Poll interval (minutes, 5–60)" min={5} max={60} value={settings.pollIntervalMinutes} onChange={(value) => updateSetting("pollIntervalMinutes", value)} />
        </div>
        <div className="button-row"><button className="button button-primary" type="submit" disabled={isSaving}><Save />Save settings</button></div>
        <FeedbackNotice feedback={feedback} />
      </form>
    </SurfaceSection>
  );
}

function NumberField({ id, label, min, max, value, onChange }: { id: string; label: string; min: number; max: number; value: number; onChange: (value: number) => void }) {
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} className="text-input" type="number" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

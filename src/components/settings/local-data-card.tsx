import { Download } from "lucide-react";
import { SurfaceSection } from "@/components/ui/surface-section";

/** Backup and export downloads, plus where secrets and data live on disk. */
export function LocalDataCard() {
  return (
    <SurfaceSection title="Local data" description="Everything stays on this machine.">
      <div className="surface-body stack-tight">
        <a className="button button-secondary" href="/api/backup"><Download />Download database backup</a>
        <a className="button button-secondary" href="/api/history?format=csv"><Download />Export history as CSV</a>
        <ul className="field-help plain-list">
          <li><strong>Database:</strong> <code>data/app.db</code> (snapshots in <code>backups/</code>, newest 10 kept)</li>
          <li><strong>Gmail token:</strong> <code>credentials/gmail-token.json</code> (owner-only file permissions)</li>
          <li><strong>OAuth client secret:</strong> <code>.env</code></li>
          <li>All of these are ignored by Git. Never commit or share them.</li>
        </ul>
      </div>
    </SurfaceSection>
  );
}

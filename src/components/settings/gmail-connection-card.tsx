import { ExternalLink, Mail, Unplug } from "lucide-react";
import { SurfaceSection } from "@/components/ui/surface-section";
import type { GmailStatus } from "@/types/api";

/** Gmail OAuth state with connect/reconnect/disconnect and a pointer to the setup guide. */
export function GmailConnectionCard({ gmail, isBusy, onConnect, onDisconnect }: {
  gmail: GmailStatus | null;
  isBusy: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  return (
    <SurfaceSection id="gmail" className="setting-section" title="Gmail connection" description="Tokens stay in the private credentials/ folder on this PC." aside={<Mail size={18} color="#176f50" />}>
      <div className="surface-body worker-meta">
        <div className="meta-row"><span>OAuth credentials (.env)</span><strong className={`status-indicator ${gmail?.isOAuthConfigured ? "connected" : ""}`}>{gmail?.isOAuthConfigured ? "Configured" : "Missing"}</strong></div>
        <div className="meta-row"><span>Gmail</span><strong className={`status-indicator ${gmail?.connected ? "connected" : ""}`}>{gmail?.connected ? "Connected" : "Not connected"}</strong></div>
        <div className="meta-row"><span>Send permission</span><strong>{gmail?.hasSendScope ? "Granted" : "Not granted"}</strong></div>
        <div className="meta-row"><span>Read-only permission</span><strong>{gmail?.hasReadScope ? "Granted" : gmail?.ingestionEnabled ? "Missing: reconnect" : "Not requested"}</strong></div>
        {!gmail?.isOAuthConfigured && (
          <div className="notice notice-warning">Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI to <code>.env</code>, then restart the app. Follow <code>docs/GMAIL_SETUP.md</code>.</div>
        )}
        <div className="button-row">
          <button className="button button-primary" type="button" disabled={isBusy || !gmail?.isOAuthConfigured} onClick={onConnect}>
            <ExternalLink />{gmail?.connected ? "Reconnect Gmail" : "Connect Gmail"}
          </button>
          {gmail?.connected && <button className="button button-danger" type="button" disabled={isBusy} onClick={onDisconnect}><Unplug />Disconnect</button>}
        </div>
        <p className="field-help">Send-only permission is used for applications. Read-only permission is requested only when alert import is on.</p>
      </div>
    </SurfaceSection>
  );
}

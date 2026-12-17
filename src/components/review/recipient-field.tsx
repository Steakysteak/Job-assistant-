/**
 * Recipient picker. Only addresses written in the post can be chosen, so the
 * app never sends to guessed or typed-in addresses.
 */
export function RecipientField({ emails, value, onChange }: {
  emails: string[];
  value: string | null;
  onChange: (email: string | null) => void;
}) {
  return (
    <div className="form-field full">
      <label className="field-label" htmlFor="recipient">Recipient email</label>
      <select
        id="recipient"
        className="select-input"
        value={value ?? ""}
        disabled={emails.length === 0}
        onChange={(event) => onChange(event.target.value || null)}
      >
        {emails.length === 0 && <option value="">No email found in the post</option>}
        {emails.length > 1 && <option value="">Choose one recipient</option>}
        {emails.map((email) => <option key={email} value={email}>{email}</option>)}
      </select>
      {emails.length > 1 && <p className="field-help">Several addresses were found. Only the one you choose receives email, or split them into separate opportunities.</p>}
      {emails.length === 0 && <p className="field-help">Sending stays disabled. The app never guesses addresses.</p>}
    </div>
  );
}

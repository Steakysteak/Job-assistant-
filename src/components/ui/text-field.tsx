/** Labelled single-line input. The id is derived from the label so the label is clickable. */
export function TextField({ label, value, onChange, help, full = false, disabled = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
  full?: boolean;
  disabled?: boolean;
}) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className={`form-field${full ? " full" : ""}`}>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} className="text-input" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      {help && <p className="field-help">{help}</p>}
    </div>
  );
}

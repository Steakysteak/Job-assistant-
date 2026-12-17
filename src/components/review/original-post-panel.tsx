/** Collapsible, unmodified source text. Rendered as text, never as HTML. */
export function OriginalPostPanel({ rawText }: { rawText: string }) {
  return (
    <details className="surface">
      <summary className="surface-heading summary-toggle">
        <div><h2>Original post text</h2><p>Unmodified source for reference</p></div>
      </summary>
      <div className="surface-body original-text">{rawText}</div>
    </details>
  );
}

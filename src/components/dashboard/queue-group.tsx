/** Titled group inside the action queue; renders nothing when it has no items. */
export function QueueGroup({ title, hint, count, children }: {
  title: string;
  hint: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <div className="queue-group">
      <div className="queue-group-heading">
        <h3>{title} <span className="queue-count">{count}</span></h3>
        <p>{hint}</p>
      </div>
      <ul className="queue-list">{children}</ul>
    </div>
  );
}

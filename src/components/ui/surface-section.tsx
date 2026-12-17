/** Card with a heading row (title, description, optional right-side content) and a body. */
export function SurfaceSection({ id, title, description, aside, children, className = "" }: {
  id?: string;
  title: string;
  description?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section id={id} className={`surface ${className}`} aria-labelledby={headingId}>
      <div className="surface-heading">
        <div>
          <h2 id={headingId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Placeholders seeded into default templates. Sending stays disabled while any remain. */
const UNRESOLVED_PLACEHOLDERS = [/\{\{\s*REPLACE_ME\s*\}\}/gi, /\[YOUR NAME\]/gi, /\[ADD RESUME LINK\]/gi];

/** Lists the distinct placeholders still present in a template. */
export function findUnresolvedPlaceholders(subject: string, body: string): string[] {
  const content = `${subject}\n${body}`;
  return UNRESOLVED_PLACEHOLDERS.flatMap((pattern) => [...new Set(content.match(pattern) ?? [])]);
}

/** True when no placeholders remain, so the template may be sent. */
export function isTemplateConfigured(subject: string, body: string): boolean {
  return findUnresolvedPlaceholders(subject, body).length === 0;
}

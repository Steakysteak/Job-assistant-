/** Lower-cases and strips punctuation so "Acme, Inc." and "acme inc" compare equal. */
export function normalizeDuplicateField(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** CR/LF inside a header value would let an attacker inject extra headers (e.g. Bcc). */
export function hasHeaderNewline(value: string): boolean {
  return /[\r\n]/.test(value);
}

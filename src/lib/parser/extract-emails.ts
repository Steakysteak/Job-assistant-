/** RFC-5322-ish address pattern; stricter validation happens in `isPlausibleEmail`. */
const EMAIL_PATTERN = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+/gi;

/** Web links are removed first so query strings like `?ref=a@b.com` are never treated as contacts. */
const URL_PATTERN = /\bhttps?:\/\/\S+/gi;

/** Retina image names such as `logo@2x.png` look like addresses but are file names. */
const FILE_EXTENSION_TLDS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "pdf"]);

const MAX_EMAIL_LENGTH = 254;
const MAX_LOCAL_PART_LENGTH = 64;

/**
 * Finds every distinct, plausible email address in a post, lower-cased,
 * in order of first appearance. Never guesses addresses that are not written out.
 */
export function extractEmails(text: string): string[] {
  const textWithoutLinks = text.replace(URL_PATTERN, " ");
  const candidates = textWithoutLinks.match(EMAIL_PATTERN) ?? [];
  const plausible = candidates.map((email) => email.toLowerCase()).filter(isPlausibleEmail);
  return [...new Set(plausible)];
}

/** Rejects malformed shapes the broad regex still lets through. */
export function isPlausibleEmail(email: string): boolean {
  if (email.length > MAX_EMAIL_LENGTH || email.includes("..")) return false;
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain || localPart.length > MAX_LOCAL_PART_LENGTH) return false;
  if (localPart.startsWith(".") || localPart.endsWith(".")) return false;
  const topLevelDomain = domain.split(".").at(-1) ?? "";
  return /^[a-z]{2,}$/.test(topLevelDomain) && !FILE_EXTENSION_TLDS.has(topLevelDomain);
}

import { TECHNOLOGY_RULES } from "../classifier/rules";
import { findLabelledValue } from "./post-lines";
import { KNOWN_CITIES } from "./extract-location";

const MAX_FIELD_LENGTH = 120;

/** Words that make a phrase plausibly a job title rather than prose. */
const ROLE_NOUN_PATTERN = /\b(engineer|developer|dev|programmer|architect|designer|sde|lead|manager|intern)\b/i;

const TITLE_LABELS = ["job title", "title", "role", "position", "designation", "opening", "we're hiring", "we are hiring", "hiring for", "hiring"];
const TITLE_PHRASE_PATTERN = /(?:we['’]re hiring|we are hiring|hiring for|opening for|looking for)\s*(?:an?\s+)?[:\-]?\s*([^\n.!,]{3,80})/i;

const COMPANY_LABELS = ["company", "company name", "organization", "organisation", "client", "employer"];
/** Capitalised words that start sentences but are never company names. */
const NON_COMPANY_WORDS = new Set(["we", "our", "the", "team", "who", "this", "company", "client", "hiring", "everyone", "role", "position", "urgent", "immediate", "join", "us"]);

const EXPERIENCE_LABELS = ["experience", "exp", "years of experience", "yoe", "work experience"];
const YEARS = String.raw`(?:years?|yrs?)`;
/** Ordered from most to least specific so "3-5 years" wins over "5 years". */
const EXPERIENCE_PATTERNS = [
  new RegExp(String.raw`(?:minimum|min\.?|at least)\s+\d+(?:\.\d+)?\s*\+?\s*${YEARS}`, "i"),
  new RegExp(String.raw`\d+(?:\.\d+)?\s*(?:-|to)\s*\d+(?:\.\d+)?\s*\+?\s*${YEARS}`, "i"),
  new RegExp(String.raw`\d+(?:\.\d+)?\s*\+\s*${YEARS}`, "i"),
  new RegExp(String.raw`\d+(?:\.\d+)?\s*${YEARS}`, "i"),
];

/**
 * Job title from, in order: a labelled line, a "we're hiring …" phrase,
 * or the first line that contains a role noun (text after " - " is dropped).
 */
export function extractJobTitle(lines: string[], text: string): string {
  const labelled = findLabelledValue(lines, TITLE_LABELS);
  if (labelled) return cleanTitle(labelled);
  const phrase = text.match(TITLE_PHRASE_PATTERN)?.[1]?.trim();
  if (phrase && ROLE_NOUN_PATTERN.test(phrase)) return cleanTitle(phrase);
  const roleLine = lines.find((line) => ROLE_NOUN_PATTERN.test(line) && line.length <= MAX_FIELD_LENGTH);
  return cleanTitle(roleLine ?? "");
}

/**
 * Trims a title candidate to the role itself: drops a leading "Hiring",
 * a trailing " - MERN Stack" / " at Acme" / " in Pune", and bracketed notes.
 */
function cleanTitle(candidate: string): string {
  const withoutLead = candidate.replace(/^(?:we['’]?re\s+|we\s+are\s+|now\s+)?hiring(?:\s+for)?\s*[:\-!]?\s*(?:an?\s+)?/i, "");
  const withoutTail = withoutLead
    .split(/\s+-\s+/)[0]
    .replace(/\s+(?:at|@|with|in|for|to\s+join)\s+.*$/i, "")
    .replace(/\s*[(\[].*$/, "");
  return clip(withoutTail);
}

/**
 * Company name, conservatively: a labelled line, "<Name> is hiring/looking",
 * or "at/join <Name>". Technologies, cities and sentence starters are rejected,
 * and the field stays blank whenever the text does not clearly name a company.
 */
export function extractCompany(lines: string[]): string {
  const labelled = findLabelledValue(lines, COMPANY_LABELS);
  if (labelled) return clip(labelled);
  for (const line of lines) {
    const candidate = line.match(/^((?:[A-Z][\w&.'-]*\s+){0,2}[A-Z][\w&.'-]*)\s+is\s+(?:hiring|looking)\b/)?.[1]
      ?? line.match(/\b(?:at|[Jj]oin)\s+((?:[A-Z][\w&.'-]*)(?:\s+[A-Z][\w&.'-]*){0,2})/)?.[1];
    const company = candidate?.split(/[.,;:!?](?:\s|$)/)[0].trim();
    if (company && isPlausibleCompanyName(company)) return clip(company);
  }
  return "";
}

/** Experience requirement such as "6+ years", "3-5 years" or "minimum 4 years". */
export function extractExperience(lines: string[], text: string): string {
  const labelled = findLabelledValue(lines, EXPERIENCE_LABELS);
  const source = labelled || text;
  for (const pattern of EXPERIENCE_PATTERNS) {
    const match = source.match(pattern)?.[0];
    if (match) return match.trim();
  }
  return clip(labelled);
}

function isPlausibleCompanyName(candidate: string): boolean {
  const firstWord = candidate.split(/\s+/)[0].toLowerCase();
  if (NON_COMPANY_WORDS.has(firstWord)) return false;
  const isCity = KNOWN_CITIES.some((city) => city.toLowerCase() === candidate.toLowerCase());
  const isTechnology = TECHNOLOGY_RULES.some((rule) => rule.patterns.some((pattern) => pattern.test(candidate)));
  return !isCity && !isTechnology;
}

function clip(value: string): string {
  return value.trim().slice(0, MAX_FIELD_LENGTH);
}

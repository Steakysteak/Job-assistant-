import { findLabelledValue } from "./post-lines";

/** Cities recognised without a "Location:" label. Add more here as needed. */
export const KNOWN_CITIES = [
  "Gurugram", "Gurgaon", "Bengaluru", "Bangalore", "Hyderabad", "Pune", "Mumbai", "Navi Mumbai",
  "Delhi", "New Delhi", "Noida", "Chennai", "Kolkata", "Ahmedabad", "Jaipur", "Indore", "Kochi",
  "Chandigarh", "Coimbatore", "Mohali", "Thane", "Trivandrum", "Bhubaneswar", "Lucknow",
  "London", "Berlin", "Amsterdam", "Dublin", "Singapore", "Dubai", "Toronto", "New York", "San Francisco",
] as const;

const LOCATION_LABELS = ["location", "job location", "work location", "base location", "based in", "city", "office"];
const WORK_MODE_LABELS = ["work mode", "mode", "work type", "workplace", "workplace type", "work model"];
const MAX_CITIES_SHOWN = 3;

/** Work modes in display order, each with the phrases that indicate it. */
const WORK_MODE_RULES = [
  { label: "On-site", pattern: /\b(?:wfo|work from office|on-?site|in-?office)\b/i },
  { label: "Hybrid", pattern: /\bhybrid\b/i },
  { label: "Remote", pattern: /\b(?:remote|wfh|work from home)\b/i },
] as const;

/** Location from a labelled line, otherwise up to three known cities found in the text. */
export function extractLocation(lines: string[], text: string): string {
  const labelled = findLabelledValue(lines, LOCATION_LABELS);
  if (labelled) return labelled;
  const mentionedCities = KNOWN_CITIES.filter((city) => new RegExp(`\\b${city}\\b`, "i").test(text));
  return mentionedCities.slice(0, MAX_CITIES_SHOWN).join(" / ");
}

/** Work mode (On-site / Hybrid / Remote) from a labelled line or keywords such as WFO. */
export function extractWorkMode(lines: string[], text: string): string {
  const labelled = findLabelledValue(lines, WORK_MODE_LABELS);
  const source = labelled || text;
  const modes = WORK_MODE_RULES.filter(({ pattern }) => pattern.test(source)).map(({ label }) => label);
  return modes.length ? modes.join(" / ") : labelled;
}

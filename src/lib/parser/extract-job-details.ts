import { detectTechnologies } from "./detect-technologies";
import { extractLocation, extractWorkMode } from "./extract-location";
import { extractCompany, extractExperience, extractJobTitle } from "./extract-role-fields";
import { normalizeText } from "./normalize-text";
import { splitPostLines } from "./post-lines";

/** Structured fields pulled from a post. Empty string means "not found", never a guess. */
export type JobDetails = {
  jobTitle: string;
  company: string;
  location: string;
  workMode: string;
  experience: string;
  technologies: string[];
};

/** Extracts every job field from untrusted post text using local rules only. */
export function extractJobDetails(rawText: string): JobDetails {
  const lines = splitPostLines(rawText);
  const lineText = lines.join("\n");
  return {
    jobTitle: extractJobTitle(lines, lineText),
    company: extractCompany(lines),
    location: extractLocation(lines, lineText),
    workMode: extractWorkMode(lines, lineText),
    experience: extractExperience(lines, lineText),
    technologies: detectTechnologies(normalizeText(rawText)).map((technology) => technology.label),
  };
}

import {
  CATEGORY_DISPLAY_NAMES,
  CATEGORY_SKILL_GROUPS,
  CLASSIFICATION_WEIGHTS,
  FULL_STACK_ACRONYMS,
  ROLE_TITLE_PATTERNS,
} from "./rules";
import { NEEDS_REVIEW_CATEGORY, SENDABLE_CATEGORIES, type RoleCategory, type SendableCategory } from "../domain/enums";
import { detectTechnologies, technologyLabelsInGroup, type DetectedTechnology } from "../parser/detect-technologies";
import { normalizeText } from "../parser/normalize-text";

export type { RoleCategory } from "../domain/enums";

/** Result of classifying one post. Confidence is 0 whenever a human must decide. */
export type Classification = {
  category: RoleCategory;
  confidence: number;
  matchedSignals: string[];
  explanation: string;
};

/** Score and human-readable evidence collected for one category. */
type CategoryScore = { category: SendableCategory; score: number; signals: string[] };

/** Evidence shared by all category scorers, computed once per post. */
type PostEvidence = { text: string; technologies: DetectedTechnology[] };

/**
 * Classifies a post into FRONTEND / FULL_STACK / BACKEND / GENAI, or NEEDS_REVIEW
 * when evidence is missing or too close to call. Deterministic and offline.
 */
export function classifyRole(text: string, jobTitle = ""): Classification {
  const normalized = normalizeText(`${jobTitle}\n${text}`);
  const evidence: PostEvidence = { text: normalized, technologies: detectTechnologies(normalized) };
  const ranked = SENDABLE_CATEGORIES
    .map((category) => scoreCategory(category, evidence))
    .sort((left, right) => right.score - left.score);
  const [best, runnerUp] = ranked;

  if (best.score < CLASSIFICATION_WEIGHTS.minimumEvidence) {
    return needsReview(ranked, "Not enough role-specific evidence was found. Choose a category manually.");
  }
  if (best.score - runnerUp.score < CLASSIFICATION_WEIGHTS.reviewMargin) {
    return needsReview(ranked, "Signals support more than one category. Choose a category manually.");
  }
  return decided(best, runnerUp);
}

/** Adds up title, stack and skill evidence for one category. */
function scoreCategory(category: SendableCategory, evidence: PostEvidence): CategoryScore {
  const parts = [
    scoreExplicitTitle(category, evidence.text),
    category === "FULL_STACK" ? scoreFullStackEvidence(evidence) : scoreSkills(category, evidence.technologies),
  ];
  return {
    category,
    score: parts.reduce((total, part) => total + part.score, 0),
    signals: parts.flatMap((part) => part.signals),
  };
}

/** Explicit role titles ("Backend Developer") are the strongest single signal. */
function scoreExplicitTitle(category: SendableCategory, text: string) {
  const hasTitle = ROLE_TITLE_PATTERNS[category].some((pattern) => pattern.test(text));
  return hasTitle
    ? { score: CLASSIFICATION_WEIGHTS.titleWeight, signals: [`explicit ${CATEGORY_DISPLAY_NAMES[category]} role title`] }
    : { score: 0, signals: [] };
}

/** Skill mentions from the category's own technology group, one point each. */
function scoreSkills(category: Exclude<SendableCategory, "FULL_STACK">, technologies: DetectedTechnology[]) {
  const labels = technologyLabelsInGroup(technologies, CATEGORY_SKILL_GROUPS[category]);
  return {
    score: labels.length * CLASSIFICATION_WEIGHTS.technologyWeight,
    signals: labels.map((label) => `skill: ${label}`),
  };
}

/** Named stacks (MERN…) are strong; a mixed skill list is only supporting evidence. */
function scoreFullStackEvidence(evidence: PostEvidence) {
  const signals: string[] = [];
  let score = 0;
  const acronym = FULL_STACK_ACRONYMS.find(({ patterns }) => patterns.some((pattern) => pattern.test(evidence.text)));
  if (acronym) {
    score += CLASSIFICATION_WEIGHTS.stackTitleWeight;
    signals.push(`${acronym.label} stack`);
  }
  const hasFrontend = technologyLabelsInGroup(evidence.technologies, "frontend").length > 0;
  const hasBackend = technologyLabelsInGroup(evidence.technologies, "backend").length > 0;
  if (hasFrontend && hasBackend) {
    score += CLASSIFICATION_WEIGHTS.stackCombinationWeight;
    signals.push("frontend and backend skill combination");
  }
  return { score, signals };
}

function needsReview(ranked: CategoryScore[], explanation: string): Classification {
  return {
    category: NEEDS_REVIEW_CATEGORY,
    confidence: 0,
    matchedSignals: ranked.flatMap((result) => result.signals.map((signal) => `${result.category}: ${signal}`)),
    explanation,
  };
}

/** Confidence grows with the winner's lead; capped below 1 because rules can still be wrong. */
function decided(best: CategoryScore, runnerUp: CategoryScore): Classification {
  const confidence = Math.min(0.99, best.score / (best.score + runnerUp.score + 2));
  return {
    category: best.category,
    confidence: Number(confidence.toFixed(2)),
    matchedSignals: best.signals,
    explanation: `Classified as ${CATEGORY_DISPLAY_NAMES[best.category]} based on ${best.signals.join(", ")}.`,
  };
}

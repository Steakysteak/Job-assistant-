/**
 * Central, documented rule set for role classification and technology detection.
 *
 * How scoring works (see `classify-role.ts`):
 * - An explicit role title for a category (e.g. "Frontend Engineer") adds `titleWeight`.
 * - A named full-stack acronym (MERN/MEAN/MEVN) adds `stackTitleWeight` to FULL_STACK.
 * - Each detected frontend/backend/AI technology adds `technologyWeight` to that category.
 * - Detecting both frontend and backend technologies adds `stackCombinationWeight`
 *   to FULL_STACK as supporting evidence only. It never decides on its own,
 *   because the review margin forces NEEDS_REVIEW when scores are close.
 * - If the best score is below `minimumEvidence`, or the best and second-best
 *   are closer than `reviewMargin`, the result is NEEDS_REVIEW.
 *
 * To support a new technology or title, add an entry below: the classifier
 * and parser pick it up without code changes.
 */
import type { SendableCategory } from "../domain/enums";

export const CLASSIFICATION_WEIGHTS = {
  /** Explicit category title such as "Backend Developer". */
  titleWeight: 6,
  /** Named full-stack stack such as "MERN Stack"; slightly stronger than a title. */
  stackTitleWeight: 8,
  /** One matching technology mention. */
  technologyWeight: 1,
  /** Post lists both frontend and backend technologies. */
  stackCombinationWeight: 3,
  /** Minimum lead the winner needs over the runner-up. */
  reviewMargin: 2,
  /** Minimum score for any decision at all. */
  minimumEvidence: 2,
} as const;

/** Technology buckets. `tooling` is shown to the user but never scored. */
export type TechnologyGroup = "frontend" | "backend" | "ai" | "tooling";

export type TechnologyRule = {
  /** Display label stored on the opportunity. */
  label: string;
  group: TechnologyGroup;
  /** Any match means the technology is present. Patterns must not use the `g` flag. */
  patterns: RegExp[];
};

/**
 * Patterns avoid common English false positives: "Go" must look like a list
 * item, "Express" must be capitalised or suffixed with .js, and "MEAN" must be uppercase.
 */
export const TECHNOLOGY_RULES: readonly TechnologyRule[] = [
  { label: "React", group: "frontend", patterns: [/\breact(?:\.?js)?\b(?!\s+native)/i] },
  { label: "React Native", group: "frontend", patterns: [/\breact\s+native\b/i] },
  { label: "Angular", group: "frontend", patterns: [/\bangular(?:\.?js)?\b/i] },
  { label: "Vue", group: "frontend", patterns: [/\bvue(?:\.?js)?\b/i] },
  { label: "Next.js", group: "frontend", patterns: [/\bnext\.?js\b/i] },
  { label: "Redux", group: "frontend", patterns: [/\bredux\b/i] },
  { label: "HTML", group: "frontend", patterns: [/\bhtml5?\b/i] },
  { label: "CSS", group: "frontend", patterns: [/\bcss3?\b/i] },
  { label: "JavaScript", group: "frontend", patterns: [/\bjavascript\b/i, /\bES6\b/] },
  { label: "TypeScript", group: "frontend", patterns: [/\btypescript\b/i] },
  { label: "Tailwind CSS", group: "frontend", patterns: [/\btailwind(?:\s*css)?\b/i] },
  { label: "UI development", group: "frontend", patterns: [/\bui development\b/i] },

  { label: "Node.js", group: "backend", patterns: [/\bnode(?:\.?js)?\b/i] },
  { label: "Express.js", group: "backend", patterns: [/\bexpress\.?js\b/i, /\bExpress\b/] },
  { label: "NestJS", group: "backend", patterns: [/\bnest\.?js\b/i] },
  { label: "Java", group: "backend", patterns: [/\bjava\b/i] },
  { label: "Spring Boot", group: "backend", patterns: [/\bspring\s*boot\b/i] },
  { label: "Python", group: "backend", patterns: [/\bpython\b/i] },
  { label: "Django", group: "backend", patterns: [/\bdjango\b/i] },
  { label: "FastAPI", group: "backend", patterns: [/\bfast\s*api\b/i] },
  { label: "Flask", group: "backend", patterns: [/\bflask\b/i] },
  { label: "Go", group: "backend", patterns: [/\bgolang\b/i, /\bGo\b(?=\s*(?:,|\/|\)|lang\b|developer|engineer))/] },
  { label: "REST APIs", group: "backend", patterns: [/\brest(?:ful)?\s*apis?\b/i] },
  { label: "GraphQL", group: "backend", patterns: [/\bgraphql\b/i] },
  { label: "MongoDB", group: "backend", patterns: [/\bmongo(?:db)?\b/i] },
  { label: "PostgreSQL", group: "backend", patterns: [/\bpostgres(?:ql)?\b/i] },
  { label: "MySQL", group: "backend", patterns: [/\bmysql\b/i] },
  { label: "Microservices", group: "backend", patterns: [/\bmicro-?services?\b/i] },
  { label: "Databases", group: "backend", patterns: [/\bdatabases?\b/i] },

  { label: "Generative AI", group: "ai", patterns: [/\bgen[\s-]?ai\b/i, /\bgenerative\s+ai\b/i] },
  { label: "LLMs", group: "ai", patterns: [/\bllms?\b/i, /\blarge\s+language\s+models?\b/i] },
  { label: "OpenAI", group: "ai", patterns: [/\bopen\s?ai\b/i, /\bgpt-?\d/i] },
  { label: "LangChain", group: "ai", patterns: [/\blang\s?chain\b/i, /\blang\s?graph\b/i] },
  // Case-sensitive "RAG" so the English word "rag" never matches.
  { label: "RAG", group: "ai", patterns: [/\bRAG\b/, /\bretrieval[\s-]augmented\b/i] },
  { label: "Vector databases", group: "ai", patterns: [/\bvector\s+(?:db|database|search|store)s?\b/i, /\bpinecone\b/i, /\bpgvector\b/i] },
  { label: "Prompt engineering", group: "ai", patterns: [/\bprompt\s+engineering\b/i] },
  { label: "AI agents", group: "ai", patterns: [/\bai\s+agents?\b/i, /\bagentic\b/i] },
  { label: "AWS Bedrock", group: "ai", patterns: [/\bbedrock\b/i] },
  { label: "Hugging Face", group: "ai", patterns: [/\bhugging\s?face\b/i] },

  { label: "Docker", group: "tooling", patterns: [/\bdocker\b/i] },
  { label: "Kubernetes", group: "tooling", patterns: [/\bkubernetes\b/i, /\bk8s\b/i] },
  { label: "AWS", group: "tooling", patterns: [/\baws\b/i] },
  { label: "Azure", group: "tooling", patterns: [/\bazure\b/i] },
  { label: "GCP", group: "tooling", patterns: [/\bgcp\b/i, /\bgoogle cloud\b/i] },
  { label: "Nginx", group: "tooling", patterns: [/\bnginx\b/i] },
  { label: "CI/CD", group: "tooling", patterns: [/\bci\s*\/\s*cd\b/i] },
];

/** Named full-stack stacks. Matching one is strong FULL_STACK evidence. */
export const FULL_STACK_ACRONYMS: readonly { label: string; patterns: RegExp[] }[] = [
  { label: "MERN", patterns: [/\bmern\b/i] },
  // Case-sensitive "MEAN" so the English word "mean" never matches.
  { label: "MEAN", patterns: [/\bMEAN\b/, /\bmean\s+stack\b/i] },
  { label: "MEVN", patterns: [/\bmevn\b/i] },
];

/** Words that make a phrase a job title ("Frontend ___"). */
const ROLE_NOUN = String.raw`(?:software\s+)?(?:engineer|developer|dev|programmer)`;

/** Per-category explicit title patterns. One match adds `titleWeight`. */
export const ROLE_TITLE_PATTERNS: Record<SendableCategory, RegExp[]> = {
  FRONTEND: [
    new RegExp(String.raw`\b(?:front[\s-]?end|ui)\s+${ROLE_NOUN}\b`, "i"),
    new RegExp(String.raw`\b(?:react(?:\.?js)?|angular|vue(?:\.?js)?)\s+${ROLE_NOUN}\b`, "i"),
  ],
  FULL_STACK: [
    new RegExp(String.raw`\bfull[\s-]?stack\s+${ROLE_NOUN}\b`, "i"),
    /\bfull[\s-]?stack\s+(?:role|position|opening)\b/i,
  ],
  BACKEND: [
    new RegExp(String.raw`\bback[\s-]?end\s+${ROLE_NOUN}\b`, "i"),
    new RegExp(String.raw`\b(?:api|node(?:\.?js)?|java|python|golang|django|spring\s*boot)\s+(?:back[\s-]?end\s+)?${ROLE_NOUN}\b`, "i"),
  ],
  GENAI: [
    new RegExp(String.raw`\b(?:gen[\s-]?ai|generative\s+ai|ai(?:\s*\/\s*ml)?|llm|machine\s+learning)\s+${ROLE_NOUN}\b`, "i"),
    /\bprompt\s+engineer\b/i,
  ],
};

/** The technology group whose mentions score each single-discipline category. */
export const CATEGORY_SKILL_GROUPS: Record<Exclude<SendableCategory, "FULL_STACK">, TechnologyGroup> = {
  FRONTEND: "frontend",
  BACKEND: "backend",
  GENAI: "ai",
};

/** Human wording used in explanations. */
export const CATEGORY_DISPLAY_NAMES: Record<SendableCategory, string> = {
  FRONTEND: "frontend",
  FULL_STACK: "full-stack",
  BACKEND: "backend",
  GENAI: "GenAI",
};

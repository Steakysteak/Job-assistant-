import { TECHNOLOGY_RULES, type TechnologyGroup, type TechnologyRule } from "../classifier/rules";

/** A technology found in a post, with the bucket it belongs to. */
export type DetectedTechnology = Pick<TechnologyRule, "label" | "group">;

/**
 * Lists every catalogued technology mentioned in `text`, in catalogue order.
 * Shared by the parser (display) and the classifier (scoring) so both agree.
 */
export function detectTechnologies(text: string): DetectedTechnology[] {
  return TECHNOLOGY_RULES
    .filter((rule) => rule.patterns.some((pattern) => pattern.test(text)))
    .map(({ label, group }) => ({ label, group }));
}

/** Labels of detected technologies that belong to one group. */
export function technologyLabelsInGroup(technologies: DetectedTechnology[], group: TechnologyGroup): string[] {
  return technologies.filter((technology) => technology.group === group).map((technology) => technology.label);
}

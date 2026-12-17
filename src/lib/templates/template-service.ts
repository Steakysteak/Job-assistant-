import { z } from "zod";
import { prisma } from "../db";
import { SENDABLE_CATEGORIES } from "../domain/enums";
import { hasHeaderNewline } from "../security/normalize-key";
import { findUnresolvedPlaceholders, isTemplateConfigured } from "./placeholders";

/** Editable template fields. The subject is one header line, so newlines are refused. */
export const templateInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  subject: z.string().trim().min(1).max(250).refine((subject) => !hasHeaderNewline(subject), "Subject cannot contain line breaks."),
  body: z.string().min(1).max(20000),
  isActive: z.boolean(),
});
export type TemplateInput = z.infer<typeof templateInputSchema>;

/** The three templates in fixed category order, each with its live placeholder status. */
export async function listTemplates() {
  const templates = await prisma.emailTemplate.findMany();
  return templates
    .sort((left, right) => SENDABLE_CATEGORIES.indexOf(left.category as never) - SENDABLE_CATEGORIES.indexOf(right.category as never))
    .map(withPlaceholderStatus);
}

/** Saves edits exactly as typed, recomputing `isConfigured`. Returns null if the template does not exist. */
export async function updateTemplate(id: string, input: TemplateInput) {
  const exists = await prisma.emailTemplate.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return null;
  const updated = await prisma.emailTemplate.update({
    where: { id },
    data: { ...input, isConfigured: isTemplateConfigured(input.subject, input.body) },
  });
  return withPlaceholderStatus(updated);
}

function withPlaceholderStatus<Template extends { subject: string; body: string }>(template: Template) {
  const unresolvedPlaceholders = findUnresolvedPlaceholders(template.subject, template.body);
  return { ...template, configured: unresolvedPlaceholders.length === 0, unresolvedPlaceholders };
}

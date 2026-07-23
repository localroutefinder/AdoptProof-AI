import { z } from 'zod';

export const evidenceLinkedStatementSchema = z.object({
  text: z.string(),
  evidenceIds: z.array(z.string()).min(1),
});

export const narrativeSchema = z.object({
  headline: z.string().max(120),
  executiveSummary: z.string().max(700),
  strengths: z.array(evidenceLinkedStatementSchema).min(1).max(5),
  concerns: z.array(evidenceLinkedStatementSchema).min(1).max(5),
  nextActions: z.array(z.string()).min(3).max(6),
  questionsToVerify: z.array(z.string()).min(3).max(6),
  pocPlan: z.array(z.string()).min(3).max(7),
});

export type NarrativePayload = z.infer<typeof narrativeSchema>;

import { z } from 'zod';
import { LIMITS } from './config';
import { NAME_RE } from './name';

export const PERSONAS = ['friend', 'coworker', 'therapist'] as const;
export const MODES = ['listen', 'fix'] as const;
export const LANGS = ['auto', 'en', 'manglish', 'ml', 'hi'] as const;

const message = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().min(1).max(LIMITS.maxContentChars),
  })
  .strict()
  .refine((m) => m.role !== 'user' || m.content.length <= LIMITS.maxUserChars, 'user message too long');

const conversation = z
  .array(message)
  .min(1)
  .max(LIMITS.maxMessages)
  .refine((a) => a.length > 0 && a[0].role === 'user' && a[a.length - 1].role === 'user', 'must start and end with user');

export const chatSchema = z
  .object({
    persona: z.enum(PERSONAS),
    mode: z.enum(MODES),
    summary: z.string().max(LIMITS.maxSummaryChars).optional(),
    name: z.string().max(20).regex(NAME_RE).optional(),
    lang: z.enum(LANGS).optional(),
    messages: conversation,
  })
  .strict();

export const summarizeSchema = z
  .object({
    messages: z.array(message).min(2).max(LIMITS.maxMessages),
  })
  .strict();

export const sessionSchema = z.object({ turnstileToken: z.string().max(4096).optional() }).strict();

export type ChatBody = z.infer<typeof chatSchema>;

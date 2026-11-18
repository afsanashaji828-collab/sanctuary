import { HELPLINES } from '@/config/helplines';
import { DEFAULT_COMPANION_NAME, NAME_RE } from '@/lib/name';
import * as B from './blocks';

type Persona = 'friend' | 'coworker' | 'therapist';
type Mode = 'listen' | 'fix';
type Lang = 'auto' | 'en' | 'manglish' | 'ml' | 'hi';

const LANGS: Record<Lang, string> = {
  auto: B.LANG_AUTO, en: B.LANG_EN, manglish: B.LANG_MANGLISH, ml: B.LANG_ML, hi: B.LANG_HI,
};

const PERSONAS: Record<Persona, string> = {
  friend: B.PERSONA_FRIEND,
  coworker: B.PERSONA_COWORKER,
  therapist: B.PERSONA_THERAPIST,
};

function helplineText() {
  return HELPLINES.map((h) => `- ${h.region}: ${h.name}, ${h.contact}`).join('\n');
}

export function buildSystemPrompt(opts: { persona: Persona; mode: Mode; summary?: string; name?: string; lang?: Lang }): string {
  const name = opts.name && NAME_RE.test(opts.name) ? opts.name : DEFAULT_COMPANION_NAME;
  const parts = [
    B.BASE,
    B.VENTING,
    B.CRISIS.replace('{{HELPLINES}}', helplineText()),
    PERSONAS[opts.persona],
    opts.mode === 'listen' ? B.MODE_LISTEN : B.MODE_FIX,
    B.NAME.replace('{{NAME}}', name),
    LANGS[opts.lang ?? 'auto'],
  ];
  if (opts.summary && opts.summary.trim()) {
    parts.push(`${B.SUMMARY_INTRO}\n\n${opts.summary.trim()}`);
  }
  return parts.join('\n\n');
}

export const summarizerPrompt = B.SUMMARIZER;

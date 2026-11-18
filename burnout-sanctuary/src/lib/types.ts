export type Persona = 'friend' | 'coworker' | 'therapist';
export type Mode = 'listen' | 'fix';
export type Lang = 'auto' | 'en' | 'manglish' | 'ml' | 'hi';
export interface Msg {
  role: 'user' | 'assistant';
  content: string;
  /** Which persona and mode produced an assistant reply (local only, never sent to the server). */
  meta?: { persona: Persona; mode: Mode };
}

export interface Session {
  id: string;
  persona: Persona;
  mode: Mode;
  title: string;
  startedAt: number;
  updatedAt: number;
  messages: Msg[];
  summarized?: boolean;
}

export interface MoodEntry {
  t: number;
  value: number; // 1 to 10
  phase: 'before' | 'after' | 'checkin';
  sessionId?: string;
}

export interface SummaryEntry { at: number; text: string }

export const PERSONA_META: Record<Persona, { label: string; blurb: string; dot: string; chip: string; avatar: string; line: string; ink: string }> = {
  friend: { label: 'Friend', blurb: 'Warm, on your side', dot: 'bg-clay', chip: 'border-clay bg-clay-soft text-ink', avatar: 'bg-clay-soft text-clay', line: 'border-clay', ink: 'text-clay' },
  coworker: { label: 'Co-worker', blurb: 'Work stress, taken seriously', dot: 'bg-sage', chip: 'border-sage bg-sage-soft text-ink', avatar: 'bg-sage-soft text-sage', line: 'border-sage', ink: 'text-sage' },
  therapist: { label: 'Therapist-style', blurb: 'CBT-informed guide', dot: 'bg-mist', chip: 'border-mist bg-mist-soft text-ink', avatar: 'bg-mist-soft text-mist', line: 'border-mist', ink: 'text-mist' },
};

export const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: 'auto', label: 'Match me' },
  { value: 'en', label: 'English' },
  { value: 'manglish', label: 'Manglish' },
  { value: 'ml', label: 'മലയാളം' },
  { value: 'hi', label: 'हिन्दी' },
];

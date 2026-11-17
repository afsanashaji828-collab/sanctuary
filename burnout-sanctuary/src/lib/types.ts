export type Persona = 'friend' | 'coworker' | 'therapist';
export type Mode = 'listen' | 'fix';
export interface Msg { role: 'user' | 'assistant'; content: string }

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

export const PERSONA_META: Record<Persona, { label: string; blurb: string; accent: string; ring: string }> = {
  friend: { label: 'Friend', blurb: 'Warm, on your side', accent: 'text-ember', ring: 'border-ember/70 bg-ember/10' },
  coworker: { label: 'Co-worker', blurb: 'Work stress, taken seriously', accent: 'text-tide', ring: 'border-tide/70 bg-tide/10' },
  therapist: { label: 'Therapist-style', blurb: 'CBT-informed guide', accent: 'text-dusk', ring: 'border-dusk/70 bg-dusk/10' },
};

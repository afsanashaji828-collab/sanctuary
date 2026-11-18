export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

export function phaseFor(hour: number): Phase {
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

/** Where the sun (6am to 6pm) or moon (6pm to 6am) sits along its arc. left in %, top in px. */
export function bodyFor(hourFloat: number) {
  const night = hourFloat < 6 || hourFloat >= 18;
  const h = hourFloat < 6 ? hourFloat + 24 : hourFloat;
  const t = Math.min(1, Math.max(0, (h - (night ? 18 : 6)) / 12));
  return { kind: night ? ('moon' as const) : ('sun' as const), left: 12 + 76 * t, top: 84 - 62 * Math.sin(Math.PI * t) };
}

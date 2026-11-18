// The companion's display name. User-chosen, so it is strictly validated on both client and server:
// letters (any script), combining marks, digits, spaces, apostrophes, hyphens. Max 20 characters,
// no quotes, newlines or symbols, so it can never break out of the sentence it is placed in.
export const DEFAULT_COMPANION_NAME = 'Nila';
export const NAME_RE = /^[\p{L}\p{M}0-9][\p{L}\p{M}0-9\u200C\u200D '’-]{0,19}$/u;

export function cleanName(raw: string): string | null {
  const v = raw.normalize('NFKC').trim().replace(/\s+/g, ' ');
  return NAME_RE.test(v) ? v : null;
}

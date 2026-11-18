import { describe, expect, it } from 'vitest';
import { bodyFor, phaseFor } from '@/lib/timeOfDay';

describe('time of day', () => {
  it('maps hours to phases', () => {
    expect([4, 6, 12, 18, 21, 0].map(phaseFor)).toEqual(['night', 'dawn', 'day', 'dusk', 'night', 'night']);
  });
  it('puts the sun mid-sky at noon and the moon mid-sky at midnight', () => {
    const noon = bodyFor(12);
    expect(noon.kind).toBe('sun');
    expect(noon.left).toBeCloseTo(50, 0);
    const midnight = bodyFor(0);
    expect(midnight.kind).toBe('moon');
    expect(midnight.left).toBeCloseTo(50, 0);
    expect(bodyFor(6).top).toBeGreaterThan(bodyFor(12).top);
  });
});

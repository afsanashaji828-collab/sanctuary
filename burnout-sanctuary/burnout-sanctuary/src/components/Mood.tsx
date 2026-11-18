'use client';
import type { MoodEntry } from '@/lib/types';
import Icon, { type IconName } from './Icons';
import Modal from './Modal';

const WEATHER: { v: number; icon: IconName; label: string }[] = [
  { v: 2, icon: 'storm', label: 'Stormy' },
  { v: 4, icon: 'rain', label: 'Rainy' },
  { v: 6, icon: 'cloud', label: 'Cloudy' },
  { v: 8, icon: 'partly', label: 'Partly sunny' },
  { v: 10, icon: 'sun', label: 'Sunny' },
];

/** The icon for the nearest weather to a 1-10 mood value. */
export function moodIcon(value: number): IconName {
  return WEATHER.reduce((a, b) => (Math.abs(b.v - value) < Math.abs(a.v - value) ? b : a)).icon;
}

/** Five weather icons, no boxes. With labels (in dialogs) or compact (inline, names on hover). */
export function MoodPicker({ onPick, labels = false }: { onPick: (v: number) => void; labels?: boolean }) {
  return (
    <div role="group" aria-label="What's the weather inside?" className={labels ? 'grid grid-cols-5 gap-1' : 'flex gap-1'}>
      {WEATHER.map((w) => (
        <button
          key={w.v}
          onClick={() => onPick(w.v)}
          title={w.label}
          aria-label={w.label}
          className="flex flex-col items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-muted transition-colors hover:bg-sage-soft hover:text-ink"
        >
          <Icon name={w.icon} size={labels ? 26 : 24} />
          {labels && w.label}
        </button>
      ))}
    </div>
  );
}

function Trend({ entries }: { entries: MoodEntry[] }) {
  const recent = entries.slice(-14);
  const bySession = new Map<string, { b?: number; a?: number }>();
  for (const e of entries) {
    if (!e.sessionId || e.phase === 'checkin') continue;
    const cur = bySession.get(e.sessionId) ?? {};
    if (e.phase === 'before') cur.b = e.value; else cur.a = e.value;
    bySession.set(e.sessionId, cur);
  }
  const deltas = [...bySession.values()].filter((p) => p.b !== undefined && p.a !== undefined).map((p) => (p.a as number) - (p.b as number));
  const avg = deltas.length ? deltas.reduce((s, d) => s + d, 0) / deltas.length : null;

  if (!recent.length) return <p className="text-sm text-muted">No check-ins yet. They're stored only on this device.</p>;
  return (
    <div className="space-y-3">
      <div className="flex h-24 items-end gap-1.5" aria-label="Recent mood check-ins">
        {recent.map((e, i) => (
          <div
            key={i}
            title={`${e.value} out of 10`}
            className={`flex-1 rounded-t-sm ${e.phase === 'after' ? 'bg-sage/80' : 'bg-mist/70'}`}
            style={{ height: `${e.value * 10}%` }}
          />
        ))}
      </div>
      <p className="text-xs text-muted">Blue-grey bars are before a conversation or a check-in, green bars are after.</p>
      {avg !== null && deltas.length >= 2 && (
        <p className="text-sm">
          After talking, you've felt {avg === 0 ? 'about the same' : `${Math.abs(avg).toFixed(1)} points ${avg > 0 ? 'better' : 'worse'}`} on average ({deltas.length} conversations).
        </p>
      )}
    </div>
  );
}

export function MoodModal({
  entries, title, prompt, onPick, onClose, skipLabel,
}: { entries: MoodEntry[]; title: string; prompt: string; onPick: (v: number) => void; onClose: () => void; skipLabel?: string }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-4 text-muted">{prompt}</p>
      <MoodPicker onPick={onPick} labels />
      {skipLabel && (
        <div className="mt-4 text-center">
          <button className="btn btn-quiet" onClick={onClose}>{skipLabel}</button>
        </div>
      )}
      <div className="mt-8 border-t border-line pt-5">
        <h3 className="font-display mb-3 text-lg">Your trend</h3>
        <Trend entries={entries} />
      </div>
    </Modal>
  );
}

'use client';
import type { MoodEntry } from '@/lib/types';
import Modal from './Modal';

export function MoodPicker({ onPick }: { onPick: (v: number) => void }) {
  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Mood from 1 to 10">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
          <button key={v} className="btn btn-outline h-10 w-10 !px-0" onClick={() => onPick(v)} aria-label={`${v} out of 10`}>
            {v}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between px-1 text-xs text-haze">
        <span>Drained</span>
        <span>Good</span>
      </div>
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

  if (!recent.length) return <p className="text-sm text-haze">No check-ins yet. They're stored only on this device.</p>;
  return (
    <div className="space-y-3">
      <div className="flex h-24 items-end gap-1.5" aria-label="Recent mood check-ins">
        {recent.map((e, i) => (
          <div
            key={i}
            title={`${e.value} out of 10`}
            className={`flex-1 rounded-t ${e.phase === 'after' ? 'bg-tide/80' : 'bg-dusk/70'}`}
            style={{ height: `${e.value * 10}%` }}
          />
        ))}
      </div>
      <p className="text-xs text-haze">Purple is before a conversation or a check-in, teal is after.</p>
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
      <p className="mb-4 text-haze">{prompt}</p>
      <MoodPicker onPick={onPick} />
      {skipLabel && (
        <div className="mt-4 text-center">
          <button className="btn btn-quiet" onClick={onClose}>{skipLabel}</button>
        </div>
      )}
      <div className="mt-8 border-t border-edge pt-5">
        <h3 className="font-display mb-3 text-lg">Your trend</h3>
        <Trend entries={entries} />
      </div>
    </Modal>
  );
}

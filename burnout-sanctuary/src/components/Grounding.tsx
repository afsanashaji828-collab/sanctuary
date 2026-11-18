'use client';
import { useEffect, useState } from 'react';
import Modal from './Modal';

// Fully offline. No network calls anywhere in this file.
type Step = { label: string; secs: number; scale: number };
const PATTERNS: Record<string, { name: string; steps: Step[] }> = {
  box: {
    name: 'Box breathing',
    steps: [
      { label: 'Breathe in', secs: 4, scale: 1.4 },
      { label: 'Hold', secs: 4, scale: 1.4 },
      { label: 'Breathe out', secs: 4, scale: 0.85 },
      { label: 'Hold', secs: 4, scale: 0.85 },
    ],
  },
  long: {
    name: 'Longer exhale',
    steps: [
      { label: 'Breathe in', secs: 4, scale: 1.4 },
      { label: 'Breathe out slowly', secs: 6, scale: 0.85 },
    ],
  },
};

function Breathe() {
  const [key, setKey] = useState<keyof typeof PATTERNS>('long');
  const [running, setRunning] = useState(false);
  const [i, setI] = useState(0);
  const steps = PATTERNS[key].steps;
  const step = steps[i % steps.length];

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setI((n) => (n + 1) % steps.length), step.secs * 1000);
    return () => clearTimeout(t);
  }, [running, i, step.secs, steps.length]);

  return (
    <div className="flex flex-col items-center gap-6 py-4">
      <div className="relative flex h-56 items-center justify-center">
        {running && [0, 1].map((n) => (
          <span key={n} aria-hidden className="ring-pulse absolute left-1/2 top-1/2 -ml-[60px] -mt-[60px] h-[120px] w-[120px] rounded-full border border-sage/40" style={{ animationDuration: `${step.secs * 2}s`, animationDelay: `${n * step.secs}s` }} />
        ))}
        <div
          aria-hidden
          className="orb"
          style={{
            width: 120,
            height: 120,
            transform: `scale(${running ? step.scale : 1})`,
            transition: running ? `transform ${step.secs}s ease-in-out` : 'transform 0.6s ease-out',
          }}
        />
      </div>
      <p aria-live="polite" className="font-display text-3xl">{running ? step.label : 'Ready when you are'}</p>
      <div className="flex gap-2">
        {Object.entries(PATTERNS).map(([k, p]) => (
          <button
            key={k}
            className={`btn ${key === k ? 'btn-outline !border-sage text-sage' : 'btn-quiet'}`}
            onClick={() => { setKey(k); setI(0); }}
          >
            {p.name}
          </button>
        ))}
      </div>
      <button className="btn btn-primary" onClick={() => { setI(0); setRunning((r) => !r); }}>
        {running ? 'Stop' : 'Start'}
      </button>
      <p className="text-center text-sm text-muted">Follow the circle. If you feel dizzy, breathe normally and stop.</p>
    </div>
  );
}

const SENSES = [
  [5, 'things you can see'],
  [4, 'things you can feel or touch'],
  [3, 'things you can hear'],
  [2, 'things you can smell'],
  [1, 'thing you can taste, or one slow breath'],
] as const;

const BODY = [
  'Feel your feet on the floor. Press them down a little, then let go.',
  'Let your legs get heavy. Notice anywhere you are gripping.',
  'Drop your belly. Let it be soft on the next breath out.',
  'Roll your shoulders back and let them sink away from your ears.',
  'Unclench your jaw. Let your tongue rest in your mouth.',
  'Soften your eyes and forehead. You are allowed to stop for a minute.',
];

function Stepper({ items, intro }: { items: string[]; intro: string }) {
  const [n, setN] = useState(0);
  return (
    <div className="space-y-6 py-4">
      <p className="text-sm text-muted">{intro}</p>
      <p aria-live="polite" className="font-display min-h-[6rem] text-2xl leading-snug">{items[n]}</p>
      <div className="flex items-center justify-between">
        <button className="btn btn-quiet" disabled={n === 0} onClick={() => setN(n - 1)}>Back</button>
        <span className="text-sm text-muted">{n + 1} of {items.length}</span>
        <button className="btn btn-primary" disabled={n === items.length - 1} onClick={() => setN(n + 1)}>Next</button>
      </div>
    </div>
  );
}

export default function Grounding({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'breathe' | 'senses' | 'body'>('breathe');
  const tabs = [['breathe', 'Breathe'], ['senses', 'Name five things'], ['body', 'Body check']] as const;
  return (
    <Modal title="Take a minute" onClose={onClose}>
      <div role="tablist" className="mb-2 flex flex-wrap gap-1">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            className={`btn ${tab === k ? 'btn-outline !border-sage text-sage' : 'btn-quiet'}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'breathe' && <Breathe />}
      {tab === 'senses' && (
        <Stepper
          intro="Look around and name them, out loud or in your head. Take your time."
          items={SENSES.map(([n, t]) => `Find ${n} ${t}.`)}
        />
      )}
      {tab === 'body' && <Stepper intro="Go slowly. There's nothing to get right." items={BODY} />}
    </Modal>
  );
}

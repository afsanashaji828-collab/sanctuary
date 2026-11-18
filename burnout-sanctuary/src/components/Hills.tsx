'use client';
import { useState } from 'react';
import { bodyFor, phaseFor, type Phase } from '@/lib/timeOfDay';

// A living sky behind the header: it follows the real time of day. Purely decorative and very slow.
const SKY: Record<Phase, string> = {
  dawn: 'from-clay-soft via-mist-soft/50 to-transparent',
  day: 'from-mist-soft via-mist-soft/40 to-transparent',
  dusk: 'from-mist-soft via-clay-soft/70 to-transparent',
  night: 'from-mist/40 via-mist-soft/50 to-transparent',
};
const STARS: [number, number][] = [[8, 16], [17, 34], [26, 10], [34, 28], [44, 14], [52, 36], [61, 20], [70, 8], [78, 30], [86, 16], [93, 32], [12, 44], [67, 42]];
const DRIFTERS: [number, number, number][] = [[10, 0, 16], [28, 4, 20], [46, 1, 18], [63, 6, 22], [80, 3, 17], [92, 8, 21]]; // left %, delay s, duration s

export default function Hills({ className = '' }: { className?: string }) {
  const [now] = useState(() => new Date());
  const phase = phaseFor(now.getHours());
  const body = bodyFor(now.getHours() + now.getMinutes() / 60);
  const night = phase === 'night';
  const glow = phase === 'night' || phase === 'dusk';

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden ${className}`}
      style={{ maskImage: 'linear-gradient(to bottom, black 58%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, black 58%, transparent)' }}
    >
      <div className={`absolute inset-0 bg-gradient-to-b ${SKY[phase]}`} />

      {night && STARS.map(([x, y], i) => (
        <span key={i} className="absolute h-[3px] w-[3px] rounded-full bg-ink/60 twinkle" style={{ left: `${x}%`, top: y, animationDelay: `${(i % 5) * 0.8}s` }} />
      ))}

      {body.kind === 'sun' ? (
        <div className="absolute h-16 w-16 rounded-full bg-clay-soft shadow-[0_0_50px_14px_rgb(var(--clay)/0.22)] sm:h-20 sm:w-20" style={{ left: `${body.left}%`, top: body.top }} />
      ) : (
        <div className="absolute h-14 w-14 rounded-full border border-line bg-surface shadow-[0_0_40px_10px_rgb(var(--mist)/0.35)] sm:h-16 sm:w-16" style={{ left: `${body.left}%`, top: body.top }} />
      )}

      {!night && (
        <>
          <div className="absolute left-0 top-10 h-5 w-28 rounded-full bg-surface/70 blur-[3px] cloud-drift" style={{ animationDuration: '120s', animationDelay: '-50s' }} />
          <div className="absolute left-0 top-20 h-4 w-20 rounded-full bg-surface/60 blur-[3px] cloud-drift" style={{ animationDuration: '170s', animationDelay: '-110s' }} />
        </>
      )}

      <svg viewBox="0 0 800 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-full w-full">
        <path d="M0 150 C 120 105 220 125 330 100 S 560 80 800 120 L800 200 L0 200Z" fill="rgb(var(--mist-soft))" opacity="0.75" />
        <path d="M0 170 C 150 135 260 160 400 138 S 650 120 800 150 L800 200 L0 200Z" fill="rgb(var(--sage-soft))" opacity="0.9" />
      </svg>

      {DRIFTERS.map(([x, d, dur], i) =>
        glow ? (
          <span key={i} className="absolute h-[5px] w-[5px] rounded-full bg-clay shadow-[0_0_8px_3px_rgb(var(--clay)/0.45)] firefly" style={{ left: `${x}%`, top: 110 + (i % 3) * 22, animationDelay: `${d}s`, animationDuration: `${dur / 3}s` }} />
        ) : (
          <svg key={i} viewBox="0 0 20 12" className="absolute h-3 w-5 leaf-drift" style={{ left: `${x}%`, top: 0, animationDelay: `${d}s`, animationDuration: `${dur}s` }}>
            <path d="M0 6 C 4 -2 14 -2 20 4 C 14 12 4 12 0 6Z" fill="rgb(var(--sage) / 0.5)" />
          </svg>
        ),
      )}
    </div>
  );
}

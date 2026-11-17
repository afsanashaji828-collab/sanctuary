'use client';
import { useState } from 'react';
import Modal from './Modal';

interface Bit { w: string; d: number; x: number; y: number; r: number; r2: number }

export default function Shred({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const [bits, setBits] = useState<Bit[] | null>(null);
  const [gone, setGone] = useState(false);

  const shred = () => {
    const rnd = (n: number) => (Math.random() - 0.5) * n;
    const words = text.split(/(\s+)/).filter((w) => w.length).slice(0, 400);
    setBits(words.map((w) => ({ w, d: Math.random() * 0.5, x: rnd(160), y: 70 + Math.random() * 150, r: rnd(12), r2: rnd(80) })));
    setText('');
    setTimeout(() => { setBits(null); setGone(true); }, 2200);
  };

  return (
    <Modal title="Vent and shred" onClose={onClose}>
      <p className="mb-4 text-sm text-haze">Write whatever you need to. Nothing here is sent anywhere or saved. When you're done, shred it.</p>
      {bits ? (
        <div aria-hidden className="min-h-[12rem] whitespace-pre-wrap break-words rounded-xl border border-edge bg-night/60 p-4">
          {bits.map((b, i) => (
            <span
              key={i}
              className="shred-word"
              style={{ '--d': `${b.d}s`, '--x': `${b.x}px`, '--y': `${b.y}px`, '--r': `${b.r}deg`, '--r2': `${b.r2}deg` } as React.CSSProperties}
            >
              {b.w}
            </span>
          ))}
        </div>
      ) : gone && !text ? (
        <div className="flex min-h-[12rem] flex-col items-center justify-center gap-4 text-center">
          <p className="font-display text-2xl">Gone. Never sent, never saved.</p>
          <button className="btn btn-outline" onClick={() => setGone(false)}>Write more</button>
        </div>
      ) : (
        <>
          <textarea
            className="field min-h-[12rem] resize-y"
            placeholder="Say it exactly how it is. Swearing is fine."
            value={text}
            maxLength={4000}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            onChange={(e) => setText(e.target.value)}
          />
          <div className="mt-4 flex justify-end">
            <button className="btn btn-primary" disabled={!text.trim()} onClick={shred}>Shred it</button>
          </div>
        </>
      )}
    </Modal>
  );
}

'use client';
import { useState } from 'react';
import * as vault from '@/lib/vault';
import Orb from './Orb';
import Restore from './Restore';

const FACTS = [
  'Your chats live only on this device, encrypted. Only your passphrase opens them.',
  "We keep no chats on our servers. Each message goes to an AI provider so it can reply, and nothing is saved on our side.",
  "If you forget your passphrase, your chats can't be recovered. There is no reset.",
  'This is supportive AI, not a therapist or an emergency service.',
];

export default function Setup({ onDone, onBreathe, onRestored }: { onDone: () => void; onBreathe: () => void; onRestored: () => void }) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (p1.length < 10) return setErr('Use at least 10 characters. Four random words work well.');
    if (p1 !== p2) return setErr("The two passphrases don't match.");
    if (!ack) return setErr('Please confirm you understand a lost passphrase cannot be recovered.');
    setBusy(true);
    try {
      await vault.createVault(p1);
      onDone();
    } catch {
      setErr("Couldn't create the private space in this browser. Private browsing modes often block local storage.");
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-6 text-center">
        <Orb />
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Say it here. It stays with you.</h1>
        <p className="max-w-md text-haze">A private place to vent, think out loud, and get steadier, whether you want a friend, a colleague, or a calm guide.</p>
      </div>

      <ul className="divide-y divide-edge border-y border-edge">
        {FACTS.map((f) => (
          <li key={f} className="py-3 text-sm leading-relaxed text-moon/90">{f}</li>
        ))}
      </ul>

      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm text-haze" htmlFor="p1">Choose a passphrase</label>
        <input id="p1" type="password" autoComplete="new-password" className="field" value={p1} onChange={(e) => setP1(e.target.value)} />
        <label className="block text-sm text-haze" htmlFor="p2">Type it again</label>
        <input id="p2" type="password" autoComplete="new-password" className="field" value={p2} onChange={(e) => setP2(e.target.value)} />
        <label className="flex items-start gap-3 text-sm text-haze">
          <input type="checkbox" className="mt-1 accent-[#7fd1c7]" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          I understand that if I lose this passphrase, my chats are gone for good.
        </label>
        {err && <p role="alert" className="text-sm text-rosewater">{err}</p>}
        <button className="btn btn-primary w-full !py-3" disabled={busy}>{busy ? 'Securing your space…' : 'Create my private space'}</button>
      </form>

      <div className="flex flex-wrap justify-center gap-2">
        <button className="btn btn-quiet" onClick={onBreathe}>Need to breathe first?</button>
        <Restore onDone={onRestored} />
      </div>
    </main>
  );
}

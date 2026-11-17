'use client';
import { useEffect, useState } from 'react';
import * as vault from '@/lib/vault';
import { biometricAvailable } from '@/lib/vault/webauthn';
import Orb from './Orb';
import Restore from './Restore';

export default function Unlock({ onDone, onBreathe, onBurn }: { onDone: () => void; onBreathe: () => void; onBurn: () => void }) {
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [wait, setWait] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [bio, setBio] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const ok = (await vault.hasBiometric()) && (await biometricAvailable());
      if (alive) setBio(ok);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || wait > 0 || !pass) return;
    setBusy(true);
    setErr(null);
    const ok = await vault.unlockWithPassphrase(pass);
    setBusy(false);
    if (ok) return onDone();
    const n = fails + 1;
    setFails(n);
    setPass('');
    setErr("That passphrase didn't open the vault.");
    if (n >= 3) setWait(Math.min(30, 2 ** (n - 2)));
  };

  const useDevice = async () => {
    setErr(null);
    if (await vault.unlockWithBiometric()) onDone();
    else setErr("Device unlock didn't work. Use your passphrase instead.");
  };

  const erase = () => {
    if (window.confirm('This permanently erases all chats and the vault on this device. It cannot be undone. Continue?')) onBurn();
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-6 text-center">
        <Orb />
        <h1 className="font-display text-4xl">Welcome back.</h1>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm text-haze" htmlFor="pass">Passphrase</label>
        <input id="pass" type="password" autoFocus autoComplete="current-password" className="field" value={pass} onChange={(e) => setPass(e.target.value)} />
        {err && <p role="alert" className="text-sm text-rosewater">{err}{wait > 0 ? ` Try again in ${wait}s.` : ''}</p>}
        <button className="btn btn-primary w-full !py-3" disabled={busy || wait > 0 || !pass}>{busy ? 'Unlocking…' : 'Unlock'}</button>
        {bio && <button type="button" className="btn btn-outline w-full !py-3" onClick={useDevice}>Use fingerprint or face</button>}
      </form>
      <div className="flex flex-wrap justify-center gap-2">
        <button className="btn btn-quiet" onClick={onBreathe}>Breathing exercises</button>
        <Restore onDone={() => setErr(null)} label="Restore a backup" />
        <button className="btn btn-quiet text-rosewater" onClick={erase}>Forgot it? Erase and start over</button>
      </div>
    </main>
  );
}

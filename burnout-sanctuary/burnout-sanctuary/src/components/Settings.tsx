'use client';
import { useEffect, useState } from 'react';
import { FIND_HELP_URL, HELPLINES } from '@/config/helplines';
import { DEFAULT_COMPANION_NAME, cleanName } from '@/lib/name';
import * as vault from '@/lib/vault';
import { biometricAvailable } from '@/lib/vault/webauthn';
import Modal from './Modal';
import Restore from './Restore';

export default function Settings({
  name, onRename, onClose, onLock, onBurn,
}: { name: string; onRename: (n: string | null) => void | Promise<void>; onClose: () => void; onLock: () => void; onBurn: () => void }) {
  const [draft, setDraft] = useState(name);
  const [nameMsg, setNameMsg] = useState<string | null>(null);

  const saveName = async () => {
    const v = cleanName(draft);
    if (!v) return setNameMsg("Use 1 to 20 letters or numbers. Spaces, apostrophes and hyphens are fine.");
    await onRename(v === DEFAULT_COMPANION_NAME ? null : v);
    setDraft(v);
    setNameMsg(`Done. Your companion is called ${v}.`);
  };
  const resetName = async () => { await onRename(null); setDraft(DEFAULT_COMPANION_NAME); setNameMsg(`Back to ${DEFAULT_COMPANION_NAME}.`); };

  const [canBio, setCanBio] = useState(false);
  const [hasBio, setHasBio] = useState(false);
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [a, b] = await Promise.all([biometricAvailable(), vault.hasBiometric()]);
      if (alive) { setCanBio(a); setHasBio(b); }
    })();
    return () => { alive = false; };
  }, []);

  const enable = async () => {
    setBusy(true); setMsg(null);
    try {
      await vault.enableBiometric(pass);
      setHasBio(true); setPass('');
      setMsg('Device unlock is on. Your passphrase still works too.');
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setMsg(m === 'prf-unsupported' || m === 'prf-failed'
        ? "This browser or device can't use fingerprint or face to unlock the vault. Your passphrase works fine."
        : "Couldn't turn on device unlock. Check your passphrase and try again.");
    }
    setBusy(false);
  };

  const disable = async () => { await vault.disableBiometric(); setHasBio(false); setMsg('Device unlock is off.'); };

  const download = async () => {
    const blob = new Blob([await vault.exportBackup()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sanctuary-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const burn = () => {
    if (window.confirm('This permanently erases all chats, mood history and the vault on this device. It cannot be undone. Continue?')) onBurn();
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="space-y-8">
        <section>
          <h3 className="font-display mb-2 text-lg">Name your companion</h3>
          <p className="mb-3 text-sm text-muted">Pick any name you like. It's stored only on this device. It's still an AI, and it will say so if you ask.</p>
          <div className="flex gap-2">
            <input className="field" value={draft} maxLength={20} aria-label="Companion name" autoComplete="off" spellCheck={false} onChange={(e) => setDraft(e.target.value)} />
            <button className="btn btn-primary" onClick={() => void saveName()} disabled={!draft.trim()}>Save</button>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <button className="btn btn-quiet -ml-3" onClick={() => void resetName()}>Use {DEFAULT_COMPANION_NAME}</button>
            {nameMsg && <p role="status" className="text-sm text-sage">{nameMsg}</p>}
          </div>
        </section>

        <section>
          <h3 className="font-display mb-2 text-lg">Unlock with fingerprint or face</h3>
          {!canBio ? (
            <p className="text-sm text-muted">Not available on this browser or device. Your passphrase is the way in.</p>
          ) : hasBio ? (
            <button className="btn btn-outline" onClick={disable}>Turn off device unlock</button>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted">Confirm your passphrase, then approve the device prompt. Support varies by browser.</p>
              <input type="password" className="field" placeholder="Passphrase" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
              <button className="btn btn-primary" disabled={!pass || busy} onClick={enable}>Turn on device unlock</button>
            </div>
          )}
          {msg && <p role="status" className="mt-2 text-sm text-sage">{msg}</p>}
        </section>

        <section>
          <h3 className="font-display mb-2 text-lg">Backup</h3>
          <p className="mb-3 text-sm text-muted">The backup file is encrypted. You'll need the same passphrase to open it. Restoring replaces everything on this device.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-outline" onClick={download}>Download backup</button>
            <Restore label="Restore from file" onDone={onLock} />
          </div>
        </section>

        <section>
          <h3 className="font-display mb-2 text-lg">What happens to your data</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Chats, mood check-ins and notes are stored encrypted in this browser only.</li>
            <li>Each message you send, plus a short private summary of past chats if you ended any, goes to an AI provider to produce a reply. Our servers don't store it.</li>
            <li>Rate limiting uses a salted hash of your IP address that expires within a day.</li>
            <li>Vent and shred, breathing exercises and mood charts never leave your device.</li>
          </ul>
        </section>

        <section>
          <h3 className="font-display mb-2 text-lg">Talk to a person</h3>
          <ul className="space-y-1 text-sm">
            {HELPLINES.map((h) => (
              <li key={h.name}>{h.region}, {h.name}: <a className="text-sage underline underline-offset-2" href={`tel:${h.tel}`}>{h.contact}</a></li>
            ))}
            <li><a className="text-sage underline underline-offset-2" href={FIND_HELP_URL} target="_blank" rel="noopener noreferrer">Find a helpline in another country</a></li>
          </ul>
        </section>

        <section className="flex flex-wrap gap-2 border-t border-line pt-5">
          <button className="btn btn-outline" onClick={onLock}>Lock now</button>
          <button className="btn btn-danger" onClick={burn}>Burn session</button>
        </section>
      </div>
    </Modal>
  );
}

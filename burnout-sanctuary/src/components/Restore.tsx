'use client';
import { useRef, useState } from 'react';
import * as vault from '@/lib/vault';

export default function Restore({ onDone, label = 'Restore a backup' }: { onDone: () => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    if (f.size > 50_000_000) { setErr('That file is too large to be a backup.'); return; }
    const ok = await vault.importBackup(await f.text());
    if (ok) onDone();
    else setErr("That file isn't a valid Sanctuary backup.");
    if (ref.current) ref.current.value = '';
  };

  return (
    <div>
      <input ref={ref} type="file" accept=".json,application/json" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <button className="btn btn-quiet" onClick={() => ref.current?.click()}>{label}</button>
      {err && <p role="alert" className="mt-1 text-sm text-rosewater">{err}</p>}
    </div>
  );
}

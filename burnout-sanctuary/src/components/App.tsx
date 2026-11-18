'use client';
import { useCallback, useEffect, useState } from 'react';
import * as vault from '@/lib/vault';
import { useAutoLock } from '@/lib/useAutoLock';
import { applyStoredTheme } from '@/lib/theme';
import Chat from './Chat';
import Hills from './Hills';
import Grounding from './Grounding';
import Sprig from './Sprig';
import ThemeToggle from './ThemeToggle';
import Setup from './Setup';
import Unlock from './Unlock';

type Phase = 'boot' | 'setup' | 'unlock' | 'main' | 'unsupported';

export default function App() {
  const [phase, setPhase] = useState<Phase>('boot');
  const [breathe, setBreathe] = useState(false);

  useEffect(() => { applyStoredTheme(); }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!window.isSecureContext || !window.crypto?.subtle || !window.indexedDB) throw new Error('unsupported');
        const s = await vault.status();
        if (alive) setPhase(s === 'none' ? 'setup' : 'unlock');
      } catch {
        if (alive) setPhase('unsupported');
      }
    })();
    return () => { alive = false; };
  }, []);

  const lock = useCallback(() => { vault.lock(); setPhase('unlock'); }, []);
  const burn = useCallback(async () => { await vault.burn(); window.location.replace('/'); }, []);
  const afterRestore = useCallback(() => setPhase('unlock'), []);
  useAutoLock(lock, phase === 'main');

  return (
    <>
      <div id="app-root">
        {(phase === 'setup' || phase === 'unlock') && <Hills className="-z-10 h-64" />}
        {phase !== 'main' && <ThemeToggle className="fixed right-4 top-4 z-30 bg-surface/80" />}
        {phase === 'boot' && <div className="flex min-h-dvh items-center justify-center"><Sprig width={120} /></div>}
        {phase === 'unsupported' && (
          <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 text-center">
            <h1 className="font-display text-3xl">This browser can't keep your chats private.</h1>
            <p className="text-muted">Sanctuary needs a secure connection (https) plus local storage and the browser's built-in encryption. Private browsing modes often block these. Try a regular window in an up-to-date browser.</p>
            <div><button className="btn btn-outline" onClick={() => setBreathe(true)}>Breathing exercises</button></div>
          </main>
        )}
        {phase === 'setup' && <Setup onDone={() => setPhase('main')} onBreathe={() => setBreathe(true)} onRestored={afterRestore} />}
        {phase === 'unlock' && <Unlock onDone={() => setPhase('main')} onBreathe={() => setBreathe(true)} onBurn={burn} />}
        {phase === 'main' && <Chat onLock={lock} onBurn={burn} />}
        {breathe && <Grounding onClose={() => setBreathe(false)} />}
      </div>
      {/* Cloudflare Turnstile renders here only if it needs the person to interact. */}
      <div id="ts-root" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2" />
    </>
  );
}

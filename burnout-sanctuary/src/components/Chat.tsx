'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as vault from '@/lib/vault';
import { ApiError, streamChat, summarize } from '@/lib/api';
import { crisisCheck } from '@/lib/crisis';
import { LIMITS } from '@/lib/config';
import { DEFAULT_COMPANION_NAME } from '@/lib/name';
import { PERSONA_META, type Mode, type MoodEntry, type Msg, type Persona, type Session } from '@/lib/types';
import CrisisCard from './CrisisCard';
import Grounding from './Grounding';
import Markdown from './Markdown';
import Modal from './Modal';
import { MoodModal, MoodPicker } from './Mood';
import Orb from './Orb';
import Settings from './Settings';
import Shred from './Shred';

type Panel = null | 'breathe' | 'shred' | 'mood' | 'history' | 'settings' | 'menu' | 'end';

const blank = (persona: Persona = 'friend', mode: Mode = 'listen'): Session => ({
  id: vault.newId(), persona, mode, title: 'New conversation', startedAt: Date.now(), updatedAt: Date.now(), messages: [],
});

function describe(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'rate': return `That's a lot at once. Try again in ${e.retryAfter} seconds.`;
      case 'network': return "Couldn't reach the server. Your message is saved here. Check your connection, then retry.";
      case 'upstream': return "The AI service didn't respond. Your message is saved here. Retry in a moment.";
      case 'session': return "Couldn't verify this browser session. Reload the page and try again.";
      case 'bad': return "That message couldn't be processed. Try making it shorter.";
    }
  }
  return 'Something went wrong. Your message is saved here. Retry in a moment.';
}

const GREETING: Record<Persona, string> = {
  friend: "I'm here. What's going on?",
  coworker: "Tell me what's happening at work. I'll take it seriously.",
  therapist: "Take a breath. What's weighing on you right now?",
};

export default function Chat({ onLock, onBurn }: { onLock: () => void; onBurn: () => void }) {
  const [session, setSession] = useState<Session>(() => blank());
  const [history, setHistory] = useState<Session[]>([]);
  const [moods, setMoods] = useState<MoodEntry[]>([]);
  const [summary, setSummary] = useState('');
  const [name, setName] = useState<string>(DEFAULT_COMPANION_NAME);
  const [input, setInput] = useState('');
  const [live, setLive] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const [beforeDone, setBeforeDone] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [h, m, s, p] = await Promise.all([vault.listSessions(), vault.getMoods(), vault.recentSummary(), vault.getPrefs()]);
      if (alive) { setHistory(h); setMoods(m); setSummary(s); if (p.name) setName(p.name); }
    })();
    return () => { alive = false; abortRef.current?.abort(); };
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [session.messages.length, live]);

  const commit = useCallback(async (s: Session) => {
    setSession(s);
    if (!s.messages.length) return;
    try { await vault.saveSession(s); } catch { /* vault locked mid-save */ }
    setHistory((h) => [s, ...h.filter((x) => x.id !== s.id)]);
  }, []);

  const generate = useCallback(async (base: Session, msgs: Msg[]) => {
    setError(null);
    setLive('');
    const ctl = new AbortController();
    abortRef.current = ctl;
    let acc = '';
    try {
      for await (const chunk of streamChat({ persona: base.persona, mode: base.mode, summary: summary || undefined, name, messages: msgs }, ctl.signal)) {
        acc += chunk;
        setLive(acc);
      }
    } catch (e) {
      if (!ctl.signal.aborted) setError(describe(e));
    }
    abortRef.current = null;
    setLive(null);
    const final: Msg[] = acc.trim() ? [...msgs, { role: 'assistant', content: acc }] : msgs;
    await commit({ ...base, messages: final, updatedAt: Date.now() });
  }, [summary, name, commit]);

  const send = async () => {
    const text = input.trim();
    if (!text || live !== null) return;
    if (crisisCheck(text)) setCrisis(true);
    setInput('');
    const msgs: Msg[] = [...session.messages, { role: 'user', content: text }];
    const base: Session = { ...session, title: session.messages.length ? session.title : text.slice(0, 48), messages: msgs, updatedAt: Date.now() };
    await commit(base);
    await generate(base, msgs);
  };

  const retry = () => { void generate(session, session.messages); };
  const stop = () => abortRef.current?.abort();

  const startNew = (p?: Persona, m?: Mode) => {
    abortRef.current?.abort();
    setSession(blank(p ?? session.persona, m ?? session.mode));
    setLive(null); setError(null); setCrisis(false); setBeforeDone(false); setInput('');
  };

  const setPersona = (p: Persona) => { void commit({ ...session, persona: p }); };
  const setMode = (m: Mode) => { void commit({ ...session, mode: m }); };

  const recordMood = async (value: number, phase: MoodEntry['phase'], sessionId?: string) => {
    const entry: MoodEntry = { t: Date.now(), value, phase, sessionId };
    try { await vault.addMood(entry); } catch { /* ignore */ }
    setMoods((m) => [...m, entry]);
  };

  const finish = async (value?: number) => {
    setPanel(null);
    const done = session;
    if (value) await recordMood(value, 'after', done.id);
    startNew();
    if (!done.summarized && done.messages.filter((m) => m.role === 'user').length >= 2) {
      const text = await summarize(done.messages);
      if (text) {
        try {
          await vault.addSummary(text);
          setSummary(await vault.recentSummary());
          await vault.saveSession({ ...done, summarized: true });
        } catch { /* ignore */ }
      }
    }
  };

  const openSession = (s: Session) => { abortRef.current?.abort(); setSession(s); setLive(null); setError(null); setCrisis(false); setBeforeDone(true); setPanel(null); };
  const removeSession = async (id: string) => {
    await vault.deleteSession(id);
    setHistory((h) => h.filter((x) => x.id !== id));
    if (session.id === id) startNew();
  };

  const rename = async (next: string | null) => {
    setName(next ?? DEFAULT_COMPANION_NAME);
    try { await vault.setPrefs(next ? { name: next } : {}); } catch { /* ignore */ }
  };

  const burn = () => {
    if (window.confirm('This permanently erases all chats, mood history and the vault on this device. It cannot be undone. Continue?')) onBurn();
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); void send(); }
  };

  const meta = PERSONA_META[session.persona];
  const lastIsUser = session.messages.at(-1)?.role === 'user';
  const empty = session.messages.length === 0;
  const userCount = session.messages.filter((m) => m.role === 'user').length;

  const menuItem = (label: string, hint: string, action: () => void, danger = false) => (
    <button key={label} className={`flex w-full flex-col items-start rounded-xl px-3 py-3 text-left hover:bg-white/5 ${danger ? 'text-rosewater' : ''}`} onClick={action}>
      <span className="font-medium">{label}</span>
      <span className="text-sm text-haze">{hint}</span>
    </button>
  );

  return (
    <div className="mx-auto flex h-dvh max-w-3xl flex-col">
      <header className="px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xl">Sanctuary</span>
          <nav className="flex items-center gap-1">
            <button className="btn btn-outline" onClick={() => setPanel('breathe')}>Breathe</button>
            <button className="btn btn-quiet" onClick={() => setPanel('history')}>History</button>
            <button className="btn btn-quiet" onClick={() => setPanel('menu')} aria-haspopup="dialog">More</button>
          </nav>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="radiogroup" aria-label="Who you're talking to" className="flex gap-1">
            {(Object.keys(PERSONA_META) as Persona[]).map((p) => (
              <button
                key={p}
                role="radio"
                aria-checked={session.persona === p}
                title={PERSONA_META[p].blurb}
                onClick={() => setPersona(p)}
                className={`btn border ${session.persona === p ? PERSONA_META[p].ring + ' ' + PERSONA_META[p].accent : 'border-transparent text-haze hover:bg-white/5'}`}
              >
                {PERSONA_META[p].label}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="What you want" className="flex gap-1 text-sm">
            {([['listen', 'Just listen'], ['fix', 'Help me fix it']] as const).map(([m, label]) => (
              <button
                key={m}
                role="radio"
                aria-checked={session.mode === m}
                onClick={() => setMode(m)}
                className={`rounded-full px-3 py-1.5 ${session.mode === m ? 'bg-white/10 text-moon' : 'text-haze hover:text-moon'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6" aria-live="polite">
        {empty && live === null ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-6 text-center">
            <Orb size={96} />
            <p className="font-display max-w-sm text-3xl leading-snug">{GREETING[session.persona]}</p>
            <p className="text-sm text-haze">
              You're talking with {name}, an AI companion.{' '}
              <button className="underline underline-offset-2 hover:text-moon" onClick={() => setPanel('settings')}>Rename</button>
            </p>
            <p className="max-w-sm text-sm text-haze">
              {session.mode === 'listen' ? "I'll listen first and won't jump to advice." : "I'll help you work out a next step."} Swearing is fine. Nothing here gets judged or reported.
            </p>
            {!beforeDone && (
              <div className="w-full max-w-sm">
                <p className="mb-3 text-sm text-haze">How are you feeling right now? (optional)</p>
                <MoodPicker onPick={(v) => { setBeforeDone(true); void recordMood(v, 'before', session.id); }} />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {session.messages.map((m, i) =>
              m.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-panel px-4 py-2.5">{m.content}</p>
                </div>
              ) : (
                <div key={i} className={`max-w-[92%] border-l-2 pl-4 ${meta.ring.split(' ')[0]}`}>
                  <Markdown text={m.content} />
                </div>
              ),
            )}
            {live !== null && (
              <div className={`max-w-[92%] border-l-2 pl-4 ${meta.ring.split(' ')[0]}`}>
                {live ? <Markdown text={live} /> : <span className="text-haze">{name} is listening…</span>}
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-rosewater/40 bg-rosewater/10 p-3 text-sm">
                <p>{error}</p>
                {lastIsUser && live === null && <button className="btn btn-outline mt-2" onClick={retry}>Retry</button>}
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </main>

      {crisis && <CrisisCard onDismiss={() => setCrisis(false)} />}

      <footer className="px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2 rounded-3xl border border-edge bg-deep/80 p-2 pl-4">
          <textarea
            aria-label="Your message"
            className="max-h-40 min-h-[2.75rem] flex-1 resize-none bg-transparent py-2.5 text-moon placeholder:text-haze/60 focus:outline-none"
            placeholder={session.mode === 'listen' ? 'Let it out…' : "What's the situation?"}
            rows={1}
            maxLength={LIMITS.maxUserChars}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            value={input}
            onChange={(e) => { setInput(e.target.value); e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`; }}
            onKeyDown={onKey}
          />
          {live !== null ? (
            <button className="btn btn-outline" onClick={stop}>Stop</button>
          ) : (
            <button className="btn btn-primary" onClick={() => void send()} disabled={!input.trim()}>Send</button>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 px-2 text-xs text-haze">
          <span>Supportive AI, not a substitute for professional care.</span>
          {userCount >= 1 && live === null && <button className="underline underline-offset-2 hover:text-moon" onClick={() => setPanel('end')}>End and reflect</button>}
        </div>
      </footer>

      {panel === 'breathe' && <Grounding onClose={() => setPanel(null)} />}
      {panel === 'shred' && <Shred onClose={() => setPanel(null)} />}
      {panel === 'settings' && <Settings name={name} onRename={rename} onClose={() => setPanel(null)} onLock={onLock} onBurn={onBurn} />}
      {panel === 'mood' && (
        <MoodModal
          entries={moods}
          title="Mood check-in"
          prompt="How are you feeling right now?"
          onPick={(v) => { void recordMood(v, 'checkin'); setPanel(null); }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'end' && (
        <MoodModal
          entries={moods}
          title="Before you go"
          prompt="How are you feeling now? Ending saves a short private summary on this device so next time starts with some context."
          onPick={(v) => void finish(v)}
          onClose={() => void finish()}
          skipLabel="Skip and end the conversation"
        />
      )}
      {panel === 'history' && (
        <Modal title="Past conversations" onClose={() => setPanel(null)}>
          <button className="btn btn-primary mb-4" onClick={() => { startNew(); setPanel(null); }}>New conversation</button>
          {history.length === 0 ? (
            <p className="text-sm text-haze">Nothing yet. Conversations are saved here, encrypted, on this device only.</p>
          ) : (
            <ul className="divide-y divide-edge">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2 py-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => openSession(h)}>
                    <span className="block truncate">{h.title}</span>
                    <span className="text-xs text-haze">{new Date(h.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </button>
                  <button className="btn btn-quiet text-rosewater" onClick={() => void removeSession(h.id)} aria-label={`Delete ${h.title}`}>Delete</button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {panel === 'menu' && (
        <Modal title="More" onClose={() => setPanel(null)}>
          <div className="-mx-3 space-y-1">
            {menuItem('Vent and shred', 'Write it out, then watch it disappear. Nothing is saved.', () => setPanel('shred'))}
            {menuItem('Mood check-in', 'Log how you feel and see your trend.', () => setPanel('mood'))}
            {menuItem('Settings and backup', 'Device unlock, encrypted backup, what we store.', () => setPanel('settings'))}
            {menuItem('Lock now', 'Close the vault. You will need your passphrase.', onLock)}
            {menuItem('Burn session', 'Erase every chat and the vault on this device.', burn, true)}
          </div>
        </Modal>
      )}
    </div>
  );
}

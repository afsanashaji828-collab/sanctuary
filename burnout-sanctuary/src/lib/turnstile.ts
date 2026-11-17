declare global {
  interface Window {
    turnstile?: {
      render(el: HTMLElement, opts: Record<string, unknown>): string;
      remove(id: string): void;
    };
  }
}

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('turnstile-load')); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Managed challenge that only shows UI when interaction is needed. Container: #ts-root. */
export async function getTurnstileToken(siteKey: string): Promise<string> {
  await load();
  const el = document.getElementById('ts-root');
  if (!el || !window.turnstile) throw new Error('turnstile-missing');
  const ts = window.turnstile;
  return new Promise<string>((resolve, reject) => {
    let id = '';
    id = ts.render(el, {
      sitekey: siteKey,
      appearance: 'interaction-only',
      callback: (t: string) => { resolve(t); setTimeout(() => ts.remove(id), 0); },
      'error-callback': () => { reject(new Error('turnstile-error')); },
      'timeout-callback': () => { reject(new Error('turnstile-timeout')); },
    });
  });
}

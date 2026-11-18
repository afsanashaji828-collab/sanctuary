'use client';
import { useEffect, useState } from 'react';
import { isDark, setTheme } from '@/lib/theme';
import Icon from './Icons';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(isDark()); }, []);
  return (
    <button
      aria-label={dark ? 'Switch to dawn (light) theme' : 'Switch to night (dark) theme'}
      title={dark ? 'Dawn theme' : 'Night theme'}
      className={`flex h-10 w-10 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:text-ink ${className}`}
      onClick={() => { setTheme(dark ? 'light' : 'dark'); setDark(!dark); }}
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

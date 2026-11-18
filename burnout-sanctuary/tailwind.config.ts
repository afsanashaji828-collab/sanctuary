import type { Config } from 'tailwindcss';

const v = (n: string) => `rgb(var(--${n}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Slightly larger small text: nothing in the app is below 13px.
      fontSize: { xs: ['0.8125rem', '1.25rem'], sm: ['0.9375rem', '1.5rem'] },
      colors: {
        paper: v('paper'), surface: v('surface'), ink: v('ink'), muted: v('muted'), line: v('line'),
        sage: v('sage'), 'sage-soft': v('sage-soft'),
        clay: v('clay'), 'clay-soft': v('clay-soft'),
        mist: v('mist'), 'mist-soft': v('mist-soft'),
        rose: v('rose'), 'rose-soft': v('rose-soft'),
      },
      fontFamily: {
        display: ['"Fraunces Variable"', 'ui-serif', '"Iowan Old Style"', 'Georgia', '"Noto Serif Malayalam"', 'serif'],
        sans: ['"Nunito Variable"', 'ui-sans-serif', 'system-ui', '"Noto Sans Malayalam"', '"Nirmala UI"', '"Noto Sans Devanagari"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;

import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0a1020',
        deep: '#101936',
        panel: '#141d3b',
        edge: '#26335c',
        moon: '#e9e6f2',
        haze: '#a3accb',
        tide: '#7fd1c7',
        ember: '#f0a867',
        dusk: '#a79af0',
        rosewater: '#e58ea3',
      },
      fontFamily: {
        display: ['ui-serif', '"Iowan Old Style"', '"Palatino Linotype"', 'Palatino', 'Georgia', '"Noto Serif Malayalam"', 'serif'],
      },
    },
  },
  plugins: [],
};
export default config;

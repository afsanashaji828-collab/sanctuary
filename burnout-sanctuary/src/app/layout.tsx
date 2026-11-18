import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/nunito/index.css';
import './globals.css';

export const dynamic = 'force-dynamic'; // per-request CSP nonce requires dynamic rendering

export const metadata: Metadata = {
  title: 'Sanctuary',
  description: 'A private place to let it out.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export const viewport: Viewport = {
  themeColor: '#0a1020',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

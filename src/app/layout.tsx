import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/recursive/full.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Unwritten: turn an expert’s gut calls into a rulebook',
  description:
    'Unwritten asks your most experienced person a few dozen quick questions, learns how they decide, and hands you their rulebook, a judgment map and a test for whoever takes over.',
  icons: { icon: '/icon.svg' },
  manifest: '/manifest.webmanifest',
  openGraph: {
    title: 'Unwritten',
    description: 'Every expert runs on rules nobody wrote down. Unwritten writes them down.',
    images: ['/og.png'],
  },
};

export const viewport: Viewport = { themeColor: '#F6F3EC', colorScheme: 'light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

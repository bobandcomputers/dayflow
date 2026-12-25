import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/outfit';
import './globals.css';
import './panels.css';
import './responsive.css';

export const metadata: Metadata = {
  title: 'Dayflow — Daily planner',
  description: 'Manage your goals, focus time and trading journal in one personal calendar.',
  icons: { icon: '/mark.svg' },
};
export const viewport: Viewport = { themeColor: '#061d18', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

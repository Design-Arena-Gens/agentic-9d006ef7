import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'AI Job Scheduler',
  description: 'Intelligent OS scheduling with AI/ML',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

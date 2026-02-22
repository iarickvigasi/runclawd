import { ClerkProvider } from '@shikigami/auth/nextjs';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shikigami',
  description: 'Your personal AI operating system',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}

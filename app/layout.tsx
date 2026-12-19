import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { SessionProvider } from 'next-auth/react';
import { auth } from '../auth';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Resume Builder · ATS-Friendly Resumes',
  description: 'Build an ATS-friendly resume and download it as a PDF.',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Passing the session in avoids a client round trip (and a flash) before useSession has it.
  const session = await auth();
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <SessionProvider session={session}>{children}</SessionProvider>
      </body>
    </html>
  );
}

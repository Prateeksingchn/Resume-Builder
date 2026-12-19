import NextAuth from 'next-auth';
import { authConfig } from './auth.config';

// Edge-safe: built from auth.config only. Route rules live in authConfig.callbacks.authorized.
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  // Everything except Auth.js's own endpoints, Next internals and files with an extension
  // (favicon, /fonts/*, pdf.js worker, etc.).
  matcher: ['/((?!api/auth|_next/static|_next/image|.*\\..*).*)'],
};

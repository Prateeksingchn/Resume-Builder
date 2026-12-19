/**
 * Edge-safe part of the Auth.js config, shared by middleware.ts and auth.ts.
 * No Prisma, no bcrypt here: middleware runs on the Edge runtime.
 */
import type { NextAuthConfig } from 'next-auth';

/** Pages anyone can open. Everything else (the resume builder and its API) needs a login. */
const PUBLIC_PAGES = ['/login', '/signup'];

export const authConfig = {
  pages: { signIn: '/login' },
  // The Credentials provider only works with JWT sessions.
  session: { strategy: 'jwt' },
  providers: [], // added in auth.ts
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const loggedIn = !!auth?.user;
      const path = nextUrl.pathname;
      const isPublicPage = PUBLIC_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

      if (isPublicPage) {
        // A signed-in user has no reason to see login/signup.
        if (loggedIn) return Response.redirect(new URL('/', nextUrl));
        return true;
      }
      if (loggedIn) return true;
      // API callers get a 401 rather than an HTML redirect.
      if (path.startsWith('/api/')) {
        return Response.json({ error: 'Not signed in' }, { status: 401 });
      }
      return false; // → redirect to pages.signIn with ?callbackUrl=
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub && session.user) session.user.id = token.sub;
      return session;
    },
  },
} satisfies NextAuthConfig;

/**
 * Full Auth.js config (Node.js runtime): Prisma adapter + email/password Credentials provider.
 */
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import bcrypt from 'bcryptjs';
import { authConfig } from './auth.config';
import { prisma } from './app/lib/db';
import { loginSchema } from './app/lib/authSchemas';

// A real bcrypt hash of a random string, compared against when the email is unknown so a
// login for a missing account takes as long as one with a wrong password (no user enumeration
// by timing).
const DUMMY_HASH = '$2b$12$9ODIjQA9eNCfszcAvkAgu.u/xHdYINhFen/o.pWIcZt2afO1iGIGG';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  // The adapter is used for OAuth/email providers added later. Credentials logins don't
  // create Account/Session rows: users are created by the signup action, sessions are JWTs.
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({ where: { email } });
        const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !user.passwordHash || !ok) return null;

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
});

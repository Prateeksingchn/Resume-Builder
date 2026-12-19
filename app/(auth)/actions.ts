'use server';

import bcrypt from 'bcryptjs';
import { AuthError } from 'next-auth';
import { headers } from 'next/headers';
import { signIn, signOut } from '../../auth';
import { prisma } from '../lib/db';
import { loginSchema, signupSchema } from '../lib/authSchemas';

export type AuthFormState = { error?: string; fieldErrors?: Record<string, string> };

const BCRYPT_COST = 12;

/**
 * Turns ?callbackUrl= into a same-site path, so it can't send people to another site.
 * Middleware sets it as an absolute URL (http://host/path), so accept that when the host is ours.
 */
async function safeRedirect(target: unknown): Promise<string> {
  if (typeof target !== 'string' || target === '') return '/';
  const host = (await headers()).get('host');
  try {
    const url = new URL(target, `http://${host ?? 'localhost'}`);
    if (url.host !== host) return '/';
    const path = `${url.pathname}${url.search}${url.hash}`;
    return path.startsWith('/') && !path.startsWith('//') ? path : '/';
  } catch {
    return '/';
  }
}

function firstErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? 'form');
    out[key] ??= i.message;
  }
  return out;
}

async function signInWithPassword(email: string, password: string, redirectTo: string) {
  try {
    // On success this throws Next's redirect, which must propagate.
    await signIn('credentials', { email, password, redirectTo });
  } catch (err) {
    if (err instanceof AuthError) {
      return {
        error:
          err.type === 'CredentialsSignin'
            ? 'Incorrect email or password.'
            : 'Could not sign you in. Please try again.',
      };
    }
    throw err;
  }
  return {};
}

export async function login(formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error.issues) };

  return signInWithPassword(
    parsed.data.email,
    parsed.data.password,
    await safeRedirect(formData.get('callbackUrl')),
  );
}

export async function signup(formData: FormData): Promise<AuthFormState> {
  // The form asks for first and last name separately; they are stored together in User.name,
  // the field Auth.js already puts on the session. signupSchema still validates the result.
  const fullName = [formData.get('firstName'), formData.get('lastName')]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
    .join(' ');
  const parsed = signupSchema.safeParse({
    name: fullName || undefined,
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error.issues) };
  const { name, email, password } = parsed.data;

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  try {
    await prisma.user.create({ data: { email, name, passwordHash } });
  } catch (err) {
    // P2002: unique constraint (email already registered).
    if ((err as { code?: string })?.code === 'P2002') {
      return { fieldErrors: { email: 'An account with this email already exists. Log in instead.' } };
    }
    throw err;
  }

  return signInWithPassword(email, password, '/');
}

export async function logout() {
  await signOut({ redirectTo: '/login' });
}

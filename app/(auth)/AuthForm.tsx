'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { login, signup, type AuthFormState } from './actions';

type Mode = 'login' | 'signup';

const COPY: Record<Mode, { title: string; submit: string; pending: string; alt: React.ReactNode }> = {
  login: {
    title: 'Log in',
    submit: 'Log in',
    pending: 'Logging in…',
    alt: (
      <>
        New here?{' '}
        <Link href="/signup" className="font-medium text-blue-600 hover:underline">
          Create an account
        </Link>
      </>
    ),
  },
  signup: {
    title: 'Create your account',
    submit: 'Create account',
    pending: 'Creating account…',
    alt: (
      <>
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-blue-600 hover:underline">
          Log in
        </Link>
      </>
    ),
  },
};

export default function AuthForm({ mode, callbackUrl }: { mode: Mode; callbackUrl?: string }) {
  const [state, setState] = useState<AuthFormState>({});
  const [pending, startTransition] = useTransition();
  const copy = COPY[mode];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await (mode === 'login' ? login : signup)(formData);
      // Success redirects (no result); anything returned is an error to show.
      setState(result ?? {});
    });
  }

  const fieldError = (name: string) =>
    state.fieldErrors?.[name] ? (
      <p id={`${name}-error`} className="mt-1 text-sm text-red-600">
        {state.fieldErrors[name]}
      </p>
    ) : null;

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-gray-50">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-gray-900 text-center">Resume Builder</h1>
        <div className="mt-6 bg-white border border-gray-200 rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900">{copy.title}</h2>

          <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
            {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}

            {mode === 'signup' && (
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                  Name <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input id="name" name="name" type="text" autoComplete="name" className="input-field" />
                {fieldError('name')}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="input-field"
                aria-invalid={!!state.fieldErrors?.email}
                aria-describedby={state.fieldErrors?.email ? 'email-error' : undefined}
              />
              {fieldError('email')}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={mode === 'signup' ? 8 : undefined}
                className="input-field"
                aria-invalid={!!state.fieldErrors?.password}
                aria-describedby={
                  state.fieldErrors?.password
                    ? 'password-error'
                    : mode === 'signup'
                      ? 'password-hint'
                      : undefined
                }
              />
              {mode === 'signup' && !state.fieldErrors?.password && (
                <p id="password-hint" className="mt-1 text-xs text-gray-500">
                  At least 8 characters.
                </p>
              )}
              {fieldError('password')}
            </div>

            {state.error && (
              <p role="alert" className="text-sm text-red-600">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full justify-center btn-primary font-semibold disabled:opacity-60"
            >
              {pending ? copy.pending : copy.submit}
            </button>
          </form>
        </div>
        <p className="mt-4 text-center text-sm text-gray-600">{copy.alt}</p>
      </div>
    </main>
  );
}

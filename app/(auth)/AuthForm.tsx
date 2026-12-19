'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { HiDocumentText, HiEye, HiEyeOff } from 'react-icons/hi';
import { login, signup, type AuthFormState } from './actions';

type Mode = 'login' | 'signup';

const COPY: Record<
  Mode,
  { title: string; subtitle: string; submit: string; pending: string; altText: string; altLink: string; altHref: string }
> = {
  login: {
    title: 'Welcome back',
    subtitle: 'Log in to keep working on your resume.',
    submit: 'Log In',
    pending: 'Logging in…',
    altText: "Don't have an account?",
    altLink: 'Sign up',
    altHref: '/signup',
  },
  signup: {
    title: 'Create your account',
    subtitle: 'Build an ATS-friendly resume and download it as a PDF.',
    submit: 'Sign Up',
    pending: 'Signing up…',
    altText: 'Already have an account?',
    altLink: 'Log in',
    altHref: '/login',
  },
};

const labelClass = 'block text-sm font-medium text-gray-700 mb-1.5';

function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
          inverted ? 'bg-white/10 text-white ring-1 ring-white/20' : 'bg-blue-600 text-white'
        }`}
      >
        <HiDocumentText className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className={`text-lg font-bold ${inverted ? 'text-white' : 'text-gray-900'}`}>Resume Builder</span>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-gray-900 via-blue-900 to-blue-700 p-12 text-white">
      <Logo inverted />

      <div className="max-w-md">
        <p className="text-sm font-medium text-blue-200">ATS-Friendly Resumes</p>
        <h2 className="mt-3 text-4xl font-bold leading-tight">
          A resume that gets past the filter and in front of a person.
        </h2>
        <p className="mt-4 text-base text-blue-100/80">
          Fill in your details once, preview every page as you go, and download a clean PDF that
          applicant tracking systems can read.
        </p>
      </div>

      <p className="text-sm text-blue-100/60">Your resume, saved to your account.</p>
    </aside>
  );
}

export default function AuthForm({ mode, callbackUrl }: { mode: Mode; callbackUrl?: string }) {
  const [state, setState] = useState<AuthFormState>({});
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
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

  const errorOf = (name: string) => state.fieldErrors?.[name];
  const fieldError = (name: string) =>
    errorOf(name) ? (
      <p id={`${name}-error`} className="mt-1.5 text-sm text-red-600">
        {errorOf(name)}
      </p>
    ) : null;
  const a11y = (name: string, hintId?: string) => ({
    'aria-invalid': !!errorOf(name),
    'aria-describedby': errorOf(name) ? `${name}-error` : hintId,
  });

  return (
    <main className="min-h-screen grid lg:grid-cols-2 bg-white">
      <BrandPanel />

      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-10">
            <Logo />
          </div>

          <h1 className="text-2xl font-bold text-gray-900">{copy.title}</h1>
          <p className="mt-1.5 text-sm text-gray-500">{copy.subtitle}</p>

          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
            {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}

            {mode === 'signup' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="firstName" className={labelClass}>
                    First Name
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    autoComplete="given-name"
                    maxLength={50}
                    className="input-field"
                    {...a11y('name')}
                  />
                </div>
                <div>
                  <label htmlFor="lastName" className={labelClass}>
                    Last Name
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    autoComplete="family-name"
                    maxLength={49}
                    className="input-field"
                    {...a11y('name')}
                  />
                </div>
                {/* Both parts are stored together as the user's name, so any error is shared. */}
                <div className="col-span-2 -mt-1.5 empty:hidden">{fieldError('name')}</div>
              </div>
            )}

            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="input-field"
                {...a11y('email')}
              />
              {fieldError('email')}
            </div>

            <div>
              <label htmlFor="password" className={labelClass}>
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'signup' ? 8 : undefined}
                  className="input-field pr-11"
                  {...a11y('password', mode === 'signup' ? 'password-hint' : undefined)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  aria-controls="password"
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {showPassword ? (
                    <HiEyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <HiEye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              {mode === 'signup' && !errorOf('password') && (
                <p id="password-hint" className="mt-1.5 text-sm text-gray-500">
                  Must be at least 8 characters
                </p>
              )}
              {fieldError('password')}
            </div>

            {state.error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="btn-primary w-full justify-center py-2.5 font-semibold disabled:opacity-60"
            >
              {pending ? copy.pending : copy.submit}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-gray-600">
            {copy.altText}{' '}
            <Link href={copy.altHref} className="font-medium text-blue-600 hover:underline">
              {copy.altLink}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

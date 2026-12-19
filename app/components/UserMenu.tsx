'use client';

import { useSession } from 'next-auth/react';
import { useTransition } from 'react';
import { HiLogout } from 'react-icons/hi';
import { logout } from '../(auth)/actions';

/** Signed-in user's email and a Log out button, for the builder's top bar. */
export default function UserMenu() {
  const { data } = useSession();
  const [pending, startTransition] = useTransition();
  const label = data?.user?.name || data?.user?.email;

  return (
    <div className="flex items-center gap-3 border-l border-gray-200 pl-3">
      {label && (
        <span className="hidden md:inline max-w-[14rem] truncate text-sm text-gray-600" title={data?.user?.email ?? undefined}>
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={() => startTransition(() => logout())}
        disabled={pending}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors duration-200 disabled:opacity-50"
      >
        <HiLogout className="w-4 h-4" aria-hidden="true" />
        {pending ? 'Logging out…' : 'Log out'}
      </button>
    </div>
  );
}

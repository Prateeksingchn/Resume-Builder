import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HiArrowLeft, HiDocumentText, HiLogout } from 'react-icons/hi';
import { auth } from '../../auth';
import { prisma } from '../lib/db';
import { logout } from '../(auth)/actions';
import ApiKeys from '../components/ApiKeys';

export const metadata: Metadata = { title: 'Profile · Resume Builder' };

const card = 'bg-white rounded-xl shadow-sm border border-gray-200 p-6';

function SectionTitle({ id, title, description }: { id: string; title: string; description: string }) {
  return (
    <div className="border-b pb-4 mb-6">
      <h2 id={id} className="text-lg font-semibold text-gray-900">
        {title}
      </h2>
      <p className="text-sm text-gray-500 mt-1">{description}</p>
    </div>
  );
}

export default async function ProfilePage() {
  // Middleware already sends signed-out visitors to /login; this covers a missing session anyway.
  const session = await auth();
  if (!session?.user?.id) redirect('/login?callbackUrl=/profile');

  // Read from the database rather than the JWT: the token has no creation date, and its name
  // may be older than the stored one.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, createdAt: true },
  });
  const name = user?.name ?? session.user.name;
  const email = user?.email ?? session.user.email;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-md sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors duration-200"
          >
            <HiArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to builder
          </Link>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <section aria-labelledby="account-heading" className={card}>
          <SectionTitle id="account-heading" title="Account" description="The account you are signed in with" />

          <dl className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-x-6 gap-y-4 text-sm">
            {name && (
              <>
                <dt className="font-medium text-gray-500">Name</dt>
                <dd className="text-gray-900">{name}</dd>
              </>
            )}
            <dt className="font-medium text-gray-500">Email</dt>
            <dd className="text-gray-900 break-all">{email}</dd>
            <dt className="font-medium text-gray-500">Member since</dt>
            <dd className="text-gray-900">
              {user ? (
                <time dateTime={user.createdAt.toISOString()}>
                  {user.createdAt.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })}
                </time>
              ) : (
                <span className="text-gray-400">Unknown</span>
              )}
            </dd>
          </dl>

          <form action={logout} className="mt-6 pt-6 border-t">
            <button
              type="submit"
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors duration-200"
            >
              <HiLogout className="w-4 h-4" aria-hidden="true" />
              Log out
            </button>
          </form>
        </section>

        <section aria-label="AI provider keys" className={card}>
          <ApiKeys />
        </section>

        {/* Resumes still live in this browser's localStorage. When they move to the database
            (the Resume / ResumeVersion tables), list them here. */}
        <section aria-labelledby="history-heading" className={card}>
          <SectionTitle id="history-heading" title="Resume history" description="Resumes saved to your account" />
          <div className="flex flex-col items-center text-center border border-dashed border-gray-300 rounded-lg px-6 py-10">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
              <HiDocumentText className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 font-medium text-gray-900">No saved resumes yet</p>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Your resume is kept in this browser for now. Saved versions will appear here once
              resumes are stored with your account.
            </p>
            <Link href="/" className="mt-4 text-sm font-medium text-blue-600 hover:underline">
              Open the builder
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

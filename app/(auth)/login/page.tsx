import type { Metadata } from 'next';
import AuthForm from '../AuthForm';

export const metadata: Metadata = { title: 'Log in · Resume Builder' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  return <AuthForm mode="login" callbackUrl={callbackUrl} />;
}

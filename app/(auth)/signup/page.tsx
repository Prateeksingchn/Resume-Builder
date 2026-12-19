import type { Metadata } from 'next';
import AuthForm from '../AuthForm';

export const metadata: Metadata = { title: 'Sign up · Resume Builder' };

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}

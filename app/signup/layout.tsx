import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign up · TripSplit',
  description:
    'Create a TripSplit account to save your trips, routes and expenses across devices.',
};

export default function SignupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

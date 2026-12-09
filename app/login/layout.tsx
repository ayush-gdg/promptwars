import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Log in · TripSplit',
  description:
    'Log in to TripSplit with your username to open every trip you created or joined.',
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

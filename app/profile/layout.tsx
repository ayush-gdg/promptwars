import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Profile · TripSplit',
  description: 'Your TripSplit account, trip history and password settings.',
  robots: { index: false, follow: false },
};

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

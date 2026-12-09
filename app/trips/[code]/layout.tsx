import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Trip details · TripSplit',
  description:
    'Shared route, expenses, balances and settlement for a TripSplit trip.',
  robots: { index: false, follow: false },
};

export default function TripLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

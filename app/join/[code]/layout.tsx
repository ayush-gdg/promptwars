import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Join a trip · TripSplit',
  description: 'Join a shared TripSplit itinerary with an invite code.',
  robots: { index: false, follow: false },
};

export default function JoinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

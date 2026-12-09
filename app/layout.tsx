import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Roboto, Roboto_Mono } from 'next/font/google';
import { SWRProvider } from '@/components/SWRProvider';
import './globals.css';

// Material 3 uses Roboto for the type scale; Roboto Mono keeps money columns
// aligned in ledgers.
const body = Roboto({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-roboto',
  display: 'swap',
});

const numbers = Roboto_Mono({
  subsets: ['latin'],
  variable: '--font-roboto-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TripSplit — plan together, settle simply',
  description:
    'A collaborative group trip planner with multi-stop routes, shared expenses and fair settlement.',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const headerList = await headers();
  const nonce = headerList.get('x-nonce') ?? '';
  return (
    <html
      lang="en"
      className={`${body.variable} ${numbers.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('tripsplit.theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body>
        <SWRProvider>{children}</SWRProvider>
      </body>
    </html>
  );
}

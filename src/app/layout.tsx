import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { ClerkProvider } from '@clerk/nextjs'
import { auth } from '@clerk/nextjs/server'
import { Toaster } from '@/components/ui/toaster'
import { ensureUserInDb } from '@/lib/supabase'
import './globals.css'

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
})
const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
})

export const metadata: Metadata = {
  title: {
    default: 'TextFlow.de — KI-Texte für Ihr Geschäft',
    template: '%s | TextFlow.de',
  },
  description:
    'Professionelle KI-Texte für deutsche Kleinunternehmen. Google Reviews beantworten, Angebote erstellen und Social Media Posts generieren.',
  keywords: [
    'KI Texte',
    'Google Review Antworten',
    'Angebot Generator',
    'Deutschland',
    'Kleinunternehmen',
  ],
  authors: [{ name: 'TextFlow.de' }],
  openGraph: {
    type: 'website',
    locale: 'de_DE',
    url: 'https://textflow.de',
    siteName: 'TextFlow.de',
    title: 'TextFlow.de — KI-Texte für Ihr Geschäft',
    description:
      'Professionelle KI-Texte für deutsche Kleinunternehmen. Google Reviews beantworten, Angebote erstellen und Social Media Posts generieren.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TextFlow.de — KI-Texte für Ihr Geschäft',
    description:
      'Professionelle KI-Texte für deutsche Kleinunternehmen.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // If the user is signed in (any page), make sure their row exists in
  // Supabase. This is the catch-all auto-sync: it covers cases where the
  // user lands on the home page, a legal page, etc., without ever visiting
  // /dashboard. Errors are swallowed so an outage in Supabase never breaks
  // page rendering.
  const { userId } = await auth()
  if (userId) {
    await ensureUserInDb(userId).catch((err) => {
      console.error('[root-layout] ensureUserInDb failed:', err)
    })
  }

  return (
    <ClerkProvider>
      <html lang="de" className="scroll-smooth">
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
          {children}
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  )
}

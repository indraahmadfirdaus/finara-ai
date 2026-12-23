import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import { ThemeProvider } from '@/lib/theme'
import './globals.css'

const geist = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const title = 'Finara — Keuangan pribadi lewat chat'
const description = 'Catat transaksi lewat chat atau foto struk. Lihat pengeluaran, atur anggaran, dan pantau tabungan dalam satu tempat.'
const shareImage = { url: '/finara-share.png', width: 1200, height: 630, alt: 'Finara. Urus uang lewat obrolan.' }

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://finara-ai.vercel.app'),
  title: { default: title, template: '%s | Finara' },
  description,
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon.png', sizes: '32x32', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  applicationName: 'Finara',
  openGraph: {
    title,
    description,
    type: 'website',
    siteName: 'Finara',
    locale: 'id_ID',
    images: [shareImage],
  },
  twitter: { card: 'summary_large_image', title, description, images: [shareImage] },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geist.variable} h-full`} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try { if (localStorage.getItem('finara-theme') === 'dark') document.documentElement.dataset.theme = 'dark' } catch {}" }} />
      </head>
      <body className="min-h-full antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}

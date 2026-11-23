import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Nhà Daisy',
  description: 'Làm một món cho Daisy mỗi khi lòng bạn có chuyện. Cô hamster sẽ cất nó vào kệ hũ.',
}

export const viewport: Viewport = {
  themeColor: '#1d1420',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Tiny5 and VT323 both ship the Vietnamese subset; the old Press Start 2P did not. */}
        <link href="https://fonts.googleapis.com/css2?family=Tiny5&family=VT323&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}

import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600'],
  variable: '--font-newsreader',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cà Phê Học Bài — Quản lý thẻ mica & Doanh thu',
  description:
    'Hệ thống quản lý 20 thẻ mica, phiên sử dụng, thanh toán, phiếu QR điện tử và báo cáo doanh thu của Cà Phê Học Bài.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#F5F4EF',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${plusJakartaSans.variable} ${newsreader.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F5F4EF] text-[#1E2521] antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

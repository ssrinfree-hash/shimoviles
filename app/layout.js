import './globals.css';
import Navbar from '@/components/Navbar';
import Toaster from '@/components/Toaster';

export const metadata = {
  title: 'ShiMoviles — аниме-трейлеры в русской озвучке',
  description:
    'ShiMoviles — стриминговый сервис коротких аниме-трейлеров в русской озвучке. Листай ленту, собирай подборки, комментируй, встраивай трейлеры на свой сайт.',
  icons: { icon: '/logo.png' },
  openGraph: {
    title: 'ShiMoviles — аниме-трейлеры в русской озвучке',
    description: 'Лента трейлеров как в коротких видео: смотри, реагируй, собирай подборки.',
    images: ['/hero.jpg']
  }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0a0a18'
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>
        <Navbar />
        {children}
        <Toaster />
      </body>
    </html>
  );
}

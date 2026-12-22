import './globals.css';
import Navbar from '@/components/Navbar';
import Toaster from '@/components/Toaster';
import Snowfall from '@/components/Snowfall';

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
  themeColor: '#05050a'
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>
        <div className="app-bg" aria-hidden="true">
          <i className="aurora aurora-a" />
          <i className="aurora aurora-b" />
          <i className="aurora aurora-c" />
        </div>
        <Navbar />
        {children}
        <Snowfall />
        <Toaster />
      </body>
    </html>
  );
}

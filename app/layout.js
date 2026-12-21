import './globals.css';
import Navbar from '@/components/Navbar';
import Toaster from '@/components/Toaster';

export const metadata = {
  title: 'ShiMoviles — аниме-трейлеры в русской озвучке',
  description:
    'ShiMoviles — стриминговый сервис коротких аниме-трейлеров в русской озвучке. Листай ленту, собирай подборки, комментируй и делись.',
  icons: { icon: '/logo.svg' }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#07070e'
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

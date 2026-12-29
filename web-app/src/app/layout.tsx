import type { Metadata } from 'next';
import './app.css';
import { AppProvider } from '@/components/AppContext';

export const metadata: Metadata = {
  title: 'ZeeWheel — Vehicle Buying & Resale CRM',
  description: 'Next.js + Node.js + MySQL CRM/ERP for vehicle buying, inspection, inventory, and resale.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="min-h-screen bg-zinc-50 font-sans text-sm text-zinc-900 antialiased selection:bg-primary selection:text-white dark:bg-zinc-950 dark:text-zinc-100">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}

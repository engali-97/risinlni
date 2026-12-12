import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeAndLocaleProvider } from "@/components/ThemeAndLocaleProvider";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "راسلني – RASELNI",
  description: "منصة المراسلة والاتصالات الفورية المتكاملة",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "راسلني",
  },
};

export const viewport: Viewport = {
  themeColor: "#008069",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors dark:bg-[#0b141a] dark:text-slate-100">
        <ThemeAndLocaleProvider>
          <PwaRegister />
          {children}
        </ThemeAndLocaleProvider>
      </body>
    </html>
  );
}

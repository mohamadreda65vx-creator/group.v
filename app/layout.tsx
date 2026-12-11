import type { Metadata, Viewport } from "next";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Osama Group — مكتب السوشيال ميديا",
    template: "%s · Osama Group",
  },
  description:
    "فريق سوشيال ميديا متكامل بالذكاء الاصطناعي: استراتيجية، خطة، تصميمات، فيديوهات ومراجعة.",
  applicationName: "Osama Group Marketing Solutions",
  icons: {
    icon: [
      { url: "/brand/osama-group-icon.png", type: "image/png", sizes: "256x256" },
      { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
    ],
    apple: [
      { url: "/brand/osama-group-icon.png", sizes: "256x256", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0B0B0D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className="min-h-dvh bg-canvas font-sans text-white antialiased">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}

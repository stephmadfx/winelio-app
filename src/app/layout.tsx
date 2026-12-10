import type { Metadata, Viewport } from "next";
import { createElement } from "react";
import { Montserrat, Geist, Poppins } from "next/font/google";
import "./globals.css";
import { KeyboardScrollProvider } from "@/components/KeyboardScrollProvider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";
import { cn } from "@/lib/utils";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-poppins",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Winelio - Recommandez. Gagnez.",
  description:
    "Plateforme de recommandations professionnelles avec réseau de parrainage.",
  manifest: "/manifest.webmanifest",
  icons: {
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "Winelio",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={cn("font-sans", geist.variable, poppins.variable)} suppressHydrationWarning>
      <body className={`${montserrat.variable} font-sans antialiased`} suppressHydrationWarning>
        {createElement(
          "winelio-root",
          { style: { display: "contents" } },
          <ThemeProvider>
            <KeyboardScrollProvider />
            {children}
            <CookieConsentBanner />
            <Toaster richColors position="top-right" />
          </ThemeProvider>,
        )}
      </body>
    </html>
  );
}

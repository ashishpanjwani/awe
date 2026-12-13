import type { Metadata, Viewport } from "next";
import {
  Barlow_Condensed, Big_Shoulders, DM_Serif_Display, IBM_Plex_Mono, JetBrains_Mono, Newsreader, Source_Sans_3,
} from "next/font/google";
import "./globals.css";
import { AtlasAudioSync } from "@/components/AtlasAudioSync";
import { AuthProvider } from "@/lib/auth";
import { SheetProvider } from "@/components/sheets";
import { ToastProvider } from "@/components/toast";
import { siteUrl } from "@/lib/site";

// next/font has no fallback metrics for Big Shoulders; without this it warns on every build.
const display = Big_Shoulders({ subsets: ["latin"], weight: ["900"], variable: "--font-display", adjustFontFallback: false });
const condensed = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-condensed" });
const serif = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-serif" });
const dmserif = DM_Serif_Display({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-dmserif" });
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-mono" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-jbmono" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Awe – Let the world surprise you", template: "%s · Awe" },
  description:
    "One true, little-known story about the world, every day. Places, traditions, foods, sounds and people you probably haven't heard of.",
  openGraph: { siteName: "Awe", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#F6F1E9",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fonts = [display, condensed, serif, dmserif, sans, mono, jbmono].map((f) => f.variable).join(" ");
  return (
    <html lang="en" className={fonts}>
      <body>
        <AuthProvider>
          <AtlasAudioSync />
          <ToastProvider>
            <SheetProvider>{children}</SheetProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
  Uncial_Antiqua,
} from "next/font/google";
import "./globals.css";
import "./emberglass.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
});

const uncial = Uncial_Antiqua({
  variable: "--font-elven",
  subsets: ["latin"],
  weight: ["400"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "EMBERGLASS — Dark Fantasy, Mystery & Romantasy Library",
  description:
    "Interactive 3D dark-fantasy library, Alchemist's Discovery Crucible, and personalized release tracker for fantasy, dragons, mystery, cozy reads, and dark romantasy.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`dark ${cormorant.variable} ${uncial.variable} ${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
      style={{ colorScheme: "dark" }}
    >
      <body className="min-h-full flex flex-col bg-[#070709] text-[#ece3d2] selection:bg-amber-800/35 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Instrument_Serif,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Syne,
} from "next/font/google";
import {
  getCachedCategories,
  getCachedPublishedSlugs,
} from "@/lib/repositories";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

const displayFont = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-display",
});

const avantFont = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-avant",
});

const sansFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "KROMA — Issue 04 / Avant-Garde Cross-Media Archive",
  description:
    "An independent experimental art publication and digital cultural archive indexing anime, manga, cinema, television, video games, literature, and recorded sound.",
};

async function LayoutNavbar() {
  const [categories, catalogSlugs] = await Promise.all([
    getCachedCategories(),
    getCachedPublishedSlugs(),
  ]);
  return <Navbar categories={categories} catalogSlugs={catalogSlugs} />;
}

async function LayoutFooter() {
  const categories = await getCachedCategories();
  return <Footer categories={categories} />;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${displayFont.variable} ${avantFont.variable} ${sansFont.variable} ${monoFont.variable}`}
    >
      <body className="paper-grain min-h-screen bg-[#F3EDE2] font-sans text-[#121110] antialiased selection:bg-[#153EE8] selection:text-[#FAF7F0]">
        <Suspense fallback={<Navbar categories={[]} catalogSlugs={[]} />}>
          <LayoutNavbar />
        </Suspense>
        <main className="min-h-[calc(100vh-5rem)]">{children}</main>
        <Suspense fallback={<Footer categories={[]} />}>
          <LayoutFooter />
        </Suspense>
      </body>
    </html>
  );
}

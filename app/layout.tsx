import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "WordMore",
  description:
    "WordMore is a playful Wordle companion. Explore daily word clues, scratch to reveal hints, find reference images, and take another chance at guessing the word.",
  applicationName: "WordMore",
  openGraph: {
    title: "WordMore",
    description:
      "A playful Wordle companion with daily clues, scratch reveals, reference images, and an extra guessing chance.",
    type: "website",
    siteName: "WordMore",
  },
  twitter: {
    card: "summary",
    title: "WordMore",
    description:
      "A playful Wordle companion with daily clues, scratch reveals, reference images, and an extra guessing chance.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("font-sans dark", geist.variable)} suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

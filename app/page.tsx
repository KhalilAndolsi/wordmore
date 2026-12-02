import { cn } from "cn";
import OptionWheelClient from "../components/OptionWheelClient";
import SiteHeader from "../components/SiteHeader";
import { Shrikhand } from "next/font/google";

const shrikhand = Shrikhand({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-sans",
});

export default function Home() {
  return (
    <>
      <div className="flex min-h-screen items-center justify-center px-6 text-center lg:hidden">
        <div
          role="alert"
          className="max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-md"
        >
          <p className="text-xs font-medium tracking-[0.3em] text-white/40 uppercase">
            WordMore
          </p>
          <h1 className="mt-4 text-3xl font-extrabold text-white">
            Large screen required
          </h1>
          <p className="mt-4 font-sans text-sm leading-relaxed text-white/60">
            This app is designed for PC and large screens. Please open it on a
            larger display for the best experience.
          </p>
        </div>
      </div>

      <div className="hidden lg:block">
        <SiteHeader brandClassName={shrikhand.className} />
        <main className={cn("h-screen relative", shrikhand.className)}>
          <OptionWheelClient />
        </main>
        <footer className="fixed inset-x-0 bottom-0 z-40 px-6 py-4 sm:px-28 sm:py-6">
          <div className="flex flex-col items-center justify-between gap-2 text-sm text-muted-foreground sm:flex-row sm:gap-3">
            <p>© 2026 WordMore. All rights reserved.</p>
            <p>
              Made by{" "}
              <a
                href="https://github.com/KhalilAndolsi"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium hover:text-foreground underline decoration-border underline-offset-4 transition-colors"
              >
                Khalil Andolsi
              </a>
            </p>
          </div>
        </footer>
      </div>
    </>
  );
}

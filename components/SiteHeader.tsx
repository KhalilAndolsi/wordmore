"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { cn } from "@/lib/utils";
import MetaBalls from "./MetaBalls";

type Phase = "intro" | "moving" | "done";

const BRAND = "WordMore";
const FLIGHT_SECONDS = 1;
const FIELD_SECONDS = 1;

export default function SiteHeader({
  brandClassName,
}: {
  brandClassName: string;
}) {
  const backdropRef = useRef<HTMLSpanElement>(null);
  const sourceLogoRef = useRef<HTMLSpanElement>(null);
  const targetLogoRef = useRef<HTMLHeadingElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const [phase, setPhase] = useState<Phase>("intro");

  // Keep the page still while the intro covers it.
  useEffect(() => {
    if (phase !== "intro") return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [phase]);

  // Stop any running animation if the component unmounts mid-flight.
  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
    };
  }, []);

  const reveal = useCallback(() => {
    if (phase !== "intro") return;

    const backdrop = backdropRef.current;
    const source = sourceLogoRef.current;
    const target = targetLogoRef.current;

    if (!backdrop || !source || !target) {
      setPhase("done");
      return;
    }

    // Measure both logo positions, then animate the big centered logo onto
    // the header logo so it looks like one element travelling across the page.
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const scale = to.width / from.width;

    setPhase("moving");

    gsap.set(source, { transformOrigin: "top left", x: 0, y: 0, scale: 1 });
    gsap.set(backdrop, { opacity: 1 });

    timelineRef.current = gsap
      .timeline({
        onComplete: () => setPhase("done"),
      })
      .to(
        backdrop,
        {
          opacity: 0,
          duration: FIELD_SECONDS,
          ease: "power2.inOut",
        },
        0,
      )
      .to(
        source,
        {
          x: to.left - from.left,
          y: to.top - from.top,
          scale,
          duration: FLIGHT_SECONDS,
          ease: "power3.inOut",
        },
        0,
      );
  }, [phase]);

  return (
    <>
      {phase !== "done" && (
        <button
          type="button"
          onClick={reveal}
          aria-label="Enter WordMore"
          className={cn(
            "fixed inset-0 z-100 flex cursor-pointer items-center justify-center",
            phase === "moving" && "pointer-events-none",
          )}
        >
          <span
            ref={backdropRef}
            aria-hidden
            className="absolute inset-0 bg-black will-change-[opacity]"
          >
            <MetaBalls
              color="#ffffff"
              cursorBallColor="#ffffff"
              variant="contour"
              motion="drift"
              ballCount={10}
              animationSize={18}
              gooeyness={0.5}
              stretch={0.5}
              wobble={0.5}
              enableTransparency
              speed={0.3}
              clumpFactor={1}
              cursorBallSize={3}
              hoverSmoothness={0.1}
              stickiness={0.5}
              lineWidth={1}
              rings={5}
              enableMouseInteraction
              clickBurst
              intro
            />
          </span>
          <span
            ref={sourceLogoRef}
            className={cn(
              "absolute z-10 select-none text-[clamp(2.75rem,12vw,7rem)] leading-none font-extrabold",
              brandClassName,
            )}
          >
            {BRAND}
          </span>
        </button>
      )}

      <header className="fixed z-50 flex w-full items-center justify-end px-6 py-6 sm:px-28 sm:py-10">
        <h1
          ref={targetLogoRef}
          className={cn(
            "text-4xl leading-none font-extrabold",
            phase === "done" ? "opacity-100" : "opacity-0",
            brandClassName,
          )}
        >
          {BRAND}
        </h1>
      </header>
    </>
  );
}

'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import ScratchCard, {
  Brushes,
  Covers,
  type ScratchCardRef,
} from 'react-scratchcard-v2';

// Dark gradient cover drawn on the canvas until the card is scratched open.
function buildCover(width: number, height: number) {
  const y = height / 2;
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2c2c35"/>
      <stop offset="1" stop-color="#131318"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)"/>
  <g fill="#9b9ba8">
    <circle cx="26" cy="${y}" r="2"/>
    <circle cx="36" cy="${y}" r="2" opacity="0.6"/>
    <circle cx="46" cy="${y}" r="2" opacity="0.35"/>
    <circle cx="${width - 46}" cy="${y}" r="2" opacity="0.35"/>
    <circle cx="${width - 36}" cy="${y}" r="2" opacity="0.6"/>
    <circle cx="${width - 26}" cy="${y}" r="2"/>
  </g>
  <text
    x="50%"
    y="${y}"
    fill="#b9b9c6"
    font-family="system-ui, -apple-system, 'Segoe UI', sans-serif"
    font-size="11"
    font-weight="500"
    letter-spacing="3.5"
    text-anchor="middle"
    dominant-baseline="central"
  >SCRATCH TO REVEAL</text>
</svg>`;

  return Covers.image(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
}

type Props = {
  /** Fixed width in pixels. When omitted, fills the parent width. */
  width?: number;
  height: number;
  /** Describes what scratching reveals, for screen readers. */
  label: string;
  /** Already revealed during this session: skip the cover. */
  revealed: boolean;
  onRevealed: () => void;
  children: ReactNode;
};

export default function ScratchReveal({
  width,
  height,
  label,
  revealed,
  onRevealed,
  children,
}: Props) {
  const cardRef = useRef<ScratchCardRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  useEffect(() => {
    if (width !== undefined) return;

    const element = containerRef.current;
    if (!element) return;

    const update = () => {
      const next = Math.floor(element.getBoundingClientRect().width);
      if (next > 0) setMeasuredWidth((current) => (current === next ? current : next));
    };

    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [width]);

  const resolvedWidth = width ?? measuredWidth;

  const cover = useMemo(
    () => (resolvedWidth > 0 ? buildCover(resolvedWidth, height) : null),
    [resolvedWidth, height],
  );

  // Coming back to a card that was already scratched open reveals it instantly.
  useEffect(() => {
    if (!ready || !revealed) return;
    cardRef.current?.revealAll();
  }, [ready, revealed]);

  if (failed) {
    return (
      <div
        ref={containerRef}
        className={width === undefined ? 'w-full' : undefined}
        style={{ width: width ?? undefined, height }}
        aria-label={label}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={width === undefined ? 'w-full' : undefined}
      style={{ width: width ?? undefined, height }}
    >
      {resolvedWidth > 0 && cover && (
        <ScratchCard
          key={resolvedWidth}
          ref={cardRef}
          width={resolvedWidth}
          height={height}
          cover={cover}
          brush={Brushes.circle(26)}
          finishPercent={45}
          lockOnComplete={false}
          ariaLabel={label}
          canvasProps={{
            className: 'cursor-grab active:cursor-grabbing',
            style: { borderRadius: 16 },
          }}
          onReady={() => setReady(true)}
          onError={() => setFailed(true)}
          onComplete={() => {
            cardRef.current?.revealAll({ duration: 350 });
            onRevealed();
          }}
        >
          {children}
        </ScratchCard>
      )}
    </div>
  );
}

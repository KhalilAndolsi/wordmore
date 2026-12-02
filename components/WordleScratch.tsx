'use client';

import ScratchReveal from '@/components/ScratchReveal';

const HEIGHT = 128;

type Props = {
  answer: 'Yes' | 'No';
  date: string;
  /** Already revealed during this session: skip the cover. */
  revealed: boolean;
  onRevealed: () => void;
};

export default function WordleScratch({
  answer,
  date,
  revealed,
  onRevealed,
}: Props) {
  return (
    <ScratchReveal
      height={HEIGHT}
      label={`Scratch to reveal the answer for ${date}`}
      revealed={revealed}
      onRevealed={onRevealed}
    >
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03]">
        <span
          className={`text-5xl leading-none tracking-[0.04em] ${
            answer === 'Yes' ? 'text-emerald-300' : 'text-white/70'
          }`}
        >
          {answer}
        </span>
      </div>
    </ScratchReveal>
  );
}

'use client';

import { useEffect, useState } from 'react';
import ScratchReveal from '@/components/ScratchReveal';

const HEIGHT = 180;

type ReferenceImage = {
  url: string;
  alt: string;
  pageURL: string;
};

// Results are tagged with the `word` and `attempt` they were fetched for, so
// stale responses (or cached values) can never be shown once the word or a
// retry has changed.
type ImageState =
  | { status: 'loading' }
  | {
      status: 'ready';
      word: string;
      attempt: number;
      image: ReferenceImage;
      /** Unique per fetch; busts any browser cache for the image file. */
      nonce: number;
    }
  | { status: 'error'; word: string; attempt: number; message: string };

type Props = {
  word: string;
  /** Already revealed during this session: skip the cover. */
  revealed: boolean;
  onRevealed: () => void;
};

// Monotonic counter so every freshly fetched image gets a brand-new URL.
let imageCacheBust = 0;

// Browsers cache image files by URL. Appending a unique query value forces a
// fresh download every time, so no stale cached reference image is re-used.
function withCacheBuster(url: string, nonce: number) {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}wmcb=${nonce}`;
}

export default function ReferenceReveal({ word, revealed, onRevealed }: Props) {
  const [state, setState] = useState<ImageState>({ status: 'loading' });
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/pixabay?q=${encodeURIComponent(word)}`, {
      // Never reuse a cached response: a changed word/date/settings change
      // must always fetch a fresh reference image.
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | {
              image?: { url?: unknown; alt?: unknown; pageURL?: unknown };
              error?: unknown;
            }
          | null;

        if (!response.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : 'Could not load a reference image.',
          );
        }

        const url = data?.image?.url;
        if (typeof url !== 'string' || !url) {
          throw new Error('The reference image was missing from the response.');
        }

        const image: ReferenceImage = {
          url,
          alt:
            typeof data?.image?.alt === 'string' && data.image.alt
              ? data.image.alt
              : `Reference photo for ${word}`,
          pageURL:
            typeof data?.image?.pageURL === 'string' && data.image.pageURL
              ? data.image.pageURL
              : 'https://pixabay.com/',
        };

        return image;
      })
      .then((image) => {
        setState({
          status: 'ready',
          word,
          attempt: retryToken,
          image,
          nonce: imageCacheBust++,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setState({
          status: 'error',
          word,
          attempt: retryToken,
          message:
            error instanceof Error
              ? error.message
              : 'Could not load a reference image.',
        });
      });

    return () => controller.abort();
  }, [word, retryToken]);

  // Only trust results produced for the current word + attempt; anything else
  // is treated as still loading. This resets the view whenever the word or a
  // retry changes, without an extra render pass.
  const current =
    state.status !== 'loading' &&
    state.word === word &&
    state.attempt === retryToken
      ? state
      : null;

  if (current?.status === 'error') {
    return (
      <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.04] p-4">
        <p className="font-sans text-xs leading-relaxed text-amber-200/80">
          {current.message}
        </p>
        <button
          type="button"
          onClick={() => setRetryToken((token) => token + 1)}
          className="mt-2 font-sans text-xs font-medium text-white/70 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  if (current?.status !== 'ready') {
    return (
      <div className="flex h-45 w-full items-center justify-center rounded-2xl border border-white/10 bg-black/25">
        <span className="font-sans text-xs text-white/35">
          Looking for a reference image…
        </span>
      </div>
    );
  }

  return (
    <div>
      <ScratchReveal
        height={HEIGHT}
        label={`Scratch to reveal a reference image for ${word}`}
        revealed={revealed}
        onRevealed={onRevealed}
      >
        <div className="h-full w-full overflow-hidden rounded-2xl border border-white/10 bg-black/30">
          {/* The image comes from Pixabay at runtime, so it cannot use next/image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`reference-image-${current.nonce}`}
            src={withCacheBuster(current.image.url, current.nonce)}
            alt={current.image.alt}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>
      </ScratchReveal>
    </div>
  );
}

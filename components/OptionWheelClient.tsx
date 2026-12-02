'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { gsap } from 'gsap';
import OptionWheel from '@/components/ui/OptionWheel';
import { DatePicker } from '@/components/ui/date-picker';
import WordleScratch from '@/components/WordleScratch';
import ReferenceReveal from '@/components/ReferenceReveal';
import OtherChanceGame from '@/components/OtherChanceGame';

type Tab = {
  label: string;
  kicker: string;
  title: string;
  description: string;
};

type WordleState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; solution: string }
  | { status: 'error'; message: string };

type WordleResult =
  | { date: string; status: 'ready'; solution: string }
  | { date: string; status: 'error'; message: string };

// Content for each card. Replace the placeholder copy with the real content
// for every tab as it becomes available.
const TABS: Tab[] = [
  {
    label: 'Settings',
    kicker: 'Preferences',
    title: 'Settings',
    description:
      'Enter your name and choose a date. Your name is saved on this device and unlocks the other options.',
  },
  {
    label: 'Repeated letter ?',
    kicker: 'Word finder',
    title: 'Repeated letter ?',
    description:
      'Does the selected day repeat a letter? Scratch the card to reveal the answer.',
  },
  {
    label: 'Has voile letters ?',
    kicker: 'Word finder',
    title: 'Has voile letters ?',
    description:
      'Does the selected day contain a vowel? Scratch the card to reveal the answer.',
  },
  {
    label: 'In my name ?',
    kicker: 'Word finder',
    title: 'In my name ?',
    description:
      'Does the selected day share a letter with your name? Scratch the card to reveal the answer.',
  },
  {
    label: 'Reference',
    kicker: 'Library',
    title: 'Reference',
    description:
      "See a picture of the selected day's word. Scratch the card to reveal the reference image.",
  },
  {
    label: 'Other chance',
    kicker: 'More',
    title: 'Other chance',
    description:
      'Type a 5-letter word and press Enter to see the Wordle colors. Use Backspace or Clear to try again.',
  },
];

const ITEMS = TABS.map((tab) => tab.label);

const STORAGE_KEY = 'wordmore:settings';

// Cards that reveal the selected day's Wordle answer.
const WORDLE_TABS = new Set([1, 2, 3]);
// Card that reveals a Pixabay image for the day's word.
const REFERENCE_TAB = 4;
// Card with the "Other chance" Wordle-like game.
const OTHER_CHANCE_TAB = 5;
const EMPTY_TABS: ReadonlySet<number> = new Set();

const HIDE_SECONDS = 0.2;
const SHOW_SECONDS = 0.5;
// Wait for the wheel to settle before swapping the card content back in.
const SETTLE_MS = 240;

function getTodayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

// Lowercase a-z only, with accents folded (José -> jose) so name matching
// works with letters that are typed with diacritics.
function lettersOnly(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

function ErrorNote({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-2xl border border-amber-300/20 bg-amber-300/4 p-4">
      <p className="font-sans text-xs leading-relaxed text-amber-200/80">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 font-sans text-xs font-medium text-white/70 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
      >
        Try again
      </button>
    </div>
  );
}

function CardLabel({ label, date }: { label: string; date: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <span className="font-sans text-[0.65rem] font-medium tracking-[0.28em] text-white/40 uppercase">
        {label}
      </span>
      <span className="font-sans text-[0.7rem] tabular-nums text-white/40">
        {date}
      </span>
    </div>
  );
}

export default function OptionWheelClient() {
  const [activeIndex, setActiveIndex] = useState(0);

  // Name/date are only read from localStorage after mount so the server-rendered
  // HTML stays deterministic (and today's date is computed on the client).
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [saved, setSaved] = useState<{ name: string; date: string } | null>(null);
  const hasName = Boolean(saved?.name);
  const isSaved = Boolean(saved && name.trim() === saved.name && date === saved.date);

  const savedDate = saved?.date ?? '';

  const [wordleResult, setWordleResult] = useState<WordleResult | null>(null);
  // Which answers have been scratched open, tagged with the date they belong to
  // so changing the date starts fresh without an extra effect.
  const [revealed, setRevealed] = useState<{ date: string; tabs: Set<number> }>({
    date: '',
    tabs: new Set(),
  });
  const [retryToken, setRetryToken] = useState(0);
  // Bumped on every save so all data + images re-fetch whenever the data in
  // settings changes, even if the saved values are identical or date is same.
  const [settingsVersion, setSettingsVersion] = useState(0);

  const revealedTabs = revealed.date === savedDate ? revealed.tabs : EMPTY_TABS;

  // A result only applies to the date it was fetched for; anything else is
  // still loading, which avoids a separate "loading" state update.
  const wordle: WordleState =
    !savedDate
      ? { status: 'idle' }
      : wordleResult && wordleResult.date === savedDate
        ? wordleResult
        : { status: 'loading' };

  const cardRef = useRef<HTMLDivElement>(null);
  const displayedRef = useRef(0);
  const latestRef = useRef(0);
  const hasChangedRef = useRef(false);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let stored: { name?: unknown; date?: unknown } | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {
      stored = null;
    }

    const storedName = typeof stored?.name === 'string' ? stored.name.trim() : '';
    const storedDate =
      typeof stored?.date === 'string' && stored.date ? stored.date : getTodayISO();

    // Read persisted settings once after mount so the server and client
    // initial markup match (localStorage is unavailable during prerender).
    /* eslint-disable react-hooks/set-state-in-effect */
    setName(storedName);
    setDate(storedDate);

    if (storedName) setSaved({ name: storedName, date: storedDate });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Load the Wordle answer for the saved date. The NYT endpoint is proxied
  // through our own route handler so the browser isn't blocked by CORS.
  useEffect(() => {
    if (!savedDate) return;

    const controller = new AbortController();

    fetch(`/api/wordle?date=${encodeURIComponent(savedDate)}`, {
      // Never reuse a cached response: changing date/settings must re-fetch.
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | { solution?: unknown; error?: unknown }
          | null;

        if (!response.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : 'Could not load the Wordle answer.',
          );
        }

        if (typeof data?.solution !== 'string' || !data.solution) {
          throw new Error('The Wordle answer was missing from the response.');
        }

        setWordleResult({
          date: savedDate,
          status: 'ready',
          solution: data.solution,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setWordleResult({
          date: savedDate,
          status: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Could not load the Wordle answer.',
        });
      });

    return () => controller.abort();
  }, [savedDate, retryToken, settingsVersion]);

  const wordleDateLabel = useMemo(() => {
    if (!savedDate) return '';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${savedDate}T00:00:00Z`));
  }, [savedDate]);

  const markRevealed = useCallback(
    (index: number) => {
      setRevealed((previous) => {
        const tabs =
          previous.date === savedDate ? previous.tabs : new Set<number>();
        if (tabs.has(index)) return previous;
        const next = new Set(tabs);
        next.add(index);
        return { date: savedDate, tabs: next };
      });
    },
    [savedDate],
  );

  const wordleAnswer = wordle.status === 'ready' ? wordle.solution : '';

  // Yes/No answers for the three question tabs (indices 1-3), derived from the
  // answer and the saved name.
  const verdicts = useMemo(() => {
    if (!wordleAnswer) return null;

    const letters = lettersOnly(wordleAnswer);
    const seen = new Set<string>();
    let hasRepeat = false;
    for (const letter of letters) {
      if (seen.has(letter)) {
        hasRepeat = true;
        break;
      }
      seen.add(letter);
    }

    const hasVowel = /[aeiou]/.test(letters);
    const nameLetters = new Set(lettersOnly(saved?.name ?? ''));
    const inName = [...new Set(letters)].some((letter) =>
      nameLetters.has(letter),
    );

    return { repeat: hasRepeat, vowel: hasVowel, name: inName };
  }, [wordleAnswer, saved?.name]);

  const activeVerdict =
    activeIndex === 1
      ? verdicts?.repeat
      : activeIndex === 2
        ? verdicts?.vowel
        : activeIndex === 3
          ? verdicts?.name
          : undefined;

  const handleSave = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = name.trim();
      if (!trimmed) return;

      const profile = { name: trimmed, date: date || getTodayISO() };

      setName(trimmed);
      setDate(profile.date);
      setSaved(profile);
      // Re-trigger everything keyed on settings and start scratch-cards fresh.
      setSettingsVersion((version) => version + 1);
      setRevealed({ date: '', tabs: new Set<number>() });

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      } catch {
        // Storage can be unavailable (private mode, quota); keep the session unlocked.
      }
    },
    [name, date],
  );

  // New card content has been committed to the DOM: fade it back in.
  useEffect(() => {
    if (!hasChangedRef.current) return;
    const card = cardRef.current;
    if (!card) return;

    tweenRef.current?.kill();
    tweenRef.current = gsap.fromTo(
      card,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: SHOW_SECONDS, ease: 'power2.out' },
    );
  }, [activeIndex]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      tweenRef.current?.kill();
    },
    [],
  );

  const revealCard = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    tweenRef.current?.kill();
    tweenRef.current = gsap.to(card, {
      opacity: 1,
      y: 0,
      duration: SHOW_SECONDS,
      ease: 'power2.out',
    });
  }, []);

  const handleChange = useCallback(
    (index: number) => {
      latestRef.current = index;
      const card = cardRef.current;

      // Wheel moved back to the tab that is already displayed: restore it.
      if (index === displayedRef.current) {
        if (timerRef.current) clearTimeout(timerRef.current);
        revealCard();
        return;
      }

      if (card) {
        tweenRef.current?.kill();
        tweenRef.current = gsap.to(card, {
          opacity: 0,
          y: 12,
          duration: HIDE_SECONDS,
          ease: 'power2.out',
        });
      }

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const next = latestRef.current;

        if (next === displayedRef.current) {
          revealCard();
          return;
        }

        hasChangedRef.current = true;
        displayedRef.current = next;
        setActiveIndex(next);
      }, SETTLE_MS);
    },
    [revealCard],
  );

  const active = TABS[activeIndex] ?? TABS[0];

  return (
    <>
      <aside
        aria-live="polite"
        className="pointer-events-none absolute top-1/2 right-10 z-20 hidden w-140 -translate-y-1/2 lg:block 2xl:right-28"
      >
        <div
          ref={cardRef}
          className="rounded-3xl border border-white/10 bg-white/4 p-8 shadow-2xl backdrop-blur-md"
        >
          <p className="font-sans text-[0.65rem] font-medium tracking-[0.35em] text-white/40 uppercase">
            {active.kicker}
          </p>
          <h2 className="mt-4 text-4xl leading-none font-extrabold">{active.title}</h2>
          <p className="mt-4 font-sans text-sm leading-relaxed text-white/60">
            {active.description}
          </p>

          {WORDLE_TABS.has(activeIndex) && (
            <div className="pointer-events-auto mt-6">
              <CardLabel label="Scratch to reveal" date={wordleDateLabel} />

              {wordle.status === 'ready' && activeVerdict !== undefined ? (
                <WordleScratch
                  key={`${savedDate}-${activeIndex}-${settingsVersion}`}
                  answer={activeVerdict ? 'Yes' : 'No'}
                  date={savedDate}
                  revealed={revealedTabs.has(activeIndex)}
                  onRevealed={() => markRevealed(activeIndex)}
                />
              ) : wordle.status === 'error' ? (
                <ErrorNote
                  message={wordle.message}
                  onRetry={() => {
                    setWordleResult(null);
                    setRetryToken((token) => token + 1);
                  }}
                />
              ) : (
                <div className="flex h-32 w-full items-center justify-center rounded-2xl border border-white/10 bg-black/25">
                  <span className="font-sans text-xs text-white/35">
                    {savedDate
                      ? 'Loading the answer…'
                      : 'Save your settings to load the answer.'}
                  </span>
                </div>
              )}
            </div>
          )}

          {activeIndex === REFERENCE_TAB && (
            <div className="pointer-events-auto mt-6">
              <CardLabel label="Reference image" date={wordleDateLabel} />

              {wordle.status === 'ready' ? (
                <ReferenceReveal
                  key={`reference-${savedDate}-${settingsVersion}`}
                  word={wordle.solution}
                  revealed={revealedTabs.has(REFERENCE_TAB)}
                  onRevealed={() => markRevealed(REFERENCE_TAB)}
                />
              ) : wordle.status === 'error' ? (
                <ErrorNote
                  message={wordle.message}
                  onRetry={() => {
                    setWordleResult(null);
                    setRetryToken((token) => token + 1);
                  }}
                />
              ) : (
                <div className="flex h-45 w-full items-center justify-center rounded-2xl border border-white/10 bg-black/25">
                  <span className="font-sans text-xs text-white/35">
                    {savedDate
                      ? 'Loading the reference image…'
                      : 'Save your settings to load the reference image.'}
                  </span>
                </div>
              )}
            </div>
          )}

          {activeIndex === OTHER_CHANCE_TAB && (
            <div className="pointer-events-auto mt-6">
              <CardLabel label="Other chance" date={wordleDateLabel} />

              {wordle.status === 'ready' ? (
                <OtherChanceGame
                  key={`other-chance-${savedDate}-${settingsVersion}`}
                  solution={wordle.solution}
                  date={savedDate}
                  onRevealed={() => markRevealed(OTHER_CHANCE_TAB)}
                />
              ) : wordle.status === 'error' ? (
                <ErrorNote
                  message={wordle.message}
                  onRetry={() => {
                    setWordleResult(null);
                    setRetryToken((token) => token + 1);
                  }}
                />
              ) : (
                <div className="flex h-45 w-full items-center justify-center rounded-2xl border border-white/10 bg-black/25">
                  <span className="font-sans text-xs text-white/35">
                    {savedDate
                      ? 'Loading the game…'
                      : 'Save your settings to play.'}
                  </span>
                </div>
              )}
            </div>
          )}

          {activeIndex === 0 && (
            <form
              onSubmit={handleSave}
              className="pointer-events-auto mt-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="player-name"
                  className="mb-2 block font-sans text-xs font-medium tracking-[0.08em] text-white/50 uppercase"
                >
                  Your name
                </label>
                <input
                  id="player-name"
                  type="text"
                  name="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Type your name"
                  autoComplete="name"
                  maxLength={40}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 font-sans text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-white/30 focus:ring-2 focus:ring-white/10"
                />
              </div>

              <div>
                <label
                  htmlFor="player-date"
                  className="mb-2 block font-sans text-xs font-medium tracking-[0.08em] text-white/50 uppercase"
                >
                  Date
                </label>
                <DatePicker id="player-date" value={date} onChange={setDate} />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="rounded-full bg-white px-5 py-2 font-sans text-sm font-semibold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Save
                </button>

                {isSaved ? (
                  <span className="font-sans text-xs text-emerald-300/80">Saved</span>
                ) : !hasName ? (
                  <span className="font-sans text-xs text-amber-300/80">
                    Enter your name to unlock the wheel
                  </span>
                ) : null}
              </div>
            </form>
          )}
        </div>
      </aside>

      <OptionWheel
        items={ITEMS}
        defaultSelected={0}
        textColor="#a6a6a6"
        activeColor="#ffffff"
        side="left"
        fontSize={3}
        spacing={3}
        curve={1}
        tilt={6}
        blur={2}
        fade={0.25}
        smoothing={200}
        inset={80}
        loop={false}
        draggable={false}
        disabled={!hasName}
        soundUrl="/assets/audio/soft-click.mp3"
        soundVolume={0.5}
        className="absolute!"
        onChange={handleChange}
      />
    </>
  );
}

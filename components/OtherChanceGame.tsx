'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { five_char_words } from '@/lib/word_list';

const WORD_LENGTH = 5;

type TileState = 'empty' | 'correct' | 'present' | 'absent';

interface Props {
  solution: string;
  date: string;
  onRevealed: () => void;
}

interface StoredGame {
  solution: string;
  letters: string[];
  states: TileState[];
  submitted: boolean;
}

function computeStates(guess: string, solution: string): TileState[] {
  const sol = solution.toLowerCase();
  const g = guess.toLowerCase();
  const result: TileState[] = Array(WORD_LENGTH).fill('absent');
  const solCounts: Record<string, number> = {};

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (g[i] === sol[i]) {
      result[i] = 'correct';
    } else {
      solCounts[sol[i]] = (solCounts[sol[i]] || 0) + 1;
    }
  }

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === 'absent' && solCounts[g[i]] > 0) {
      result[i] = 'present';
      solCounts[g[i]]--;
    }
  }

  return result;
}

function emptyLetters() {
  return Array(WORD_LENGTH).fill('') as string[];
}

function emptyStates() {
  return Array(WORD_LENGTH).fill('empty') as TileState[];
}

function readStoredGame(storageKey: string, solution: string): StoredGame | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGame>;
    if (
      parsed.solution === solution &&
      Array.isArray(parsed.letters) &&
      parsed.letters.length === WORD_LENGTH &&
      Array.isArray(parsed.states) &&
      parsed.states.length === WORD_LENGTH &&
      typeof parsed.submitted === 'boolean'
    ) {
      return {
        solution,
        letters: parsed.letters as string[],
        states: parsed.states as TileState[],
        submitted: parsed.submitted,
      };
    }
  } catch {
    // ignore invalid storage
  }
  return null;
}

function tileClass(state: TileState, filled: boolean) {
  const base =
    'flex h-12 w-12 items-center justify-center rounded-lg border-2 font-bold text-lg uppercase transition-colors select-none sm:h-14 sm:w-14 sm:text-xl';
  if (state === 'correct') {
    return `${base} border-emerald-500 bg-emerald-500 text-white`;
  }
  if (state === 'present') {
    return `${base} border-amber-500 bg-amber-500 text-white`;
  }
  if (state === 'absent') {
    return `${base} border-zinc-600 bg-zinc-700 text-white`;
  }
  if (filled) {
    return `${base} border-white/35 bg-white/10 text-white`;
  }
  return `${base} border-white/20 bg-white/5 text-white/40`;
}

export default function OtherChanceGame({ solution, date, onRevealed }: Props) {
  const storageKey = `wordmore:other-chance:${date}`;
  const validWords = useMemo(() => new Set(five_char_words), []);

  const [letters, setLetters] = useState<string[]>(
    () => readStoredGame(storageKey, solution)?.letters ?? emptyLetters(),
  );
  const [states, setStates] = useState<TileState[]>(
    () => readStoredGame(storageKey, solution)?.states ?? emptyStates(),
  );
  const [submitted, setSubmitted] = useState(
    () => readStoredGame(storageKey, solution)?.submitted ?? false,
  );
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ solution, letters, states, submitted } satisfies StoredGame),
      );
    } catch {
      // ignore quota/private mode
    }
  }, [storageKey, solution, letters, states, submitted]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        setError(null);
        setSubmitted(false);
        setStates(emptyStates());
        setLetters((prev) => {
          const next = [...prev];
          for (let i = WORD_LENGTH - 1; i >= 0; i--) {
            if (next[i] !== '') {
              next[i] = '';
              break;
            }
          }
          return next;
        });
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (letters.some((l) => l === '')) return;
        const guess = letters.join('').toLowerCase();
        if (!validWords.has(guess)) {
          setError('Not in word list');
          return;
        }
        const result = computeStates(guess, solution);
        setStates(result);
        setSubmitted(true);
        setError(null);
        onRevealed();
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        setError(null);
        setSubmitted(false);
        setStates(emptyStates());
        setLetters((prev) => {
          const next = [...prev];
          const idx = next.findIndex((x) => x === '');
          if (idx !== -1) next[idx] = e.key.toUpperCase();
          return next;
        });
      }
    },
    [letters, solution, onRevealed, validWords],
  );

  const handleClear = useCallback(() => {
    setLetters(emptyLetters());
    setStates(emptyStates());
    setSubmitted(false);
    setError(null);
    inputRef.current?.focus();
  }, []);

  return (
    <div className="space-y-4" onClick={focusInput}>
      <div
        className="flex items-center justify-center gap-2"
        role="group"
        aria-label="Wordle guess"
      >
        {letters.map((letter, idx) => (
          <div
            key={idx}
            className={tileClass(submitted ? states[idx] : 'empty', letter !== '')}
          >
            {letter}
          </div>
        ))}
      </div>

      {error && (
        <p className="text-center font-sans text-xs text-amber-300/90">{error}</p>
      )}

      <div className="flex justify-center">
        <button
          type="button"
          onClick={handleClear}
          className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-sans text-xs text-white/70 transition-colors hover:bg-white/20"
        >
          Clear
        </button>
      </div>

      <input
        ref={inputRef}
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        onKeyDown={handleKeyDown}
        className="fixed top-0 left-0 h-0 w-0 opacity-0"
        aria-label="Type a 5-letter word"
      />
    </div>
  );
}

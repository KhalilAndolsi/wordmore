'use client';

import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

// Stored dates are ISO calendar days (YYYY-MM-DD). Build the Date at local noon
// so daylight-saving shifts can never move it to the previous/next day.
function isoToDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);

  return Number.isNaN(date.getTime()) ? undefined : date;
}

function dateToISO(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

type DatePickerProps = {
  id?: string;
  /** ISO calendar day (YYYY-MM-DD). */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pick a date',
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const date = isoToDate(value);

  // Opening the popover should land the keyboard on the chosen day, not on the
  // month navigation arrows that come first in the calendar markup.
  const focusSelectedDay = () =>
    contentRef.current?.querySelector<HTMLElement>(
      'button[data-selected-single="true"]',
    ) ??
    contentRef.current?.querySelector<HTMLElement>('button[data-day]') ??
    null;

  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    queueMicrotask(() => setToday(d));
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            data-empty={!date}
            className={cn(
              'h-auto w-full justify-start gap-2 rounded-xl border-white/10 bg-black/30 px-4 py-2.5 font-sans text-sm font-normal text-white hover:bg-black/40 aria-expanded:bg-black/40 dark:border-white/10 dark:bg-black/30 dark:hover:bg-black/40 data-[empty=true]:text-white/40',
              className,
            )}
          />
        }
      >
        <CalendarIcon className="size-4 text-white/40" />
        {date ? format(date, 'PPP') : <span>{placeholder}</span>}
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-auto p-0"
        initialFocus={focusSelectedDay}
      >
        <div ref={contentRef}>
          <Calendar
            mode="single"
            selected={date}
            disabled={today ? { after: today } : undefined}
            onSelect={(next) => {
              if (!next) return;
              const nextDay = new Date(next);
              nextDay.setHours(0, 0, 0, 0);
              if (today && nextDay > today) return;
              onChange(dateToISO(next));
              setOpen(false);
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

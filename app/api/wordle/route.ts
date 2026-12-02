import type { NextRequest } from 'next/server';

const WORDLE_API = 'https://www.nytimes.com/svc/wordle/v2';

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get('date') ?? '';

  if (!isValidDate(date)) {
    return Response.json(
      { error: 'Choose a valid date in YYYY-MM-DD format.' },
      { status: 400 },
    );
  }

  let response: Response;

  try {
    // Never reuse a cached upstream response: a changed date/settings must
    // always fetch fresh data.
    response = await fetch(`${WORDLE_API}/${date}.json`, {
      cache: 'no-store',
    });
  } catch {
    return Response.json(
      { error: 'Could not reach the Wordle service. Try again in a moment.' },
      { status: 502 },
    );
  }

  if (response.status === 404) {
    return Response.json(
      { error: 'No Wordle is published for that date.' },
      { status: 404 },
    );
  }

  if (!response.ok) {
    return Response.json(
      { error: 'The Wordle service did not return an answer.' },
      { status: 502 },
    );
  }

  const data: unknown = await response.json();
  const solution = (data as { solution?: unknown })?.solution;

  if (typeof solution !== 'string' || !solution) {
    return Response.json(
      { error: 'The Wordle answer was missing from the response.' },
      { status: 502 },
    );
  }

  return Response.json(
    { date, solution },
    // Do not let browsers or CDNs cache this response; always return fresh data.
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        Pragma: 'no-cache',
        Expires: '0',
      },
    },
  );
}

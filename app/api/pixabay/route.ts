import type { NextRequest } from 'next/server';

const PIXABAY_API = 'https://pixabay.com/api/';

// The API key can be overridden with PIXABAY_API_KEY in the environment.
const API_KEY =
  process.env.PIXABAY_API_KEY ?? '39867566-b89ccc92a1c73950237f701ad';

type PixabayHit = {
  webformatURL?: unknown;
  webformatWidth?: unknown;
  webformatHeight?: unknown;
  tags?: unknown;
  pageURL?: unknown;
};

function firstTag(tags: unknown) {
  if (typeof tags !== 'string' || !tags) return '';
  return tags.split(',')[0]?.trim() ?? '';
}

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') ?? '').trim();

  if (!/^[\p{L}][\p{L}\s-]{0,39}$/u.test(query)) {
    return Response.json(
      { error: 'Choose a word to look up.' },
      { status: 400 },
    );
  }

  const url = new URL(PIXABAY_API);
  url.searchParams.set('key', API_KEY);
  url.searchParams.set('q', query);
  url.searchParams.set('image_type', 'photo');
  url.searchParams.set('per_page', '5');
  url.searchParams.set('safesearch', 'true');

  let response: Response;

  try {
    // Never reuse a cached Pixabay response: every lookup must hit the
    // upstream API fresh so a changed word/date/settings yields new data.
    response = await fetch(url, { cache: 'no-store' });
  } catch {
    return Response.json(
      { error: 'Could not reach the image service. Try again in a moment.' },
      { status: 502 },
    );
  }

  if (!response.ok) {
    return Response.json(
      { error: 'The image service did not return a result.' },
      { status: 502 },
    );
  }

  const data: unknown = await response.json();
  const hits = (data as { hits?: unknown })?.hits;
  const hit = Array.isArray(hits)
    ? (hits[Math.floor(Math.random() * hits.length)] as PixabayHit | undefined)
    : undefined;

  if (typeof hit?.webformatURL !== 'string' || !hit.webformatURL) {
    return Response.json(
      { error: 'No reference image was found for that word.' },
      { status: 404 },
    );
  }

  const tag = firstTag(hit.tags);

  return Response.json(
    {
      query,
      image: {
        url: hit.webformatURL,
        width:
          typeof hit.webformatWidth === 'number' ? hit.webformatWidth : 0,
        height:
          typeof hit.webformatHeight === 'number' ? hit.webformatHeight : 0,
        alt: tag ? `Reference photo: ${tag}` : `Reference photo for ${query}`,
        pageURL: typeof hit.pageURL === 'string' ? hit.pageURL : '',
      },
    },
    // Do not let browsers or CDNs cache this response; remove image caching.
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        Pragma: 'no-cache',
        Expires: '0',
      },
    },
  );
}

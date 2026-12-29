const COUNTS_KEY = 'counts';
const SLUG_REGEX = /^[a-z0-9_-]{1,64}$/i;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}

async function readCounts(env) {
  const raw = await env.SCENEPACKS_COUNTS.get(COUNTS_KEY, 'json');
  return raw && typeof raw === 'object' ? raw : {};
}

function sumTotal(counts) {
  let total = 0;
  for (const val of Object.values(counts)) {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) total += n;
  }
  return total;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/downloads' && url.pathname !== '/') {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    try {
      if (request.method === 'GET') {
        const counts = await readCounts(env);
        return jsonResponse({ counts, total: sumTotal(counts) });
      }

      if (request.method === 'POST') {
        const payload = await request.json().catch(() => null);
        const slug = typeof payload?.slug === 'string' ? payload.slug.trim().toLowerCase() : '';
        if (!SLUG_REGEX.test(slug)) {
          return jsonResponse({ error: 'Invalid slug' }, 400);
        }

        const counts = await readCounts(env);
        const nextCount = (Number(counts[slug]) || 0) + 1;
        counts[slug] = nextCount;
        await env.SCENEPACKS_COUNTS.put(COUNTS_KEY, JSON.stringify(counts));

        return jsonResponse({
          slug,
          downloads: nextCount,
          total: sumTotal(counts)
        });
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    } catch (err) {
      console.error(JSON.stringify({ level: 'error', message: 'Counter error', error: String(err) }));
      return jsonResponse({ error: 'Internal error' }, 500);
    }
  }
};

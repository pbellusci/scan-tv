// EXPERIMENTAL, best-effort sports probe.
//
// ⚠️  Read this before relying on it: live sports (e.g. Selección Argentina
// matches) are NOT served by JustWatch's free GraphQL API. Live sport offers
// come from JustWatch's separate commercial "Sports Widget", which is
// partner-gated and needs an agreement/key we don't have.
//
// This module makes a polite, soft attempt against the public sports surface
// (sports.justwatch.com) and returns whatever it can scrape from the embedded
// page data. In practice it will usually return nothing. It NEVER throws into
// the main flow — on any failure it returns an empty array plus a notice.

const SPORTS_BASE = 'https://sports.justwatch.com';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/**
 * @returns {Promise<{events: Array, notice: string}>}
 */
export async function probeSports({ query, country = 'us', timeoutMs = 12000 } = {}) {
  const notice =
    '⚠️  Live sports are not available via JustWatch\'s free API ' +
    '(partner-gated "Sports Widget"). This probe is best-effort and may return nothing.';

  // Try the public football listing page and look for embedded JSON. This is a
  // soft heuristic — the page structure can change without notice.
  const url = `${SPORTS_BASE}/${country.toLowerCase()}/football`;
  let html;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { events: [], notice };
    html = await res.text();
  } catch {
    return { events: [], notice };
  }

  const events = extractEvents(html, query);
  return { events, notice };
}

// Pull events out of an embedded __NEXT_DATA__ / __NUXT__ blob if present, then
// filter by the query term. Returns [] when nothing parseable is found.
function extractEvents(html, query) {
  const blob =
    matchJson(html, /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) ??
    matchJson(html, /window\.__NUXT__\s*=\s*([\s\S]*?);?\s*<\/script>/);
  if (!blob) return [];

  const collected = [];
  const q = (query ?? '').trim().toLowerCase();
  walk(blob, (node) => {
    // Heuristic: objects that look like a sport event with a title/name + offers.
    if (node && typeof node === 'object' && !Array.isArray(node)) {
      const name = node.title ?? node.name ?? node.eventName;
      if (typeof name === 'string' && (!q || name.toLowerCase().includes(q))) {
        if (node.offers || node.broadcasters || node.scoring || node.startsAt) {
          collected.push({ name, raw: node });
        }
      }
    }
  });
  return collected;
}

function matchJson(html, regex) {
  const m = html.match(regex);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

function walk(node, visit, depth = 0) {
  if (depth > 12 || node == null) return;
  visit(node);
  if (Array.isArray(node)) {
    for (const v of node) walk(v, visit, depth + 1);
  } else if (typeof node === 'object') {
    for (const v of Object.values(node)) walk(v, visit, depth + 1);
  }
}

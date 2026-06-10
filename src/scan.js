// Orchestrates a worldwide "where to watch" scan for a single title.
//
// Strategy: search each market independently, then keep only the results that
// refer to the SAME title we resolved up front (matched by JustWatch objectId,
// which is stable across markets — local titles are translated, ids aren't).

import { searchTitles } from './justwatch.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run async `worker(item)` over `items` with at most `limit` in flight.
 * Results are returned in input order; a thrown worker yields { error }.
 */
async function pooledMap(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;

  async function runner() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = await worker(items[i], i);
      } catch (err) {
        results[i] = { error: err };
      }
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, runner);
  await Promise.all(runners);
  return results;
}

// Low-signal words that shouldn't count toward a match. Includes "vs"/"v"
// (sports/versus phrasing) and common articles/conjunctions across the
// languages we query in.
const STOPWORDS = new Set([
  'vs', 'v', 'the', 'a', 'an', 'of', 'and', 'or', 'to', 'in', 'on',
  'de', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'un', 'una', 'del',
  'le', 'les', 'der', 'die', 'das', 'und', 'il', 'lo', 'di',
  'movie', 'film', 'pelicula', 'serie', 'series', 'tv', 'show',
]);

// Tokenize to lowercase alphanumeric "content" words (length >= 2, non-stopword).
function tokens(s) {
  return (s.toLowerCase().match(/[a-z0-9]+/gi) ?? [])
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

// JustWatch's search returns popular fallbacks for non-matching queries, so we
// must verify the candidate actually relates to the query. Relevant if one
// title contains the other, or the title covers at least half of the query's
// content tokens (so a single incidental shared word isn't enough).
function isRelevant(query, title) {
  const q = query.trim().toLowerCase();
  const t = title.toLowerCase();
  if (!q || !t) return false;
  if (t.includes(q) || q.includes(t)) return true;

  const qTokens = tokens(query);
  if (qTokens.length === 0) return false;
  const titleSet = new Set(tokens(title));
  const overlap = qTokens.filter((tok) => titleSet.has(tok)).length;
  // Require a strict majority of the query's content tokens, so a single
  // incidental shared word (e.g. "Argentina" in "Argentina vs Islandia"
  // matching the movie "Argentina, 1985") isn't enough.
  return overlap >= Math.floor(qTokens.length / 2) + 1;
}

/**
 * Pick the title to track. Prefer an exact (case-insensitive) title match,
 * optionally constrained by year; otherwise the top RELEVANT result. Returns
 * null when nothing is relevant to the query (avoids fuzzy false positives).
 */
function chooseTitle(candidates, { query, year }) {
  if (candidates.length === 0) return null;
  const q = query.trim().toLowerCase();

  const exact = candidates.filter((c) => c.title.toLowerCase() === q);
  const relevant = candidates.filter((c) => isRelevant(query, c.title));
  const pool = exact.length ? exact : relevant;
  if (pool.length === 0) return null;

  if (year) {
    const byYear = pool.find((c) => c.year === year);
    if (byYear) return byYear;
  }
  return pool[0];
}

/**
 * @param {object} opts
 * @param {string} opts.query        Search text.
 * @param {Array<{country,language}>} opts.countries  Markets to scan.
 * @param {string} [opts.objectType] MOVIE | SHOW filter.
 * @param {number} [opts.year]       Disambiguate same-named titles.
 * @param {number} [opts.concurrency=6]
 * @param {number} [opts.first=4]    Results requested per market.
 * @param {number} [opts.delayMs=0]  Politeness delay added per request.
 * @param {(msg:string)=>void} [opts.onProgress]
 * @returns {Promise<{resolved, byCountry, scanned, failures}>}
 */
export async function scanWorldwide({
  query,
  countries,
  objectType,
  year,
  concurrency = 6,
  first = 4,
  delayMs = 0,
  onProgress = () => {},
}) {
  // 1) Resolve which title we're tracking, using markets likely to have rich
  //    catalogs first. Walk until one returns a usable candidate.
  const seeds = ['US', 'GB', 'AR', 'ES', 'DE'];
  const seedOrder = [
    ...seeds
      .map((code) => countries.find((c) => c.country === code))
      .filter(Boolean),
    ...countries.filter((c) => !seeds.includes(c.country)),
  ];

  let resolved = null;
  for (const loc of seedOrder) {
    try {
      const hits = await searchTitles({
        query, country: loc.country, language: loc.language, first, objectType,
      });
      const choice = chooseTitle(hits, { query, year });
      if (choice) {
        resolved = choice;
        onProgress(`Resolved "${choice.title}"${choice.year ? ` (${choice.year})` : ''} via ${loc.country}`);
        break;
      }
    } catch {
      // Try the next seed market.
    }
  }

  if (!resolved) {
    return { resolved: null, byCountry: new Map(), scanned: 0, failures: [] };
  }

  // 2) Scan every market, keeping offers for the resolved title only.
  const byCountry = new Map();
  const failures = [];
  let done = 0;

  await pooledMap(countries, concurrency, async (loc) => {
    if (delayMs) await sleep(delayMs);
    let hits;
    try {
      hits = await searchTitles({
        query, country: loc.country, language: loc.language, first, objectType,
      });
    } catch (err) {
      failures.push({ country: loc.country, message: err.message });
      onProgress(`[${++done}/${countries.length}] ${loc.country}: error`);
      return;
    }

    const match = hits.find((h) => h.objectId === resolved.objectId)
      ?? hits.find((h) => h.title.toLowerCase() === resolved.title.toLowerCase());

    if (match && match.offers.length) {
      byCountry.set(loc.country, dedupeOffers(match.offers));
    }
    onProgress(`[${++done}/${countries.length}] ${loc.country}: ${match?.offers.length ?? 0} offers`);
  });

  return { resolved, byCountry, scanned: countries.length, failures };
}

// Collapse duplicate provider/type/quality rows that JustWatch sometimes returns.
function dedupeOffers(offers) {
  const seen = new Map();
  for (const o of offers) {
    const key = `${o.provider}|${o.type}|${o.quality}`;
    if (!seen.has(key)) seen.set(key, o);
  }
  return [...seen.values()];
}

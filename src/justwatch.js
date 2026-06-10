// Minimal client for JustWatch's public GraphQL API.
//
// This only uses the unauthenticated "where to watch" search that powers
// justwatch.com itself. It reports OFFICIAL streaming availability per country
// (provider, offer type, quality, price, deep link). It does not bypass any
// geo-restriction or DRM — it just asks JustWatch what's legally available.

export const ENDPOINT = 'https://apis.justwatch.com/graphql';

// A normal-looking browser UA so the request isn't rejected as an obvious bot.
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// GetSearchTitles with inline offers — a trimmed version of the document
// justwatch.com sends. Note the two distinct filters: `searchTitlesFilter`
// (TitleFilter!, the search query + object-type) and `filter` (OfferFilter!,
// controls which offers come back). Both are required by the schema.
export const GRAPHQL_SEARCH_QUERY = `
query GetSearchTitles(
  $searchTitlesFilter: TitleFilter!
  $country: Country!
  $language: Language!
  $first: Int!
  $filter: OfferFilter!
) {
  popularTitles(
    country: $country
    filter: $searchTitlesFilter
    first: $first
    sortBy: POPULAR
  ) {
    edges {
      node {
        id
        objectId
        objectType
        content(country: $country, language: $language) {
          title
          originalReleaseYear
          fullPath
        }
        offers(country: $country, platform: WEB, filter: $filter) {
          monetizationType
          presentationType
          retailPrice(language: $language)
          retailPriceValue
          currency
          standardWebURL
          package {
            clearName
            technicalName
          }
        }
      }
    }
  }
}`;

class GraphQLError extends Error {}

/**
 * POST a GraphQL body with timeout + retry/backoff on 429 and 5xx.
 * Honors Retry-After when the server provides it.
 */
async function gqlRequest(body, { timeoutMs = 15000, maxRetries = 4 } = {}) {
  let attempt = 0;
  // Exponential backoff base (ms); grows 500 -> 1000 -> 2000 ...
  let backoff = 500;

  while (true) {
    let res;
    try {
      res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      // Network error / timeout — retry a few times, then give up.
      if (attempt++ < maxRetries) {
        await sleep(backoff);
        backoff *= 2;
        continue;
      }
      throw new GraphQLError(`Network error after ${attempt} attempts: ${err.message}`);
    }

    if (res.status === 429 || res.status >= 500) {
      if (attempt++ < maxRetries) {
        const retryAfter = Number(res.headers.get('retry-after'));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : backoff;
        await sleep(wait);
        backoff *= 2;
        continue;
      }
      throw new GraphQLError(`HTTP ${res.status} after ${attempt} attempts`);
    }

    if (!res.ok) {
      throw new GraphQLError(`HTTP ${res.status} ${res.statusText}`);
    }

    const json = await res.json();
    if (json.errors?.length) {
      throw new GraphQLError(json.errors.map((e) => e.message).join('; '));
    }
    return json.data;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Human-friendly labels for JustWatch's enum values.
const MONETIZATION_LABELS = {
  FLATRATE: 'Subscription',
  FLATRATE_AND_BUY: 'Subscription',
  RENT: 'Rent',
  BUY: 'Buy',
  FREE: 'Free',
  ADS: 'Free (ads)',
  CINEMA: 'Cinema',
};

const PRESENTATION_LABELS = {
  SD: 'SD',
  HD: 'HD',
  _4K: '4K',
  '4K': '4K',
};

function normalizeOffer(offer) {
  const price = offer.retailPrice
    ?? (offer.retailPriceValue != null && offer.currency
      ? `${offer.retailPriceValue} ${offer.currency}`
      : null);
  return {
    provider: offer.package?.clearName ?? offer.package?.technicalName ?? 'Unknown',
    type: MONETIZATION_LABELS[offer.monetizationType] ?? offer.monetizationType ?? '—',
    quality: PRESENTATION_LABELS[offer.presentationType] ?? offer.presentationType ?? '—',
    price: price ?? '—',
    url: offer.standardWebURL ?? null,
  };
}

/**
 * Search titles in one market. Returns normalized titles with their offers.
 * @returns {Promise<Array<{id,objectType,title,year,fullPath,offers}>>}
 */
export async function searchTitles({ query, country, language, first = 4, objectType, bestOnly = true }) {
  const searchTitlesFilter = { searchQuery: query };
  if (objectType) searchTitlesFilter.objectTypes = [objectType]; // MOVIE | SHOW

  const data = await gqlRequest({
    operationName: 'GetSearchTitles',
    query: GRAPHQL_SEARCH_QUERY,
    variables: {
      searchTitlesFilter,
      country: country.toUpperCase(),
      language,
      first,
      filter: { bestOnly }, // OfferFilter: one best offer per provider when true
    },
  });

  const edges = data?.popularTitles?.edges ?? [];
  return edges.map(({ node }) => ({
    id: node.id,
    objectId: node.objectId,
    objectType: node.objectType,
    title: node.content?.title ?? '(untitled)',
    year: node.content?.originalReleaseYear ?? null,
    fullPath: node.content?.fullPath ?? null,
    offers: (node.offers ?? []).map(normalizeOffer),
  }));
}

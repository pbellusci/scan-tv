#!/usr/bin/env node
// tv-scan — find where a movie or TV show is LEGALLY streamable worldwide,
// using JustWatch's public "where to watch" GraphQL API.
//
// This reports official availability only. It does not locate pirated streams
// and does not bypass geo-restrictions or DRM.

import { parseArgs } from 'node:util';
import { COUNTRIES, COUNTRY_BY_CODE } from './src/countries.js';
import { scanWorldwide } from './src/scan.js';
import { renderTable } from './src/table.js';
import { probeSports } from './src/sports.js';

const USAGE = `
tv-scan — where can I legally stream this, worldwide?

Usage:
  node index.js "<title>" [options]

Options:
  --type <movie|show>     Restrict to movies or TV shows
  --year <YYYY>           Disambiguate same-named titles
  --countries <A,B,...>   Scan only these ISO codes (default: all ~65 markets)
  --first <N>             Results requested per market (default: 4)
  --concurrency <N>       Max parallel requests (default: 6)
  --delay <ms>            Politeness delay per request (default: 0)
  --sports                Also run the EXPERIMENTAL sports probe (rarely useful)
  --quiet                 Suppress per-market progress
  -h, --help              Show this help

Examples:
  node index.js "Inception"
  node index.js "Inception" --countries AR,US,GB
  node index.js "The Office" --type show --year 2005
`;

function parse() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      type: { type: 'string' },
      year: { type: 'string' },
      countries: { type: 'string' },
      first: { type: 'string', default: '4' },
      concurrency: { type: 'string', default: '6' },
      delay: { type: 'string', default: '0' },
      sports: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  return { values, query: positionals.join(' ').trim() };
}

const OBJECT_TYPES = { movie: 'MOVIE', show: 'SHOW' };

function resolveCountries(raw) {
  if (!raw) return COUNTRIES;
  const picked = [];
  const unknown = [];
  for (const code of raw.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)) {
    const found = COUNTRY_BY_CODE.get(code);
    if (found) picked.push(found);
    else unknown.push(code);
  }
  if (unknown.length) {
    console.error(`Unknown/unsupported country code(s): ${unknown.join(', ')}`);
  }
  return picked;
}

async function main() {
  const { values, query } = parse();

  if (values.help || !query) {
    console.log(USAGE);
    process.exit(query ? 0 : 1);
  }

  const objectType = values.type ? OBJECT_TYPES[values.type.toLowerCase()] : undefined;
  if (values.type && !objectType) {
    console.error(`Invalid --type "${values.type}" (use: movie | show)`);
    process.exit(1);
  }

  const countries = resolveCountries(values.countries);
  if (countries.length === 0) {
    console.error('No valid countries to scan.');
    process.exit(1);
  }

  const year = values.year ? Number(values.year) : undefined;
  const first = Math.max(1, Number(values.first) || 4);
  const concurrency = Math.max(1, Number(values.concurrency) || 6);
  const delayMs = Math.max(0, Number(values.delay) || 0);

  console.error(`Scanning ${countries.length} markets for "${query}"…`);

  const { resolved, byCountry, scanned, failures } = await scanWorldwide({
    query,
    countries,
    objectType,
    year,
    concurrency,
    first,
    delayMs,
    onProgress: values.quiet ? () => {} : (msg) => process.stderr.write(`  ${msg}\n`),
  });

  if (!resolved) {
    console.error(`\nNo movie/TV results for "${query}". Check spelling or try --type.`);
    if (values.sports) await runSports(query);
    process.exit(2);
  }

  console.log(renderTable(byCountry, { resolved, scanned, failures }));

  if (values.sports) await runSports(query);
}

async function runSports(query) {
  console.log('\n--- Sports probe (experimental) ---');
  const { events, notice } = await probeSports({ query });
  console.log(notice);
  if (events.length) {
    console.log(`Found ${events.length} possible sport event(s):`);
    for (const e of events.slice(0, 10)) console.log(`  • ${e.name}`);
  } else {
    console.log('No sport events recovered from the public surface (as expected).');
  }
}

main().catch((err) => {
  console.error(`\nFatal: ${err.message}`);
  process.exit(1);
});

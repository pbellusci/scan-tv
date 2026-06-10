# tv-scan

Find where a movie or TV show is **legally streamable worldwide**, using
JustWatch's public "where to watch" GraphQL API.

Given a title, it scans ~65 JustWatch markets and prints, per country, every
place the title is officially available — grouped by offer type (subscription /
rent / buy / free), with quality (SD/HD/4K), price, and the full deep link.

Output is colorized on a TTY; set `NO_COLOR=1` or pipe to a file for plain text.

> This tool reports **official** streaming availability only. It does **not**
> locate pirated streams and does **not** bypass geo-restrictions or DRM. Use it
> to find which legitimate service/region carries a title.

## ⚠️ Live sports are not supported

Live football (e.g. Selección Argentina matches) is **not** available through
JustWatch's free API. Live sport offers come from JustWatch's separate,
partner-gated commercial *Sports Widget*, which requires an agreement and key
this tool does not have.

The `--sports` flag runs an **experimental, best-effort** probe of the public
sports surface. In practice it returns little or nothing and should not be
relied on.

## Requirements

- Node.js ≥ 22 (uses built-in `fetch`, `AbortSignal.timeout`, `util.parseArgs`)

No third-party dependencies — nothing to install. Just run it.

## Usage

```bash
node index.js "<title>" [options]
```

### Options

| Option | Description |
| --- | --- |
| `--type <movie\|show>` | Restrict to movies or TV shows |
| `--year <YYYY>` | Disambiguate same-named titles |
| `--countries <A,B,...>` | Scan only these ISO codes (default: all ~65 markets) |
| `--first <N>` | Results requested per market (default: 4) |
| `--concurrency <N>` | Max parallel requests (default: 6) |
| `--delay <ms>` | Politeness delay per request (default: 0) |
| `--sports` | Also run the experimental sports probe (rarely useful) |
| `--quiet` | Suppress per-market progress |
| `-h, --help` | Show help |

### Examples

```bash
# Worldwide scan
node index.js "Inception"

# Just a few markets
node index.js "Inception" --countries AR,US,GB

# A TV show, disambiguated by year
node index.js "The Office" --type show --year 2005
```

Progress is printed to **stderr**; the results table and summary go to
**stdout**, so you can redirect cleanly:

```bash
node index.js "Inception" --quiet > inception.txt
```

## How it works

1. Resolve the title once against a few catalog-rich seed markets (US, GB, AR,
   ES, DE), matching the query with a relevance check so JustWatch's fuzzy
   popular-fallbacks don't produce false positives.
2. Scan every market in parallel (bounded concurrency, retry/backoff on
   429/5xx), keeping offers for the **same** title — matched by JustWatch
   `objectId`, which is stable across markets even though titles are localized.
3. Render the aggregated availability grouped by country and offer type.

## Project layout

```
index.js          CLI entry (arg parsing, output)
src/justwatch.js  GraphQL client (search query, retry/backoff, offer normalize)
src/scan.js       Worldwide orchestration + concurrency pool + title matching
src/table.js      Grouped, colorized output rendering (zero-dep)
src/countries.js  Supported markets (country/language pairs)
src/sports.js     Experimental, best-effort sports probe
```

## Notes

- The JustWatch GraphQL endpoint is unofficial/undocumented and may change; if
  scans suddenly return nothing, the query in `src/justwatch.js` likely needs
  updating to match a schema change.
- Be polite: use `--delay` and a modest `--concurrency` for repeated runs.

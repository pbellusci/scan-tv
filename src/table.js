// Renders worldwide scan results as a clean, grouped, human-readable view:
// one block per country, offers grouped by type, each with its full URL.

// --- color (auto-disabled when not a TTY or when NO_COLOR is set) ----------
const COLOR = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const wrap = (code) => (s) => (COLOR ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const c = {
  bold: wrap(1),
  dim: wrap(2),
  cyan: wrap(36),
  green: wrap(32),
  yellow: wrap(33),
  magenta: wrap(35),
  blue: wrap(34),
};

// --- display data ----------------------------------------------------------
const FLAGS = {
  AR: '🇦🇷', AT: '🇦🇹', AU: '🇦🇺', BE: '🇧🇪', BG: '🇧🇬', BO: '🇧🇴', BR: '🇧🇷',
  CA: '🇨🇦', CH: '🇨🇭', CL: '🇨🇱', CO: '🇨🇴', CR: '🇨🇷', CZ: '🇨🇿', DE: '🇩🇪',
  DK: '🇩🇰', DO: '🇩🇴', EC: '🇪🇨', EE: '🇪🇪', EG: '🇪🇬', ES: '🇪🇸', FI: '🇫🇮',
  FR: '🇫🇷', GB: '🇬🇧', GR: '🇬🇷', GT: '🇬🇹', HK: '🇭🇰', HN: '🇭🇳', HR: '🇭🇷',
  HU: '🇭🇺', ID: '🇮🇩', IE: '🇮🇪', IL: '🇮🇱', IN: '🇮🇳', IS: '🇮🇸', IT: '🇮🇹',
  JP: '🇯🇵', KR: '🇰🇷', LT: '🇱🇹', LV: '🇱🇻', MX: '🇲🇽', MY: '🇲🇾', NL: '🇳🇱',
  NO: '🇳🇴', NZ: '🇳🇿', PA: '🇵🇦', PE: '🇵🇪', PH: '🇵🇭', PL: '🇵🇱', PT: '🇵🇹',
  PY: '🇵🇾', RO: '🇷🇴', RS: '🇷🇸', RU: '🇷🇺', SE: '🇸🇪', SG: '🇸🇬', SI: '🇸🇮',
  SK: '🇸🇰', TH: '🇹🇭', TR: '🇹🇷', TW: '🇹🇼', UA: '🇺🇦', US: '🇺🇸', UY: '🇺🇾',
  VE: '🇻🇪', ZA: '🇿🇦',
};

const NAMES = {
  AR: 'Argentina', AT: 'Austria', AU: 'Australia', BE: 'Belgium', BG: 'Bulgaria',
  BO: 'Bolivia', BR: 'Brazil', CA: 'Canada', CH: 'Switzerland', CL: 'Chile',
  CO: 'Colombia', CR: 'Costa Rica', CZ: 'Czechia', DE: 'Germany', DK: 'Denmark',
  DO: 'Dominican Republic', EC: 'Ecuador', EE: 'Estonia', EG: 'Egypt', ES: 'Spain',
  FI: 'Finland', FR: 'France', GB: 'United Kingdom', GR: 'Greece', GT: 'Guatemala',
  HK: 'Hong Kong', HN: 'Honduras', HR: 'Croatia', HU: 'Hungary', ID: 'Indonesia',
  IE: 'Ireland', IL: 'Israel', IN: 'India', IS: 'Iceland', IT: 'Italy', JP: 'Japan',
  KR: 'South Korea', LT: 'Lithuania', LV: 'Latvia', MX: 'Mexico', MY: 'Malaysia',
  NL: 'Netherlands', NO: 'Norway', NZ: 'New Zealand', PA: 'Panama', PE: 'Peru',
  PH: 'Philippines', PL: 'Poland', PT: 'Portugal', PY: 'Paraguay', RO: 'Romania',
  RS: 'Serbia', RU: 'Russia', SE: 'Sweden', SG: 'Singapore', SI: 'Slovenia',
  SK: 'Slovakia', TH: 'Thailand', TR: 'Turkey', TW: 'Taiwan', UA: 'Ukraine',
  US: 'United States', UY: 'Uruguay', VE: 'Venezuela', ZA: 'South Africa',
};

// Offer types in display order, with a color + icon for each.
const TYPE_STYLE = {
  Free: { color: c.green, icon: '✓' },
  'Free (ads)': { color: c.green, icon: '✓' },
  Subscription: { color: c.cyan, icon: '▶' },
  Rent: { color: c.yellow, icon: '⏱' },
  Buy: { color: c.magenta, icon: '⬇' },
  Cinema: { color: c.dim, icon: '◍' },
};
const TYPE_ORDER = ['Free', 'Free (ads)', 'Subscription', 'Rent', 'Buy', 'Cinema'];

function countryHeading(code) {
  const flag = FLAGS[code] ? `${FLAGS[code]} ` : '';
  const name = NAMES[code] ?? code;
  return c.bold(`${flag}${code} · ${name}`);
}

// Compact "HD · $4.99" suffix from an offer's quality/price (drops blanks).
function offerMeta(o) {
  const parts = [o.quality, o.price].filter((x) => x && x !== '—');
  return parts.join(' · ');
}

/**
 * @param {Map<string, Array>} byCountry  country code -> offers[]
 * @param {object} meta { resolved, scanned, failures }
 * @returns {string}
 */
export function renderTable(byCountry, { resolved, scanned, failures = [] }) {
  const out = [];
  const codes = [...byCountry.keys()].sort();

  // Header
  if (resolved) {
    const yr = resolved.year ? ` (${resolved.year})` : '';
    const kind = resolved.objectType
      ? ` · ${resolved.objectType[0] + resolved.objectType.slice(1).toLowerCase()}`
      : '';
    out.push(c.bold(`\n🎬 ${resolved.title}${yr}`) + c.dim(kind));
  }
  out.push(c.dim(`   Available in ${codes.length} of ${scanned} markets scanned\n`));

  // One block per country
  for (const code of codes) {
    out.push(countryHeading(code));

    const offers = byCountry.get(code);
    const byType = new Map();
    for (const o of offers) {
      if (!byType.has(o.type)) byType.set(o.type, []);
      byType.get(o.type).push(o);
    }

    const orderedTypes = [
      ...TYPE_ORDER.filter((t) => byType.has(t)),
      ...[...byType.keys()].filter((t) => !TYPE_ORDER.includes(t)),
    ];

    for (const type of orderedTypes) {
      const style = TYPE_STYLE[type] ?? { color: (s) => s, icon: '•' };
      const items = byType.get(type).sort((a, b) => a.provider.localeCompare(b.provider));
      out.push(`  ${style.color(`${style.icon} ${type}`)}`);
      for (const o of items) {
        const meta = offerMeta(o);
        const line = `      ${o.provider}${meta ? c.dim(`  ${meta}`) : ''}`;
        out.push(line);
        if (o.url) out.push(c.dim(`        ${o.url}`));
      }
    }
    out.push('');
  }

  // Footer
  if (codes.length === 0) {
    out.push(c.dim('No official streaming offers found in any scanned market.\n'));
  }
  if (failures.length) {
    out.push(c.dim(`${failures.length} market(s) failed to scan: ${failures.map((f) => f.country).join(', ')}`));
  }

  return out.join('\n');
}

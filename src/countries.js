// JustWatch-supported markets used for the worldwide scan.
//
// Each entry is { country, language } where `country` is an ISO-3166 alpha-2
// code (uppercased before sending) and `language` is the ISO-639-1 code
// JustWatch uses for that market's titles/offers.
//
// To refresh this list: open justwatch.com, change the country selector, and
// note the locale in the URL (e.g. /us/, /ar/). JustWatch's market list is
// stable and changes rarely, so hardcoding is fine.

export const COUNTRIES = [
  { country: 'AR', language: 'es' }, // Argentina
  { country: 'AT', language: 'de' }, // Austria
  { country: 'AU', language: 'en' }, // Australia
  { country: 'BE', language: 'fr' }, // Belgium
  { country: 'BG', language: 'bg' }, // Bulgaria
  { country: 'BO', language: 'es' }, // Bolivia
  { country: 'BR', language: 'pt' }, // Brazil
  { country: 'CA', language: 'en' }, // Canada
  { country: 'CH', language: 'de' }, // Switzerland
  { country: 'CL', language: 'es' }, // Chile
  { country: 'CO', language: 'es' }, // Colombia
  { country: 'CR', language: 'es' }, // Costa Rica
  { country: 'CZ', language: 'cs' }, // Czechia
  { country: 'DE', language: 'de' }, // Germany
  { country: 'DK', language: 'da' }, // Denmark
  { country: 'DO', language: 'es' }, // Dominican Republic
  { country: 'EC', language: 'es' }, // Ecuador
  { country: 'EE', language: 'et' }, // Estonia
  { country: 'EG', language: 'ar' }, // Egypt
  { country: 'ES', language: 'es' }, // Spain
  { country: 'FI', language: 'fi' }, // Finland
  { country: 'FR', language: 'fr' }, // France
  { country: 'GB', language: 'en' }, // United Kingdom
  { country: 'GR', language: 'el' }, // Greece
  { country: 'GT', language: 'es' }, // Guatemala
  { country: 'HK', language: 'en' }, // Hong Kong
  { country: 'HN', language: 'es' }, // Honduras
  { country: 'HR', language: 'hr' }, // Croatia
  { country: 'HU', language: 'hu' }, // Hungary
  { country: 'ID', language: 'en' }, // Indonesia
  { country: 'IE', language: 'en' }, // Ireland
  { country: 'IL', language: 'en' }, // Israel
  { country: 'IN', language: 'en' }, // India
  { country: 'IS', language: 'is' }, // Iceland
  { country: 'IT', language: 'it' }, // Italy
  { country: 'JP', language: 'ja' }, // Japan
  { country: 'KR', language: 'ko' }, // South Korea
  { country: 'LT', language: 'lt' }, // Lithuania
  { country: 'LV', language: 'lv' }, // Latvia
  { country: 'MX', language: 'es' }, // Mexico
  { country: 'MY', language: 'en' }, // Malaysia
  { country: 'NL', language: 'nl' }, // Netherlands
  { country: 'NO', language: 'no' }, // Norway
  { country: 'NZ', language: 'en' }, // New Zealand
  { country: 'PA', language: 'es' }, // Panama
  { country: 'PE', language: 'es' }, // Peru
  { country: 'PH', language: 'en' }, // Philippines
  { country: 'PL', language: 'pl' }, // Poland
  { country: 'PT', language: 'pt' }, // Portugal
  { country: 'PY', language: 'es' }, // Paraguay
  { country: 'RO', language: 'ro' }, // Romania
  { country: 'RS', language: 'sr' }, // Serbia
  { country: 'RU', language: 'ru' }, // Russia
  { country: 'SE', language: 'sv' }, // Sweden
  { country: 'SG', language: 'en' }, // Singapore
  { country: 'SI', language: 'sl' }, // Slovenia
  { country: 'SK', language: 'sk' }, // Slovakia
  { country: 'TH', language: 'en' }, // Thailand
  { country: 'TR', language: 'tr' }, // Turkey
  { country: 'TW', language: 'en' }, // Taiwan
  { country: 'UA', language: 'uk' }, // Ukraine
  { country: 'US', language: 'en' }, // United States
  { country: 'UY', language: 'es' }, // Uruguay
  { country: 'VE', language: 'es' }, // Venezuela
  { country: 'ZA', language: 'en' }, // South Africa
];

// Quick lookup: 'AR' -> { country, language }
export const COUNTRY_BY_CODE = new Map(
  COUNTRIES.map((c) => [c.country, c]),
);

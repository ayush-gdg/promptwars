// Static, dependency-free country -> currency table. No external API or key.
// minorDigits follows ISO 4217 (JPY/KRW = 0, KWD/BHD = 3, most currencies = 2)
// so formatting and integer minor-unit math stay consistent across countries.
// Countries are shown at trip creation; the server derives currency from the code.

export type Country = {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  currency: string; // ISO 4217
  digits: number; // ISO 4217 minor unit exponent
};

// Currencies whose minor-unit exponent is not 2.
const SPECIAL_DIGITS: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  CLP: 0,
  ISK: 0,
  PYG: 0,
  RWF: 0,
  UGX: 0,
  KMF: 0,
  DJF: 0,
  GNF: 0,
  BIF: 0,
  XAF: 0,
  XOF: 0,
  XPF: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3,
  TND: 3,
  JOD: 3,
  IQD: 3,
  LYD: 3,
};

export function minorDigits(currency: string): number {
  return SPECIAL_DIGITS[currency] ?? 2;
}

const RAW: Array<[string, string, string]> = [
  ['IN', 'India', 'INR'],
  ['US', 'United States', 'USD'],
  ['GB', 'United Kingdom', 'GBP'],
  ['DE', 'Germany', 'EUR'],
  ['FR', 'France', 'EUR'],
  ['IT', 'Italy', 'EUR'],
  ['ES', 'Spain', 'EUR'],
  ['NL', 'Netherlands', 'EUR'],
  ['PT', 'Portugal', 'EUR'],
  ['IE', 'Ireland', 'EUR'],
  ['BE', 'Belgium', 'EUR'],
  ['AT', 'Austria', 'EUR'],
  ['GR', 'Greece', 'EUR'],
  ['FI', 'Finland', 'EUR'],
  ['LU', 'Luxembourg', 'EUR'],
  ['SK', 'Slovakia', 'EUR'],
  ['SI', 'Slovenia', 'EUR'],
  ['EE', 'Estonia', 'EUR'],
  ['LV', 'Latvia', 'EUR'],
  ['LT', 'Lithuania', 'EUR'],
  ['MT', 'Malta', 'EUR'],
  ['CY', 'Cyprus', 'EUR'],
  ['HR', 'Croatia', 'EUR'],
  ['JP', 'Japan', 'JPY'],
  ['CN', 'China', 'CNY'],
  ['KR', 'South Korea', 'KRW'],
  ['SG', 'Singapore', 'SGD'],
  ['TH', 'Thailand', 'THB'],
  ['VN', 'Vietnam', 'VND'],
  ['ID', 'Indonesia', 'IDR'],
  ['MY', 'Malaysia', 'MYR'],
  ['PH', 'Philippines', 'PHP'],
  ['TW', 'Taiwan', 'TWD'],
  ['HK', 'Hong Kong', 'HKD'],
  ['MO', 'Macau', 'MOP'],
  ['KH', 'Cambodia', 'KHR'],
  ['LA', 'Laos', 'LAK'],
  ['MM', 'Myanmar', 'MMK'],
  ['BD', 'Bangladesh', 'BDT'],
  ['NP', 'Nepal', 'NPR'],
  ['PK', 'Pakistan', 'PKR'],
  ['LK', 'Sri Lanka', 'LKR'],
  ['BT', 'Bhutan', 'BTN'],
  ['MV', 'Maldives', 'MVR'],
  ['AU', 'Australia', 'AUD'],
  ['NZ', 'New Zealand', 'NZD'],
  ['CA', 'Canada', 'CAD'],
  ['MX', 'Mexico', 'MXN'],
  ['BR', 'Brazil', 'BRL'],
  ['AR', 'Argentina', 'ARS'],
  ['CL', 'Chile', 'CLP'],
  ['PE', 'Peru', 'PEN'],
  ['CO', 'Colombia', 'COP'],
  ['EC', 'Ecuador', 'USD'],
  ['BO', 'Bolivia', 'BOB'],
  ['UY', 'Uruguay', 'UYU'],
  ['PY', 'Paraguay', 'PYG'],
  ['VE', 'Venezuela', 'VES'],
  ['CR', 'Costa Rica', 'CRC'],
  ['PA', 'Panama', 'PAB'],
  ['CU', 'Cuba', 'CUP'],
  ['JM', 'Jamaica', 'JMD'],
  ['DO', 'Dominican Republic', 'DOP'],
  ['GT', 'Guatemala', 'GTQ'],
  ['AE', 'United Arab Emirates', 'AED'],
  ['SA', 'Saudi Arabia', 'SAR'],
  ['QA', 'Qatar', 'QAR'],
  ['KW', 'Kuwait', 'KWD'],
  ['BH', 'Bahrain', 'BHD'],
  ['OM', 'Oman', 'OMR'],
  ['JO', 'Jordan', 'JOD'],
  ['IQ', 'Iraq', 'IQD'],
  ['LB', 'Lebanon', 'LBP'],
  ['IR', 'Iran', 'IRR'],
  ['TR', 'Turkey', 'TRY'],
  ['IL', 'Israel', 'ILS'],
  ['EG', 'Egypt', 'EGP'],
  ['MA', 'Morocco', 'MAD'],
  ['TN', 'Tunisia', 'TND'],
  ['ZA', 'South Africa', 'ZAR'],
  ['KE', 'Kenya', 'KES'],
  ['NG', 'Nigeria', 'NGN'],
  ['GH', 'Ghana', 'GHS'],
  ['ET', 'Ethiopia', 'ETB'],
  ['TZ', 'Tanzania', 'TZS'],
  ['UG', 'Uganda', 'UGX'],
  ['RW', 'Rwanda', 'RWF'],
  ['SN', 'Senegal', 'XOF'],
  ['CI', 'Ivory Coast', 'XOF'],
  ['CM', 'Cameroon', 'XAF'],
  ['MG', 'Madagascar', 'MGA'],
  ['ZM', 'Zambia', 'ZMW'],
  ['ZW', 'Zimbabwe', 'ZWL'],
  ['BW', 'Botswana', 'BWP'],
  ['NA', 'Namibia', 'NAD'],
  ['AO', 'Angola', 'AOA'],
  ['MU', 'Mauritius', 'MUR'],
  ['SC', 'Seychelles', 'SCR'],
  ['FJ', 'Fiji', 'FJD'],
  ['CH', 'Switzerland', 'CHF'],
  ['SE', 'Sweden', 'SEK'],
  ['NO', 'Norway', 'NOK'],
  ['DK', 'Denmark', 'DKK'],
  ['PL', 'Poland', 'PLN'],
  ['CZ', 'Czechia', 'CZK'],
  ['HU', 'Hungary', 'HUF'],
  ['RO', 'Romania', 'RON'],
  ['BG', 'Bulgaria', 'BGN'],
  ['RS', 'Serbia', 'RSD'],
  ['UA', 'Ukraine', 'UAH'],
  ['RU', 'Russia', 'RUB'],
  ['GE', 'Georgia', 'GEL'],
  ['AM', 'Armenia', 'AMD'],
  ['AZ', 'Azerbaijan', 'AZN'],
  ['KZ', 'Kazakhstan', 'KZT'],
  ['UZ', 'Uzbekistan', 'UZS'],
  ['IS', 'Iceland', 'ISK'],
];

export const COUNTRIES: Country[] = RAW.map(([code, name, currency]) => ({
  code,
  name,
  currency,
  digits: minorDigits(currency),
}));

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export function findCountry(
  code: string | null | undefined,
): Country | undefined {
  if (!code) return undefined;
  return BY_CODE.get(code.toUpperCase());
}

export function currencyForCountry(code: string | null | undefined) {
  const country = findCountry(code);
  if (!country) return undefined;
  return { currency: country.currency, digits: country.digits };
}

export function flagEmoji(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return '🏳';
  return code
    .toUpperCase()
    .split('')
    .map((ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)))
    .join('');
}

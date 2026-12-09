// All formatting goes through here. Money is always integer minor units.

export function formatMoney(
  minor: number,
  currency: string,
  digits = 2,
  options: { signed?: boolean } = {},
): string {
  const safe = Number.isFinite(minor) ? Math.round(minor) : 0;
  const factor = 10 ** digits;
  // Hide .00 for whole major amounts (e.g. ₹1,240 rather than ₹1,240.00).
  const hasFraction = Math.abs(safe % factor) !== 0;
  const value = safe / factor;
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFraction || digits === 0 ? digits : 0,
    maximumFractionDigits: digits,
  });
  const text = formatter.format(value);
  if (options.signed && safe > 0) return `+${text}`;
  if (options.signed && safe < 0)
    return `-${formatter.format(Math.abs(value))}`;
  return text;
}

// Convert a user-entered major-unit string into integer minor units.
// String-based to avoid floating point drift (e.g. 1.005 * 100).
export function majorToMinor(input: string, digits: number): number | null {
  const cleaned = input.trim().replace(/[,\s]/g, '');
  if (!/^\d+(\.\d*)?$/.test(cleaned)) return null;
  const [whole, fraction = ''] = cleaned.split('.');
  const padded = (fraction + '0'.repeat(digits + 1)).slice(0, digits + 1);
  const base =
    BigInt(whole) * 10n ** BigInt(digits) +
    BigInt(padded.slice(0, digits) || '0');
  const rounded = base + (Number(padded[digits]) >= 5 ? 1n : 0n);
  const result = Number(rounded);
  return Number.isSafeInteger(result) ? result : null;
}

export function minorToInput(minor: number, digits: number): string {
  if (digits === 0) return String(Math.round(minor));
  const negative = minor < 0;
  const abs = Math.abs(Math.round(minor));
  const factor = 10 ** digits;
  const whole = Math.floor(abs / factor);
  const fraction = String(abs % factor).padStart(digits, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

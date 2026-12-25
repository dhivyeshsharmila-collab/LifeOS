// All money is stored as integer minor units (paise/cents). No float arithmetic on totals.

/** "1,234.5" -> 123450. Returns null for anything that is not a plain non-negative amount. */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/[,\s]/g, '');
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(clean);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export function formatMoney(minor: number, currency = 'INR'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

export const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

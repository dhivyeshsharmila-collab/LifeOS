// Calendar dates are local "YYYY-MM-DD" strings, so time zones never shift a day.
const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => toISO(new Date());
export const addDays = (s: string, n: number) => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
/** Adds months, clamping to the last day (31 Jan + 1 month = 28/29 Feb). */
export const addMonths = (s: string, n: number) => {
  const d = fromISO(s);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), last));
  return toISO(target);
};
export const monthOf = (s: string) => s.slice(0, 7);
export const prettyDate = (s: string) =>
  fromISO(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

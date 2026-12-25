import { addDays, addMonths, monthOf } from './dates';
import { sum } from './money';
import type { Subscription, Txn } from './types';

export function monthSummary(txns: Txn[], month: string) {
  const inMonth = txns.filter((t) => monthOf(t.date) === month);
  const income = sum(inMonth.filter((t) => t.kind === 'income').map((t) => t.amount));
  const expense = sum(inMonth.filter((t) => t.kind === 'expense').map((t) => t.amount));
  const byCategory: Record<string, number> = {};
  for (const t of inMonth) if (t.kind === 'expense') byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
  return { income, expense, balance: income - expense, byCategory };
}

export interface Scenario {
  start: number; income: number; expense: number; saving: number;
  oneOff: number; oneOffMonth: number; months: number;
}
/** Month-by-month projection. No interest or returns are assumed. */
export function project(s: Scenario) {
  let cash = s.start, saved = 0;
  return Array.from({ length: s.months }, (_, i) => {
    const month = i + 1;
    saved += s.saving;
    cash += s.income - s.expense - s.saving - (month === s.oneOffMonth ? s.oneOff : 0);
    return { month, cash, saved, total: cash + saved };
  });
}

/** Upcoming renewal dates between `from` and `from + days`. */
export function upcomingRenewals(subs: Subscription[], from: string, days: number) {
  const until = addDays(from, days);
  const out: { date: string; title: string; amount: number }[] = [];
  for (const s of subs) {
    const step = s.cycle === 'monthly' ? 1 : 12;
    for (let i = 0; i < 1200; i++) {
      const date = addMonths(s.nextDate, i * step);
      if (date > until) break;
      if (date >= from) out.push({ date, title: s.title, amount: s.amount });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export const monthlyCost = (subs: Subscription[]) =>
  sum(subs.map((s) => (s.cycle === 'monthly' ? s.amount : Math.round(s.amount / 12))));

/** Current run of consecutive days; today may still be unticked. */
export function streak(log: string[], today: string): number {
  const days = new Set(log);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cursor)) { n++; cursor = addDays(cursor, -1); }
  return n;
}

export function toCSV(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((v) => {
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // block spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  }).join(',')).join('\n');
}

// Deterministic "advanced" calculations. Everything comes from recorded data.
import { addDays, monthOf } from './dates';
import { monthSummary } from './finance';
import { sum } from './money';
import type { Data } from './store';

const live = <T extends { deleted?: boolean }>(a: T[]) => a.filter((x) => !x.deleted);
const avg = (a: number[]) => (a.length ? sum(a) / a.length : 0);

/** 0–100 per area, or null when there is no data for that area. */
export function lifeBalance(data: Data, today: string) {
  const from = addDays(today, -6);
  const tasks = live(data.tasks), habits = live(data.habits), goals = live(data.goals);
  const due = tasks.filter((t) => t.due && t.due <= today);
  const well = live(data.wellness).filter((w) => w.date >= from);
  const money = monthSummary(live(data.transactions), monthOf(today));
  const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)));
  const areas: [string, number | null][] = [
    ['Tasks', due.length ? clamp((100 * due.filter((t) => t.status === 'done').length) / due.length) : null],
    ['Habits', habits.length ? clamp((100 * sum(habits.map((h) => h.log.filter((d) => d >= from && d <= today).length))) / (habits.length * 7)) : null],
    ['Wellness', well.length ? clamp(20 * avg(well.map((w) => (w.mood + w.energy) / 2))) : null],
    ['Money', money.income ? clamp((200 * money.balance) / money.income) : null],
    ['Goals', goals.length ? clamp(avg(goals.map((g) => g.progress))) : null],
  ];
  const known = areas.filter(([, v]) => v !== null).map(([, v]) => v!);
  return { areas, score: known.length ? Math.round(avg(known)) : null };
}

/** Pearson correlation; null with fewer than 7 pairs or no variation. */
export function correlation(pairs: [number, number][]): number | null {
  if (pairs.length < 7) return null;
  const mx = avg(pairs.map((p) => p[0])), my = avg(pairs.map((p) => p[1]));
  const cov = sum(pairs.map(([x, y]) => (x - mx) * (y - my)));
  const sx = Math.sqrt(sum(pairs.map(([x]) => (x - mx) ** 2))), sy = Math.sqrt(sum(pairs.map(([, y]) => (y - my) ** 2)));
  return sx && sy ? cov / (sx * sy) : null;
}

export function patterns(data: Data) {
  const days = live(data.wellness);
  const focusOn = (d: string) => sum(live(data.focus).filter((f) => f.date === d).map((f) => f.minutes));
  const spentOn = (d: string) => sum(live(data.transactions).filter((t) => t.kind === 'expense' && t.date === d).map((t) => t.amount));
  return [
    { name: 'Sleep and energy', r: correlation(days.map((w) => [w.sleep, w.energy])) },
    { name: 'Energy and focus minutes', r: correlation(days.map((w) => [w.energy, focusOn(w.date)])) },
    { name: 'Exercise and mood', r: correlation(days.map((w) => [w.exercise, w.mood])) },
    { name: 'Mood and spending', r: correlation(days.map((w) => [w.mood, spentOn(w.date)])) },
  ];
}

/** "What LifeOS has learned": recalculated each time, so deleting records also resets it. */
export function profile(data: Data) {
  const top = (values: string[]) => Object.entries(values.reduce<Record<string, number>>((m, v) => ({ ...m, [v]: (m[v] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0]?.[0];
  const focus = live(data.focus), well = live(data.wellness);
  return [
    ['Most common spending category', top(live(data.transactions).filter((t) => t.kind === 'expense').map((t) => t.category))],
    ['Priority you complete most', top(live(data.tasks).filter((t) => t.status === 'done').map((t) => t.priority))],
    ['Typical focus session', focus.length ? `${Math.round(avg(focus.map((f) => f.minutes)))} minutes` : undefined],
    ['Average self-reported energy', well.length ? `${avg(well.map((w) => w.energy)).toFixed(1)} of 5` : undefined],
  ].map(([label, value]) => ({ label: label!, value: value ?? 'Not enough data yet' }));
}

export function goalConflicts(data: Data, today: string): string[] {
  const out: string[] = [];
  const goals = live(data.goals).filter((g) => g.progress < 100);
  for (const g of goals) if (g.deadline) {
    if (g.deadline < today) out.push(`Goal "${g.title}" is past its deadline.`);
    else if (g.deadline <= addDays(today, 14) && g.progress < 50) out.push(`Goal "${g.title}" is due within 14 days at ${g.progress}%.`);
  }
  const limits = sum(live(data.budgets).map((b) => b.limit));
  const income = monthSummary(live(data.transactions), monthOf(today)).income;
  if (income && limits > income) out.push('Your budgets add up to more than this month\'s recorded income.');
  const hours = sum(live(data.timebudgets).map((t) => t.planned));
  if (hours > 168) out.push(`You planned ${hours} hours in a 168-hour week.`);
  return out;
}

/** Suggestions only; nothing is deleted automatically. */
export function declutter(data: Data, today: string): string[] {
  const out: string[] = [];
  for (const t of live(data.tasks)) if (t.status !== 'done' && t.due && t.due < addDays(today, -30)) out.push(`Task "${t.title}" is over 30 days overdue.`);
  const seen = new Set<string>();
  for (const n of live(data.notes)) {
    const key = `${n.title}|${n.body}`.toLowerCase();
    if (seen.has(key)) out.push(`Duplicate note "${n.title}".`);
    seen.add(key);
  }
  for (const h of live(data.habits)) if (h.log.length && h.log.every((d) => d < addDays(today, -30))) out.push(`Habit "${h.title}" has not been ticked for 30 days.`);
  return out;
}

export interface Moment { date: string; kind: string; title: string }
export function timeline(data: Data): Moment[] {
  return [
    ...live(data.tasks).filter((t) => t.completedAt).map((t) => ({ date: t.completedAt!, kind: 'Task done', title: t.title })),
    ...live(data.events).map((e) => ({ date: e.date, kind: 'Event', title: e.title })),
    ...live(data.focus).map((f) => ({ date: f.date, kind: 'Focus', title: `${f.label} (${f.minutes} min)` })),
    ...live(data.transactions).map((t) => ({ date: t.date, kind: t.kind === 'income' ? 'Income' : 'Expense', title: t.category })),
    ...live(data.documents).map((d) => ({ date: d.date, kind: 'Document', title: d.title })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export function achievements(data: Data): string[] {
  return [
    ...live(data.goals).filter((g) => g.progress === 100).map((g) => `Goal completed: ${g.title}`),
    ...live(data.savings).filter((s) => s.saved >= s.target).map((s) => `Savings target reached: ${s.title}`),
    ...live(data.learning).filter((l) => l.progress === 100).map((l) => `Learning finished: ${l.title}`),
  ];
}

export const names = (text: string) => [...new Set(text.split(',').map((n) => n.trim()).filter(Boolean))];

/** Splits each bill to the paisa, then suggests the few payments that settle everyone. */
export function settle(bills: { amount: number; paidBy: string; people: string }[]) {
  const net = new Map<string, number>();
  const bump = (n: string, v: number) => net.set(n, (net.get(n) ?? 0) + v);
  for (const b of bills) {
    const people = names(b.people);
    if (!people.length) continue;
    const share = Math.floor(b.amount / people.length);
    let extra = b.amount - share * people.length;
    bump(b.paidBy.trim(), b.amount);
    for (const p of people) bump(p, -(share + (extra-- > 0 ? 1 : 0)));
  }
  const owes = [...net].filter(([, v]) => v < 0).map(([n, v]) => ({ n, v: -v }));
  const gets = [...net].filter(([, v]) => v > 0).map(([n, v]) => ({ n, v }));
  const out: { from: string; to: string; amount: number }[] = [];
  let i = 0, j = 0;
  while (i < owes.length && j < gets.length) {
    const amount = Math.min(owes[i].v, gets[j].v);
    out.push({ from: owes[i].n, to: gets[j].n, amount });
    owes[i].v -= amount;
    gets[j].v -= amount;
    if (!owes[i].v) i++;
    if (!gets[j].v) j++;
  }
  return out;
}

/** options: "A, B"; scores: one line per criterion "Cost 3: 4, 2" (weight 3, one score per option). */
export function decide(options: string, scores: string) {
  const list = names(options);
  const totals = list.map(() => 0);
  let weightSum = 0;
  for (const line of scores.split('\n')) {
    const m = /^\s*.+?\s+(\d+(?:\.\d+)?)\s*:\s*(.+)$/.exec(line);
    if (!m) continue;
    const values = m[2].split(',').map(Number);
    if (values.length !== list.length || values.some((v) => !Number.isFinite(v))) continue;
    weightSum += Number(m[1]);
    values.forEach((v, i) => { totals[i] += v * Number(m[1]); });
  }
  return weightSum ? list.map((name, i) => ({ name, score: Math.round((totals[i] / weightSum) * 100) / 100 })).sort((a, b) => b.score - a.score) : [];
}

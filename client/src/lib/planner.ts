import { addMonths, fromISO } from './dates';
import type { Event, Task } from './types';

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const toClock = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Does a (possibly repeating) event happen on this date? */
export function occursOn(e: Event, date: string): boolean {
  if (date < e.date) return false;
  if (e.date === date) return true;
  if (e.repeat === 'daily') return true;
  if (e.repeat === 'weekly') return fromISO(e.date).getDay() === fromISO(date).getDay();
  if (e.repeat === 'monthly') {
    const a = fromISO(e.date), b = fromISO(date);
    const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
    return addMonths(e.date, months) === date;
  }
  return false;
}

export function findConflicts(events: Event[]): [Event, Event][] {
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  const out: [Event, Event][] = [];
  sorted.forEach((a, i) => sorted.slice(i + 1).forEach((b) => { if (b.start < a.end) out.push([a, b]); }));
  return out;
}

export interface Block { start: string; end: string; title: string; kind: 'event' | 'task' | 'break'; reason: string }
const RANK = { high: 0, medium: 1, low: 2 };
const BREAK = 10;

/**
 * Deterministic day planner: confirmed events are fixed; open tasks fill the gaps
 * in order of due date urgency, then priority, with a short break after each.
 */
export function planDay(events: Event[], tasks: Task[], date: string, workStart: string, workEnd: string) {
  const fixed = events.filter((e) => occursOn(e, date)).sort((a, b) => a.start.localeCompare(b.start));
  const blocks: Block[] = fixed.map((e) => ({ start: e.start, end: e.end, title: e.title, kind: 'event', reason: 'Confirmed calendar event, never moved' }));

  const free: [number, number][] = [];
  let cursor = toMinutes(workStart);
  const close = toMinutes(workEnd);
  for (const e of fixed) {
    const s = Math.min(toMinutes(e.start), close);
    if (s > cursor) free.push([cursor, s]);
    cursor = Math.max(cursor, toMinutes(e.end));
  }
  if (close > cursor) free.push([cursor, close]);

  const urgent = (t: Task) => (t.due && t.due <= date ? 0 : 1);
  const queue = tasks
    .filter((t) => t.status !== 'done' && !t.deleted)
    .sort((a, b) => urgent(a) - urgent(b) || RANK[a.priority] - RANK[b.priority] || (a.due ?? '9999').localeCompare(b.due ?? '9999'));

  const unscheduled: Task[] = [];
  for (const task of queue) {
    const slot = free.find(([s, e]) => e - s >= task.minutes);
    if (!slot) { unscheduled.push(task); continue; }
    const start = slot[0], end = start + task.minutes;
    const reason = urgent(task) === 0 ? 'Due now or overdue, so scheduled first' : `${task.priority} priority, fits this free slot`;
    blocks.push({ start: toClock(start), end: toClock(end), title: task.title, kind: 'task', reason });
    const rest = Math.min(end + BREAK, slot[1]);
    if (rest > end) blocks.push({ start: toClock(end), end: toClock(rest), title: 'Break', kind: 'break', reason: 'Recovery time between tasks' });
    slot[0] = rest;
  }
  blocks.sort((a, b) => a.start.localeCompare(b.start));
  return { blocks, unscheduled, free: free.filter(([s, e]) => e - s >= 15) };
}

import { addDays, monthOf, prettyDate } from './dates';
import { monthSummary } from './finance';
import { formatMoney, parseMoney } from './money';
import { planDay, toClock } from './planner';
import type { Data } from './store';
import type { Settings } from './types';

export type Action =
  | { type: 'task'; title: string; due?: string }
  | { type: 'expense'; amount: number; category: string };
export interface Reply { text: string; action?: Action; handled: boolean }

/** Built-in command understanding. Works offline; anything that writes returns an action to confirm. */
export function answer(input: string, data: Data, settings: Settings, today: string): Reply {
  const q = input.trim().toLowerCase();
  const money = (v: number) => formatMoney(v, settings.currency);
  const live = <T extends { deleted?: boolean }>(a: T[]) => a.filter((x) => !x.deleted);
  const tasks = live(data.tasks), events = live(data.events);
  const done = (text: string, action?: Action): Reply => ({ text, action, handled: true });

  const spent = /^(?:spent|add expense)\s+(?:₹|rs\.?\s*)?([\d,.]+)\s*(?:on|for)?\s*(.*)$/.exec(q);
  if (spent) {
    const amount = parseMoney(spent[1]);
    if (!amount) return done('I could not read that amount.');
    const category = spent[2] || 'Other';
    return done(`Add an expense of ${money(amount)} under "${category}"?`, { type: 'expense', amount, category });
  }
  const add = /^(?:add task|add|remind me (?:to|about))\s+(.+?)(?:\s+(today|tomorrow))?$/i.exec(input.trim());
  if (add) {
    const due = add[2] ? (add[2].toLowerCase() === 'today' ? today : addDays(today, 1)) : undefined;
    return done(`Create the task "${add[1]}"${due ? ` due ${prettyDate(due)}` : ''}?`, { type: 'task', title: add[1], due });
  }
  if (/spend|spent|expense/.test(q)) {
    const s = monthSummary(live(data.transactions), monthOf(today));
    const top = Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return done(`This month you spent ${money(s.expense)} and earned ${money(s.income)}.${top.length ? '\nTop: ' + top.map(([c, v]) => `${c} ${money(v)}`).join(', ') : ''}`);
  }
  if (/plan|free|slot|schedule/.test(q)) {
    const date = q.includes('tomorrow') ? addDays(today, 1) : today;
    const plan = planDay(events, tasks, date, settings.workStart, settings.workEnd);
    if (/free|slot/.test(q)) {
      return done(plan.free.length ? `Free on ${prettyDate(date)}: ${plan.free.map(([s, e]) => `${toClock(s)}–${toClock(e)}`).join(', ')}` : `No free time left on ${prettyDate(date)}.`);
    }
    return done(plan.blocks.length ? `Plan for ${prettyDate(date)}:\n` + plan.blocks.map((b) => `${b.start}–${b.end}  ${b.title}`).join('\n') : 'Nothing to plan yet. Add a task or event first.');
  }
  if (/summar|week/.test(q)) {
    const from = addDays(today, -6);
    const finished = tasks.filter((t) => t.completedAt && t.completedAt >= from).length;
    const focus = live(data.focus).filter((f) => f.date >= from).reduce((n, f) => n + f.minutes, 0);
    const out = live(data.transactions).filter((t) => t.kind === 'expense' && t.date >= from && t.date <= today).reduce((n, t) => n + t.amount, 0);
    return done(`Last 7 days: ${finished} tasks completed, ${focus} focus minutes, ${money(out)} spent.`);
  }
  if (/task|pending|not completed|overdue/.test(q)) {
    const open = tasks.filter((t) => t.status !== 'done' && (!q.includes('overdue') || (t.due && t.due < today)));
    return done(open.length ? open.slice(0, 10).map((t) => `• ${t.title}${t.due ? ` (${prettyDate(t.due)})` : ''}`).join('\n') : 'Nothing pending.');
  }
  return { handled: false, text: 'Try: "plan my day tomorrow", "add task pay electricity bill tomorrow", "spent 250 on food", "show my spending", "find a free slot", or "summarize my week".' };
}

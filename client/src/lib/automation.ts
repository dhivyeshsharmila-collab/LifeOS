// Trigger → condition → action engine. evaluate() is pure; runAutomations() applies the results.
import { addDays, monthOf, toISO } from './dates';
import { monthSummary, upcomingRenewals } from './finance';
import { useStore, type Data } from './store';
import type { Automation } from './types';

export interface Effect { key: string; rule: Automation; message: string }

export function evaluate(data: Data, today: string): Effect[] {
  const live = <T extends { deleted?: boolean }>(a: T[]) => a.filter((x) => !x.deleted);
  // A key is recorded once per real-world occurrence, so nothing fires twice.
  const done = new Set(live(data.runs).map((r) => r.key));
  const out: Effect[] = [];
  for (const rule of live(data.automations)) {
    if (rule.enabled !== 'yes') continue;
    const hits: [string, string][] = [];
    if (rule.trigger === 'daily') hits.push([today, '']);
    if (rule.trigger === 'taskOverdue') for (const t of live(data.tasks)) if (t.status !== 'done' && t.due && t.due < today) hits.push([t.id, t.title]);
    if (rule.trigger === 'budgetExceeded') {
      const spent = monthSummary(live(data.transactions), monthOf(today)).byCategory;
      for (const b of live(data.budgets)) if ((spent[b.category] ?? 0) > b.limit) hits.push([`${b.id}:${monthOf(today)}`, b.category]);
    }
    if (rule.trigger === 'subscriptionDue') for (const s of live(data.subscriptions)) for (const r of upcomingRenewals([s], today, rule.value)) hits.push([`${s.id}:${r.date}`, `${s.title} on ${r.date}`]);
    if (rule.trigger === 'bigExpense') for (const t of live(data.transactions)) if (t.kind === 'expense' && t.date >= addDays(today, -7) && t.amount > rule.value * 100) hits.push([t.id, t.category]);
    if (rule.trigger === 'documentExpiring') for (const d of live(data.documents)) if (d.expiry && d.expiry >= today && d.expiry <= addDays(today, rule.value)) hits.push([`${d.id}:${d.expiry}`, `${d.title} expires ${d.expiry}`]);
    for (const [id, detail] of hits) {
      const key = `${rule.id}:${id}`;
      if (!done.has(key)) out.push({ key, rule, message: detail ? `${rule.message}: ${detail}` : rule.message });
    }
  }
  return out;
}

export function runAutomations(now = new Date()): number {
  const today = toISO(now);
  const effects = evaluate(useStore.getState().data, today);
  for (const e of effects) {
    const { add } = useStore.getState();
    let result = e.message;
    if (e.rule.action === 'createTask') add('tasks', { title: e.message, priority: 'medium', status: 'todo', minutes: 30, due: today });
    else if (e.rule.action === 'addToInbox') add('inbox', { text: e.message });
    else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification('LifeOS', { body: e.message }); } catch { result = `${e.message} (this browser blocks direct notifications)`; }
    } else result = `${e.message} (notifications are not allowed)`;
    add('runs', { key: e.key, rule: e.rule.title, result, at: now.toISOString() });
  }
  return effects.length;
}

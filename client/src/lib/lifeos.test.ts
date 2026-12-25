import { describe, expect, it } from 'vitest';
import { answer } from './assistant';
import { addMonths } from './dates';
import { monthSummary, project, streak, toCSV, upcomingRenewals } from './finance';
import { parseMoney } from './money';
import { findConflicts, occursOn, planDay } from './planner';
import { defaultSettings, emptyData } from './store';
import { merge } from './sync';
import type { Event, Task, Txn } from './types';

const event = (p: Partial<Event>): Event => ({ id: 'e', updatedAt: 1, title: 'Meeting', date: '2026-01-05', start: '10:00', end: '11:00', repeat: 'none', ...p });
const task = (p: Partial<Task>): Task => ({ id: 't', updatedAt: 1, title: 'Work', priority: 'medium', status: 'todo', minutes: 60, ...p });

describe('money', () => {
  it('parses into exact minor units', () => {
    expect(parseMoney('1,234.5')).toBe(123450);
    expect(parseMoney('0.1')! + parseMoney('0.2')!).toBe(30);
    for (const bad of ['', '-5', '1.234', 'abc', '1e5']) expect(parseMoney(bad)).toBeNull();
  });
  it('summarises a month', () => {
    const t = (kind: 'income' | 'expense', amount: number, date: string): Txn => ({ id: date + amount, updatedAt: 1, kind, amount, date, category: 'Food' });
    const s = monthSummary([t('income', 10000, '2026-03-01'), t('expense', 2500, '2026-03-31'), t('expense', 999, '2026-04-01')], '2026-03');
    expect(s).toMatchObject({ income: 10000, expense: 2500, balance: 7500, byCategory: { Food: 2500 } });
  });
  it('projects savings of 2000 a month over 6, 12 and 24 months', () => {
    const rows = project({ start: 0, income: 5000000, expense: 3000000, saving: 200000, oneOff: 0, oneOffMonth: 0, months: 24 });
    expect([rows[5].saved, rows[11].saved, rows[23].saved]).toEqual([1200000, 2400000, 4800000]);
    expect(rows[23].total).toBe(24 * 2000000);
  });
  it('keeps month-end renewals on the month end', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    const dates = upcomingRenewals([{ id: 's', updatedAt: 1, title: 'x', amount: 1, cycle: 'monthly', nextDate: '2026-01-31' }], '2026-01-01', 90).map((r) => r.date);
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });
  it('blocks CSV formula injection', () => {
    expect(toCSV([['=1+1']])).toBe('"\'=1+1"');
  });
});

describe('planning', () => {
  it('handles recurrence', () => {
    expect(occursOn(event({ repeat: 'weekly' }), '2026-01-12')).toBe(true);
    expect(occursOn(event({ repeat: 'weekly' }), '2026-01-13')).toBe(false);
    expect(occursOn(event({ repeat: 'daily' }), '2026-01-04')).toBe(false);
    expect(occursOn(event({ date: '2026-01-31', repeat: 'monthly' }), '2026-02-28')).toBe(true);
  });
  it('finds conflicts', () => {
    expect(findConflicts([event({ id: 'a' }), event({ id: 'b', start: '10:30', end: '11:30' })])).toHaveLength(1);
    expect(findConflicts([event({ id: 'a' }), event({ id: 'b', start: '11:00', end: '12:00' })])).toHaveLength(0);
  });
  it('never overlaps events and reports overload', () => {
    const plan = planDay([event({})], [task({ id: '1', minutes: 60 }), task({ id: '2', priority: 'high', minutes: 90 }), task({ id: '3', minutes: 500 })], '2026-01-05', '09:00', '14:00');
    for (let i = 1; i < plan.blocks.length; i++) expect(plan.blocks[i].start >= plan.blocks[i - 1].end).toBe(true);
    expect(plan.blocks.every((b) => b.end <= '14:00')).toBe(true);
    expect(plan.unscheduled.map((t) => t.id)).toEqual(['3']);
  });
  it('counts streaks', () => {
    expect(streak(['2026-01-01', '2026-01-02'], '2026-01-03')).toBe(2);
    expect(streak(['2026-01-01'], '2026-01-03')).toBe(0);
  });
});

describe('assistant and sync', () => {
  const ask = (q: string) => answer(q, emptyData(), defaultSettings, '2026-01-05');
  it('asks before writing', () => {
    expect(ask('add task Pay bill tomorrow').action).toEqual({ type: 'task', title: 'Pay bill', due: '2026-01-06' });
    expect(ask('spent 250 on food').action).toEqual({ type: 'expense', amount: 25000, category: 'food' });
    expect(ask('show my spending this month').action).toBeUndefined();
    expect(ask('what is the meaning of life').handled).toBe(false);
  });
  it('merges with newest write winning', () => {
    const local = { ...emptyData(), tasks: [task({ id: 'a', title: 'local', updatedAt: 5 }), task({ id: 'b', title: 'old', updatedAt: 1 })] };
    const remote = [{ id: 'b', collection: 'tasks', updated_at: 9, data: task({ id: 'b', title: 'new', updatedAt: 9 }) }];
    const { data, push } = merge(local, remote);
    expect(data.tasks.map((t) => t.title).sort()).toEqual(['local', 'new']);
    expect(push.map((p) => p.id)).toEqual(['a']);
  });
});

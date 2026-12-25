import { describe, expect, it } from 'vitest';
import { evaluate } from './automation';
import { fromGoogle, googleId } from './google';
import { translate } from './i18n';
import { parseICS, toICS } from './ics';
import { correlation, decide, lifeBalance, settle } from './insights';
import { receiptTotal } from './ocr';
import { emptyData } from './store';
import type { Automation, Event } from './types';

describe('calendar', () => {
  const e: Event = { id: 'abc', updatedAt: 1, title: 'Gym, legs; day', date: '2026-02-03', start: '07:00', end: '08:00', repeat: 'weekly' };
  it('round-trips ICS', () => {
    expect(parseICS(toICS([e]))[0]).toMatchObject({ title: e.title, date: e.date, start: '07:00', end: '08:00', repeat: 'weekly' });
  });
  it('maps Google events and skips cancelled ones', () => {
    expect(fromGoogle({ id: 'x', summary: 'Holiday', start: { date: '2026-01-26' } })).toMatchObject({ date: '2026-01-26', externalId: 'g:x' });
    expect(fromGoogle({ id: 'y', status: 'cancelled' })).toBeNull();
    expect(googleId(crypto.randomUUID())).toMatch(/^[a-v0-9]{32}$/);
  });
});

describe('automation', () => {
  const rule: Automation = { id: 'r', updatedAt: 1, title: 'Overdue', trigger: 'taskOverdue', value: 3, action: 'addToInbox', message: 'Late', enabled: 'yes' };
  const data = { ...emptyData(), automations: [rule], tasks: [{ id: 't', updatedAt: 1, title: 'Bill', priority: 'high' as const, status: 'todo' as const, minutes: 30, due: '2026-01-01' }] };
  it('fires once per occurrence', () => {
    const [hit] = evaluate(data, '2026-01-05');
    expect(hit.message).toBe('Late: Bill');
    expect(evaluate({ ...data, runs: [{ id: '1', updatedAt: 1, key: hit.key, rule: '', result: '', at: '' }] }, '2026-01-05')).toEqual([]);
    expect(evaluate({ ...data, automations: [{ ...rule, enabled: 'no' }] }, '2026-01-05')).toEqual([]);
  });
});

describe('advanced', () => {
  it('splits bills to the paisa', () => {
    const out = settle([{ amount: 10000, paidBy: 'A', people: 'A, B, C' }]);
    expect(out).toEqual([{ from: 'B', to: 'A', amount: 3333 }, { from: 'C', to: 'A', amount: 3333 }]);
  });
  it('scores decisions by weight', () => {
    expect(decide('Buy, Rent', 'Cost 3: 1, 5\nComfort 1: 5, 3')[0]).toEqual({ name: 'Rent', score: 4.5 });
    expect(decide('Buy, Rent', 'bad line')).toEqual([]);
  });
  it('needs enough data for correlation and balance', () => {
    expect(correlation([[1, 2]])).toBeNull();
    expect(correlation(Array.from({ length: 7 }, (_, i) => [i, 2 * i] as [number, number]))).toBeCloseTo(1);
    expect(lifeBalance(emptyData(), '2026-01-01').score).toBeNull();
  });
  it('reads a receipt total', () => {
    expect(receiptTotal('Item 40.00\nSubtotal 400.00\nGrand Total: Rs 1,234.50\n')).toBe(123450);
    expect(receiptTotal('no numbers here')).toBeNull();
  });
  it('translates to Tamil with an English fallback', () => {
    expect(translate('Tasks', 'ta')).toBe('பணிகள்');
    expect(translate('Unlisted', 'ta')).toBe('Unlisted');
  });
});

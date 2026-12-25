import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useItems, useStore } from '../lib/store';
import { monthOf, prettyDate, today } from '../lib/dates';
import { monthSummary, monthlyCost, project, toCSV, upcomingRenewals } from '../lib/finance';
import { formatMoney, parseMoney } from '../lib/money';
import { download } from '../lib/download';
import { CrudList, CrudPage, type Field } from '../components/Crud';
import { Bar, Card, Empty, Page, Stat } from '../components/ui';

const useMoney = () => {
  const currency = useStore((s) => s.settings.currency);
  return (v: number) => formatMoney(v, currency);
};
const CATEGORIES = ['Food', 'Transport', 'Rent', 'Utilities', 'Shopping', 'Health', 'Education', 'Entertainment', 'Salary', 'Other'];

const txnFields: Field[] = [
  { name: 'kind', label: 'Type', type: 'select', options: ['expense', 'income'] },
  { name: 'amount', label: 'Amount', type: 'money', required: true },
  { name: 'category', label: 'Category', type: 'select', options: CATEGORIES },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'method', label: 'Payment method', type: 'select', options: ['UPI', 'Cash', 'Card', 'Bank transfer'] },
  { name: 'note', label: 'Note' },
];

export function Money() {
  const txns = useItems('transactions');
  const money = useMoney();
  const [month, setMonth] = useState(monthOf(today()));
  const [q, setQ] = useState('');
  const s = monthSummary(txns, month);
  const exportCSV = () => download('transactions.csv', toCSV([
    ['date', 'type', 'category', 'amount', 'method', 'note'],
    ...txns.map((t) => [t.date, t.kind, t.category, (t.amount / 100).toFixed(2), t.method ?? '', t.note ?? '']),
  ]), 'text/csv');

  return (
    <Page title="Expenses & Income" actions={<>
      <input type="month" aria-label="Month" className="field !w-44" value={month} onChange={(e) => setMonth(e.target.value || monthOf(today()))} />
      <button className="btn-ghost" onClick={exportCSV} disabled={txns.length === 0}>Export CSV</button>
    </>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Income" value={money(s.income)} />
        <Stat label="Expense" value={money(s.expense)} />
        <Stat label="Balance" value={money(s.balance)} />
      </div>
      <input className="field" placeholder="Search by category or note" aria-label="Search transactions" value={q} onChange={(e) => setQ(e.target.value)} />
      <CrudList collection="transactions" fields={txnFields} empty="No transactions for this month."
        filter={(t) => monthOf(t.date) === month && `${t.category} ${t.note ?? ''}`.toLowerCase().includes(q.toLowerCase())}
        sort={(a, b) => b.date.localeCompare(a.date)}
        render={(t) => (
          <div className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{t.category}<span className="block text-xs text-mute">{prettyDate(t.date)} · {t.method}{t.note ? ` · ${t.note}` : ''}</span></span>
            <span className={`shrink-0 tabular-nums ${t.kind === 'income' ? 'text-ok' : ''}`}>{t.kind === 'income' ? '+' : '−'}{money(t.amount)}</span>
          </div>
        )} />
    </Page>
  );
}

export function Budgets() {
  const txns = useItems('transactions'), budgets = useItems('budgets');
  const money = useMoney();
  const spent = monthSummary(txns, monthOf(today())).byCategory;
  return (
    <CrudPage title="Budgets" subtitle="Monthly category limits against what you actually spent." collection="budgets" empty="Create your first category budget."
      fields={[
        { name: 'category', label: 'Category', type: 'select', options: CATEGORIES.filter((c) => c !== 'Salary') },
        { name: 'limit', label: 'Monthly limit', type: 'money', required: true },
      ]}
      render={(b) => {
        const used = spent[b.category] ?? 0;
        const duplicate = budgets.filter((x) => x.category === b.category).length > 1;
        return (
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap justify-between gap-x-3"><span>{b.category}</span><span className="text-mute">{money(used)} of {money(b.limit)}</span></div>
            <Bar value={(used / b.limit) * 100} label={b.category} />
            {used > b.limit && <p className="text-xs text-bad">Over by {money(used - b.limit)}</p>}
            {duplicate && <p className="text-xs text-warn">This category has more than one budget.</p>}
          </div>
        );
      }} />
  );
}

export function Savings() {
  const money = useMoney();
  return (
    <CrudPage title="Savings Goals" collection="savings" empty="No savings goals yet."
      fields={[
        { name: 'title', label: 'Goal', required: true },
        { name: 'target', label: 'Target amount', type: 'money', required: true },
        { name: 'saved', label: 'Saved so far', type: 'money' },
        { name: 'deadline', label: 'Target date', type: 'date' },
      ]}
      render={(g) => (
        <div className="space-y-1 text-sm">
          <div className="flex flex-wrap justify-between gap-x-3"><span>{g.title}</span><span className="text-mute">{money(g.saved)} of {money(g.target)}</span></div>
          <Bar value={(g.saved / g.target) * 100} label={g.title} />
          {g.deadline && <p className="text-xs text-mute">By {prettyDate(g.deadline)} · {money(Math.max(0, g.target - g.saved))} to go</p>}
        </div>
      )} />
  );
}

export function Subscriptions() {
  const subs = useItems('subscriptions');
  const money = useMoney();
  const upcoming = upcomingRenewals(subs, today(), 60);
  return (
    <CrudPage title="Subscription Radar" subtitle="Recurring bills and your money calendar." collection="subscriptions" empty="Add a subscription or recurring bill."
      fields={[
        { name: 'title', label: 'Name', required: true },
        { name: 'amount', label: 'Amount', type: 'money', required: true },
        { name: 'cycle', label: 'Billing', type: 'select', options: ['monthly', 'yearly'] },
        { name: 'nextDate', label: 'Next payment', type: 'date', required: true },
      ]}
      render={(s) => <div className="flex justify-between gap-3 text-sm"><span className="min-w-0 break-words">{s.title}<span className="block text-xs text-mute">{s.cycle}</span></span><span className="shrink-0">{money(s.amount)}</span></div>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat label="Per month" value={money(monthlyCost(subs))} />
        <Stat label="Per year (estimate)" value={money(monthlyCost(subs) * 12)} />
      </div>
      <Card title="Money calendar: next 60 days">
        {upcoming.length === 0 ? <Empty>No upcoming payments.</Empty> : (
          <ul className="space-y-2 text-sm">{upcoming.map((u, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 break-words"><span className="text-mute">{prettyDate(u.date)}</span> · {u.title}</span><span className="shrink-0">{money(u.amount)}</span></li>)}</ul>
        )}
      </Card>
    </CrudPage>
  );
}

export function Twin() {
  const money = useMoney();
  const txns = useItems('transactions');
  const actual = monthSummary(txns, monthOf(today()));
  const [form, setForm] = useState({
    start: '0', income: String(actual.income / 100 || 50000), expense: String(actual.expense / 100 || 30000),
    saving: '2000', oneOff: '0', oneOffMonth: '3', months: '24',
  });
  const num = (v: string) => parseMoney(v) ?? 0;
  const months = Math.min(120, Math.max(1, Math.round(Number(form.months) || 1)));
  const base = { start: num(form.start), income: num(form.income), expense: num(form.expense), saving: num(form.saving), oneOff: num(form.oneOff), oneOffMonth: Number(form.oneOffMonth) || 0, months };
  const plan = project(base);
  // Conservative case: 10% lower income and 10% higher expenses.
  const careful = project({ ...base, income: Math.round(base.income * 0.9), expense: Math.round(base.expense * 1.1) });
  const chart = plan.map((p, i) => ({ month: p.month, Planned: p.total / 100, Conservative: careful[i].total / 100 }));
  const labels: [keyof typeof form, string][] = [['start', 'Current balance'], ['income', 'Monthly income'], ['expense', 'Monthly expenses'], ['saving', 'Monthly savings'], ['oneOff', 'One-off expense'], ['oneOffMonth', 'One-off in month'], ['months', 'Months to project']];

  return (
    <Page title="Financial Digital Twin" subtitle="Estimates only. No interest, returns or inflation are assumed, and this is not financial advice.">
      <Card title="Assumptions">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {labels.map(([k, label]) => <label key={k} className="min-w-0 text-xs text-mute"><span className="mb-1 block">{label}</span><input className="field" inputMode="decimal" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>)}
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[6, 12, 24].map((m) => <Stat key={m} label={`Savings after ${m} months`} value={money(base.saving * m)} />)}
      </div>
      <Card title="Projected total balance">
        <div className="h-64 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chart} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} />
              <YAxis stroke="#94A3B8" fontSize={11} width={52} tickFormatter={(v: number) => new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(v)} />
              <Tooltip contentStyle={{ background: '#171A21', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
              <Area dataKey="Planned" stroke="#CBD5E1" fill="#CBD5E1" fillOpacity={0.12} />
              <Area dataKey="Conservative" stroke="#A78BFA" fill="#A78BFA" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-mute">After {months} months: planned {money(plan.at(-1)!.total)}, conservative {money(careful.at(-1)!.total)}.</p>
      </Card>
    </Page>
  );
}

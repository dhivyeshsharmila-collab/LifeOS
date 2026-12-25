import { useState } from 'react';
import { useItems, useStore } from '../lib/store';
import { prettyDate, today } from '../lib/dates';
import { achievements, decide, declutter, goalConflicts, lifeBalance, names, patterns, profile, settle, timeline } from '../lib/insights';
import { formatMoney, sum } from '../lib/money';
import { download } from '../lib/download';
import { CrudPage } from '../components/Crud';
import { Bar, Card, Empty, Page, Stat } from '../components/ui';

const List = ({ items, empty }: { items: string[]; empty: string }) =>
  items.length ? <ul className="space-y-2 text-sm">{items.map((t, i) => <li key={i} className="break-words rounded-lg bg-white/5 p-2">{t}</li>)}</ul> : <Empty>{empty}</Empty>;

export function Insights() {
  const data = useStore((s) => s.data);
  const now = today();
  const balance = lifeBalance(data, now);
  const open = data.tasks.filter((t) => !t.deleted && t.status !== 'done');
  const doneToday = data.tasks.filter((t) => !t.deleted && t.completedAt === now);
  const tomorrow = [...open].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')).slice(0, 3);
  const learned = profile(data);
  return (
    <Page title="Insights" subtitle="Calculated from your records. Patterns show correlation, not cause.">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Life Balance Score">
          <p className="mb-3 text-4xl font-semibold">{balance.score ?? '—'}<span className="text-base text-mute"> / 100</span></p>
          <div className="space-y-2">{balance.areas.map(([name, v]) => <div key={name}><div className="mb-1 flex justify-between text-xs"><span>{name}</span><span className="text-mute">{v ?? 'no data'}</span></div><Bar value={v ?? 0} label={name} /></div>)}</div>
        </Card>
        <Card title="Daily shutdown">
          <p className="mb-2 text-sm">{doneToday.length} done today, {open.length} still open.</p>
          <p className="mb-2 text-xs text-mute">Suggested priorities for tomorrow</p>
          <List items={tomorrow.map((t) => t.title)} empty="Nothing left over." />
        </Card>
        <Card title="Goal conflicts"><List items={goalConflicts(data, now)} empty="No conflicts found." /></Card>
        <Card title="Digital declutter"><List items={declutter(data, now)} empty="Nothing to clean up." /></Card>
        <Card title="Pattern discovery">
          <ul className="space-y-2 text-sm">{patterns(data).map((p) => <li key={p.name} className="flex justify-between gap-3"><span>{p.name}</span><span className="text-right text-mute">{p.r === null ? 'need 7+ days' : `${Math.abs(p.r) < 0.3 ? 'weak' : Math.abs(p.r) < 0.6 ? 'moderate' : 'strong'} (r = ${p.r.toFixed(2)})`}</span></li>)}</ul>
        </Card>
        <Card title="Life Twin: what LifeOS has learned" extra={<button className="btn-ghost" onClick={() => download('lifeos-profile.json', JSON.stringify(learned, null, 2), 'application/json')}>Export</button>}>
          <dl className="space-y-2 text-sm">{learned.map((l) => <div key={l.label}><dt className="text-xs text-mute">{l.label}</dt><dd>{l.value}</dd></div>)}</dl>
          <p className="mt-3 text-xs text-mute">Nothing extra is stored. Delete records and this updates.</p>
        </Card>
      </div>
    </Page>
  );
}

export function Timeline() {
  const data = useStore((s) => s.data);
  const [month, setMonth] = useState(today().slice(0, 7));
  const moments = timeline(data).filter((m) => m.date.startsWith(month));
  return (
    <Page title="Timeline" subtitle="Replay your days and see your achievements."
      actions={<input type="month" aria-label="Month" className="field !w-44" value={month} onChange={(e) => setMonth(e.target.value || today().slice(0, 7))} />}>
      <Card title="Achievement Passport"><List items={achievements(data)} empty="Complete a goal, savings target or course to see it here." /></Card>
      <Card title="Life Replay">
        {moments.length === 0 ? <Empty>No activity in this month.</Empty> : (
          <ol className="space-y-3 border-l border-white/10 pl-4">{moments.map((m, i) => <li key={i} className="text-sm"><span className="text-xs text-mute">{prettyDate(m.date)} · {m.kind}</span><p className="break-words">{m.title}</p></li>)}</ol>
        )}
      </Card>
    </Page>
  );
}

export function LifeGraph() {
  const goals = useItems('goals'), tasks = useItems('tasks'), habits = useItems('habits'), savings = useItems('savings'), learning = useItems('learning');
  const groups = [['Goals', goals], ['Tasks', tasks], ['Habits', habits], ['Savings', savings], ['Learning', learning]] as const;
  const [picked, setPicked] = useState<string | null>(null);
  const shown = groups.find(([n]) => n === picked)?.[1] ?? [];
  return (
    <Page title="Life Graph" subtitle="Tap a circle to see what is inside it.">
      <Card>
        <svg viewBox="0 0 320 320" className="mx-auto w-full max-w-md" role="group" aria-label="Life graph">
          {groups.map(([name, items], i) => {
            const a = (i / groups.length) * 2 * Math.PI - Math.PI / 2;
            const x = 160 + 110 * Math.cos(a), y = 160 + 110 * Math.sin(a);
            return (
              <g key={name} className="cursor-pointer" tabIndex={0} role="button" aria-label={`${name}: ${items.length}`} onClick={() => setPicked(name)} onKeyDown={(e) => { if (e.key === 'Enter') setPicked(name); }}>
                <line x1="160" y1="160" x2={x} y2={y} stroke="rgba(203,213,225,0.25)" />
                <circle cx={x} cy={y} r="38" fill="#171A21" stroke={picked === name ? '#A78BFA' : '#CBD5E1'} />
                <text x={x} y={y - 3} textAnchor="middle" fill="#F8FAFC" fontSize="11">{name}</text>
                <text x={x} y={y + 14} textAnchor="middle" fill="#94A3B8" fontSize="12">{items.length}</text>
              </g>
            );
          })}
          <circle cx="160" cy="160" r="30" fill="#CBD5E1" /><text x="160" y="164" textAnchor="middle" fontSize="12" fill="#08090C">You</text>
        </svg>
      </Card>
      {picked && <Card title={picked}><List items={shown.map((s) => s.title)} empty="Nothing here yet." /></Card>}
    </Page>
  );
}

export function Decisions() {
  return (
    <CrudPage title="Decisions" subtitle="Weighted comparison. You choose the weights; the maths only adds them up." collection="decisions" empty="No decisions yet."
      fields={[
        { name: 'title', label: 'Decision', required: true },
        { name: 'options', label: 'Options, comma separated (e.g. Buy, Rent)', required: true },
        { name: 'scores', label: 'One line per factor: name weight: score per option (e.g. Cost 3: 2, 4)', type: 'textarea', required: true },
      ]}
      render={(d) => {
        const result = decide(d.options, d.scores);
        return (
          <div className="text-sm">
            <p className="font-medium">{d.title}</p>
            {result.length ? <ol className="mt-1">{result.map((r, i) => <li key={r.name} className={i === 0 ? 'text-ok' : 'text-mute'}>{r.name}: {r.score}</li>)}</ol> : <p className="text-warn">Check the factor lines: one score per option.</p>}
          </div>
        );
      }} />
  );
}

export function TimeBudget() {
  const items = useItems('timebudgets');
  const planned = sum(items.map((i) => i.planned));
  return (
    <CrudPage title="Time Budget" subtitle="Plan your 168-hour week like money." collection="timebudgets" empty="Add an activity."
      fields={[
        { name: 'activity', label: 'Activity', required: true },
        { name: 'planned', label: 'Planned hours per week', type: 'number', min: 0, max: 168, required: true },
        { name: 'actual', label: 'Actual hours this week', type: 'number', min: 0, max: 168, initial: '0' },
      ]}
      render={(t) => <div className="space-y-1 text-sm"><div className="flex justify-between gap-3"><span className="break-words">{t.activity}</span><span className="text-mute">{t.actual} / {t.planned} h</span></div><Bar value={t.planned ? (t.actual / t.planned) * 100 : 0} label={t.activity} /></div>}>
      <Stat label="Unplanned hours this week" value={Math.round((168 - planned) * 100) / 100} />
    </CrudPage>
  );
}

export function SharedExpenses() {
  const bills = useItems('shared');
  const currency = useStore((s) => s.settings.currency);
  const money = (v: number) => formatMoney(v, currency);
  return (
    <CrudPage title="Shared Expenses" subtitle="Split bills equally and settle up." collection="shared" empty="No shared bills."
      fields={[
        { name: 'title', label: 'Bill', required: true },
        { name: 'amount', label: 'Amount', type: 'money', required: true },
        { name: 'paidBy', label: 'Paid by', required: true },
        { name: 'people', label: 'Split between (comma separated, include payer if sharing)', required: true },
        { name: 'date', label: 'Date', type: 'date', required: true },
      ]}
      render={(b) => <div className="text-sm"><div className="flex justify-between gap-3"><span className="break-words">{b.title}</span><span>{money(b.amount)}</span></div><p className="text-xs text-mute">{b.paidBy} paid · split {names(b.people).length} ways</p></div>}>
      <Card title="Settle up"><List items={settle(bills).map((s) => `${s.from} pays ${s.to} ${money(s.amount)}`)} empty="Everyone is settled." /></Card>
    </CrudPage>
  );
}

export function Contacts() {
  return (
    <CrudPage title="Contacts" collection="contacts" empty="No contacts yet."
      fields={[{ name: 'title', label: 'Name', required: true }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'relation', label: 'Relation', type: 'select', options: ['Family', 'Friend', 'Work', 'Other'] }, { name: 'birthday', label: 'Birthday', type: 'date' }]}
      render={(c) => <div className="text-sm">{c.title} <span className="text-mute">· {c.relation}</span><p className="break-all text-xs text-mute">{[c.phone, c.email, c.birthday && `Birthday ${prettyDate(c.birthday)}`].filter(Boolean).join(' · ')}</p></div>} />
  );
}

export function Travel() {
  const currency = useStore((s) => s.settings.currency);
  return (
    <CrudPage title="Travel" collection="trips" empty="No trips planned."
      fields={[{ name: 'title', label: 'Destination', required: true }, { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'cost', label: 'Estimated cost', type: 'money' }, { name: 'status', label: 'Status', type: 'select', options: ['Idea', 'Planned', 'Booked', 'Done'] }]}
      render={(t) => <div className="flex justify-between gap-3 text-sm"><span className="break-words">{t.title}<span className="block text-xs text-mute">{prettyDate(t.date)} · {t.status}</span></span><span>{formatMoney(t.cost, currency)}</span></div>} />
  );
}

export function Learning() {
  return (
    <CrudPage title="Learning" collection="learning" empty="Add a course, book or certification."
      fields={[{ name: 'title', label: 'Title', required: true }, { name: 'kind', label: 'Type', type: 'select', options: ['Course', 'Book', 'Certification', 'Skill'] }, { name: 'progress', label: 'Progress %', type: 'number', min: 0, max: 100, initial: '0' }, { name: 'hours', label: 'Hours spent', type: 'number', min: 0, initial: '0' }]}
      render={(l) => <div className="space-y-1 text-sm"><div className="flex justify-between gap-3"><span className="break-words">{l.title}</span><span className="text-mute">{l.progress}%</span></div><Bar value={l.progress} label={l.title} /><p className="text-xs text-mute">{l.kind} · {l.hours} h</p></div>} />
  );
}

export function Career() {
  return (
    <CrudPage title="Career" subtitle="Track opportunities you add yourself." collection="career" empty="No opportunities yet."
      fields={[{ name: 'title', label: 'Role or opportunity', required: true }, { name: 'company', label: 'Organisation' }, { name: 'stage', label: 'Stage', type: 'select', options: ['Interested', 'Applied', 'Interview', 'Offer', 'Closed'] }, { name: 'date', label: 'Next step date', type: 'date' }]}
      render={(c) => <div className="text-sm">{c.title}<p className="text-xs text-mute">{[c.company, c.stage, c.date && prettyDate(c.date)].filter(Boolean).join(' · ')}</p></div>} />
  );
}

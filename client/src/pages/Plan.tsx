import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useItems, useStore } from '../lib/store';
import { addDays, addMonths, fromISO, prettyDate, toISO, today } from '../lib/dates';
import { findConflicts, occursOn, planDay } from '../lib/planner';
import { CrudList, ItemForm, type Field } from '../components/Crud';
import { Card, Empty, Page } from '../components/ui';
import { apiPost } from '../lib/api';
import type { Status, Task } from '../lib/types';

const taskFields: Field[] = [
  { name: 'title', label: 'Task', required: true },
  { name: 'priority', label: 'Priority', type: 'select', options: ['medium', 'high', 'low'] },
  { name: 'due', label: 'Due date', type: 'date' },
  { name: 'minutes', label: 'Estimated minutes', type: 'number', min: 5, max: 600, initial: '30' },
  { name: 'project', label: 'Project' },
];
const COLUMNS: [Status, string][] = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']];

export function Tasks() {
  const tasks = useItems('tasks');
  const update = useStore((s) => s.update);
  const [view, setView] = useState<'list' | 'board'>('list');
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  async function breakDown(t: Task) {
    setNote('Asking Gemini…');
    try {
      const { steps } = await apiPost<{ steps: { title: string; minutes: number }[] }>('/api/ai/breakdown', { task: t.title });
      if (!confirm(`Add these steps?\n\n${steps.map((s) => `• ${s.title} (${s.minutes} min)`).join('\n')}`)) return setNote('');
      const { add } = useStore.getState();
      steps.forEach((s) => add('tasks', { title: s.title, minutes: s.minutes, priority: t.priority, due: t.due, status: 'todo', project: t.title.slice(0, 60) }));
      setNote('Steps added.');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'AI is unavailable.');
    }
  }
  const match = (t: Task) => `${t.title} ${t.project ?? ''}`.toLowerCase().includes(q.toLowerCase());
  const move = (t: Task, status: Status) => update('tasks', t.id, { status, completedAt: status === 'done' ? today() : undefined });
  const row = (t: Task) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1 basis-40">
        <p className={`break-words text-sm ${t.status === 'done' ? 'text-mute line-through' : ''}`}>{t.title}</p>
        <p className="text-xs text-mute">{t.priority} · {t.minutes} min{t.project ? ` · ${t.project}` : ''}{t.due ? ` · due ${prettyDate(t.due)}` : ''}</p>
      </div>
      {t.status !== 'done' && <button className="btn-ghost" title="Sends this task title to Google Gemini" onClick={() => void breakDown(t)}>Break down</button>}
      <select aria-label={`Status of ${t.title}`} className="field !w-36" value={t.status} onChange={(e) => move(t, e.target.value as Status)}>
        {COLUMNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );

  return (
    <Page title="Tasks" subtitle="List and board views. On desktop, drag cards between columns."
      actions={<>{(['list', 'board'] as const).map((v) => <button key={v} className={view === v ? 'btn-primary' : 'btn-ghost'} onClick={() => setView(v)}>{v === 'list' ? 'List' : 'Board'}</button>)}</>}>
      {note && <p role="status" className="rounded-xl bg-white/10 p-3 text-sm">{note}</p>}
      <input className="field" placeholder="Search tasks or projects" aria-label="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
      {view === 'list' ? (
        <CrudList collection="tasks" fields={taskFields} extra={{ status: 'todo' }} filter={match} empty="No tasks yet."
          sort={(a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.due ?? '9999').localeCompare(b.due ?? '9999')} render={row} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map(([status, label]) => (
            <div key={status} onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
              const t = tasks.find((x) => x.id === e.dataTransfer.getData('text/plain'));
              if (t) move(t, status);
            }}>
              <Card title={label} className="h-full">
                <ul className="space-y-2">
                  {tasks.filter((t) => t.status === status && match(t)).map((t) => (
                    <li key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className="cursor-grab rounded-xl bg-white/5 p-3">{row(t)}</li>
                  ))}
                </ul>
              </Card>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}

const eventFields: Field[] = [
  { name: 'title', label: 'Event', required: true },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'start', label: 'Start', type: 'time', required: true, initial: '10:00' },
  { name: 'end', label: 'End', type: 'time', required: true, initial: '11:00' },
  { name: 'repeat', label: 'Repeat', type: 'select', options: ['none', 'daily', 'weekly', 'monthly'] },
];

export function Calendar() {
  const events = useItems('events');
  const { add, remove } = useStore.getState();
  const [selected, setSelected] = useState(today());
  const first = `${selected.slice(0, 7)}-01`;
  const gridStart = addDays(first, -fromISO(first).getDay());
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const onDay = events.filter((e) => occursOn(e, selected)).sort((a, b) => a.start.localeCompare(b.start));
  const conflicts = findConflicts(onDay);

  return (
    <Page title="Calendar" subtitle="Month view with recurring events and conflict warnings.">
      <Card title={fromISO(first).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
        extra={<div className="flex gap-1">
          <button className="btn-icon" aria-label="Previous month" onClick={() => setSelected(addMonths(first, -1))}><ChevronLeft size={18} /></button>
          <button className="btn-ghost" onClick={() => setSelected(today())}>Today</button>
          <button className="btn-icon" aria-label="Next month" onClick={() => setSelected(addMonths(first, 1))}><ChevronRight size={18} /></button>
        </div>}>
        <div className="grid grid-cols-7 gap-1 text-center">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i} className="py-1 text-xs text-mute">{d}</div>)}
          {days.map((d) => {
            const count = events.filter((e) => occursOn(e, d)).length;
            return (
              <button key={d} onClick={() => setSelected(d)} aria-label={`${prettyDate(d)}, ${count} events`} aria-pressed={d === selected}
                className={`flex h-12 min-w-0 flex-col items-center justify-center rounded-lg text-sm sm:h-16 ${d === selected ? 'bg-silver text-bg' : 'hover:bg-white/10'} ${d.slice(0, 7) !== first.slice(0, 7) ? 'opacity-35' : ''} ${d === today() ? 'ring-1 ring-accent' : ''}`}>
                <span>{Number(d.slice(8))}</span>
                <span className={`mt-1 h-1.5 w-1.5 rounded-full ${count ? 'bg-accent' : 'bg-transparent'}`} />
              </button>
            );
          })}
        </div>
      </Card>
      <Card title={`Events on ${prettyDate(selected)}`}>
        {conflicts.map(([a, b]) => <p key={a.id + b.id} role="alert" className="mb-2 rounded-lg bg-warn/10 p-2 text-sm text-warn">Conflict: “{a.title}” overlaps “{b.title}”.</p>)}
        {onDay.length === 0 ? <Empty>No events on this day.</Empty> : (
          <ul className="divide-y divide-white/10">{onDay.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="shrink-0 tabular-nums text-mute">{e.start}–{e.end}</span>
              <span className="min-w-0 flex-1 break-words">{e.title}{e.repeat !== 'none' && <span className="text-mute"> · {e.repeat}</span>}</span>
              <button className="btn-ghost" onClick={() => { if (confirm(e.repeat === 'none' ? 'Delete this event?' : 'Delete the whole series?')) remove('events', e.id); }}>Delete</button>
            </li>
          ))}</ul>
        )}
      </Card>
      <Card title="New event">
        <EventForm fields={eventFields} day={selected} onSubmit={(v) => {
          if (String(v.end) <= String(v.start)) return 'End time must be after start time.';
          if (events.some((e) => e.title === v.title && e.date === v.date && e.start === v.start)) return 'This event already exists.';
          add('events', v as never);
          setSelected(String(v.date));
        }} />
      </Card>
    </Page>
  );
}

function EventForm({ fields, day, onSubmit }: { fields: Field[]; day: string; onSubmit: (v: Record<string, unknown>) => string | void }) {
  const initial = { title: '', date: day, start: '10:00', end: '11:00', repeat: 'none' };
  const [n, setN] = useState(0);
  return <ItemForm key={`${day}-${n}`} fields={fields} initial={initial} submitLabel="Add event"
    onSubmit={(v) => { const problem = onSubmit(v); if (!problem) setN(n + 1); return problem; }} />;
}

export function Planner() {
  const events = useItems('events'), tasks = useItems('tasks');
  const settings = useStore((s) => s.settings);
  const [date, setDate] = useState(today());
  const plan = planDay(events, tasks, date, settings.workStart, settings.workEnd);
  const tone = { event: 'border-l-silver', task: 'border-l-accent', break: 'border-l-white/10' };

  return (
    <Page title="AI Day Architect" subtitle={`Rule-based schedule between ${settings.workStart} and ${settings.workEnd}. Change hours in Settings.`}
      actions={<input type="date" aria-label="Plan date" className="field !w-44" value={date} onChange={(e) => setDate(e.target.value || toISO(new Date()))} />}>
      <Card title="Suggested schedule">
        {plan.blocks.length === 0 ? <Empty>Add tasks or events and your day will be planned here.</Empty> : (
          <ol className="space-y-2">{plan.blocks.map((b, i) => (
            <li key={i} className={`flex gap-3 rounded-xl border-l-4 bg-white/5 p-3 ${tone[b.kind]}`}>
              <span className="w-24 shrink-0 text-xs tabular-nums text-mute sm:text-sm">{b.start}–{b.end}</span>
              <span className="min-w-0"><span className="block break-words text-sm">{b.title}</span><span className="block text-xs text-mute">{b.reason}</span></span>
            </li>
          ))}</ol>
        )}
      </Card>
      {plan.unscheduled.length > 0 && (
        <Card title="Did not fit (overloaded day)">
          <ul className="space-y-1 text-sm text-warn">{plan.unscheduled.map((t) => <li key={t.id}>{t.title} · {t.minutes} min</li>)}</ul>
        </Card>
      )}
    </Page>
  );
}

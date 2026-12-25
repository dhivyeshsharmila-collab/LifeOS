import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useItems, useStore } from '../lib/store';
import { addDays, fromISO, prettyDate, today } from '../lib/dates';
import { streak } from '../lib/finance';
import { formatMoney, sum } from '../lib/money';
import { CrudPage, type Field } from '../components/Crud';
import { Bar, Card, Empty, Page, Stat } from '../components/ui';

export function Goals() {
  return (
    <CrudPage title="Goals" collection="goals" empty="Set a long-term goal."
      fields={[
        { name: 'title', label: 'Goal', required: true },
        { name: 'area', label: 'Life area', type: 'select', options: ['Career', 'Health', 'Finance', 'Learning', 'Family', 'Personal'] },
        { name: 'progress', label: 'Progress %', type: 'number', min: 0, max: 100, initial: '0' },
        { name: 'deadline', label: 'Deadline', type: 'date' },
      ]}
      render={(g) => (
        <div className="space-y-1 text-sm">
          <div className="flex justify-between gap-3"><span className="min-w-0 break-words">{g.title}</span><span className="text-mute">{g.progress}%</span></div>
          <Bar value={g.progress} label={g.title} />
          <p className={`text-xs ${g.deadline && g.deadline < today() && g.progress < 100 ? 'text-bad' : 'text-mute'}`}>{g.area}{g.deadline ? ` · due ${prettyDate(g.deadline)}` : ''}</p>
        </div>
      )} />
  );
}

export function Habits() {
  const update = useStore((s) => s.update);
  const now = today();
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6));
  return (
    <CrudPage title="Habits" subtitle="Tap a day to mark it done." collection="habits" extra={{ log: [] }} empty="Add a habit to start a streak."
      fields={[{ name: 'title', label: 'Habit', required: true }]}
      render={(h) => (
        <div>
          <p className="text-sm">{h.title} <span className="text-mute">· {streak(h.log, now)} day streak</span></p>
          <div className="mt-2 grid max-w-sm grid-cols-7 gap-1">
            {week.map((d) => {
              const done = h.log.includes(d);
              return (
                <button key={d} aria-pressed={done} aria-label={`${h.title} on ${prettyDate(d)}`}
                  onClick={() => update('habits', h.id, { log: done ? h.log.filter((x) => x !== d) : [...h.log, d] })}
                  className={`flex h-11 flex-col items-center justify-center rounded-lg text-[11px] ${done ? 'bg-ok/20 text-ok' : 'bg-white/5 text-mute'}`}>
                  {fromISO(d).toLocaleDateString('en-IN', { weekday: 'narrow' })}
                  {done ? <Check size={13} /> : <span>{Number(d.slice(8))}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )} />
  );
}

export function Focus() {
  const sessions = useItems('focus');
  const add = useStore((s) => s.add);
  const [length, setLength] = useState(25);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(25 * 60);
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => {
      // based on the clock, so background tabs stay accurate
      const seconds = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        setEndsAt(null);
        add('focus', { date: today(), minutes: length, label: label || 'Focus session' });
        setLeft(length * 60);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [endsAt, length, label, add]);

  const running = endsAt !== null;
  const choose = (m: number) => { setLength(m); setLeft(m * 60); };

  return (
    <Page title="Focus Room" subtitle="Completed sessions are saved. Keep this page open while the timer runs.">
      <Card className="text-center">
        <p className="py-6 text-6xl font-light tabular-nums sm:text-8xl" role="timer">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</p>
        <div className="mx-auto max-w-sm space-y-3">
          <input className="field" placeholder="What are you working on?" aria-label="Session label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <div className="flex justify-center gap-2">{[15, 25, 50].map((m) => <button key={m} disabled={running} className={length === m ? 'btn-primary' : 'btn-ghost'} onClick={() => choose(m)}>{m}m</button>)}</div>
          <button className="btn-primary w-full" onClick={() => { if (running) { setEndsAt(null); } else { setEndsAt(Date.now() + left * 1000); } }}>{running ? 'Pause' : 'Start'}</button>
          {left !== length * 60 && !running && <button className="btn-ghost w-full" onClick={() => choose(length)}>Reset</button>}
        </div>
      </Card>
      <Card title="History">
        {sessions.length === 0 ? <Empty>No sessions yet.</Empty> : (
          <ul className="space-y-2 text-sm">{[...sessions].reverse().slice(0, 10).map((s) => <li key={s.id} className="flex justify-between gap-3"><span className="min-w-0 break-words">{s.label}</span><span className="shrink-0 text-mute">{prettyDate(s.date)} · {s.minutes} min</span></li>)}</ul>
        )}
      </Card>
    </Page>
  );
}

const scale = (name: string, label: string): Field => ({ name, label, type: 'number', min: 1, max: 5, initial: '3' });
export function Wellness() {
  return (
    <CrudPage title="Wellness & Fitness" subtitle="Self-reported tracking, not medical advice." collection="wellness" empty="Log your first check-in."
      sort={(a, b) => b.date.localeCompare(a.date)}
      fields={[
        { name: 'date', label: 'Date', type: 'date', required: true },
        scale('mood', 'Mood (1–5)'), scale('energy', 'Energy (1–5)'),
        { name: 'sleep', label: 'Sleep hours', type: 'number', min: 0, max: 24, initial: '7' },
        { name: 'water', label: 'Water (glasses)', type: 'number', min: 0, max: 40, initial: '8' },
        { name: 'exercise', label: 'Exercise minutes', type: 'number', min: 0, max: 1440, initial: '0' },
      ]}
      render={(w) => <div className="text-sm">{prettyDate(w.date)}<p className="text-xs text-mute">Mood {w.mood} · Energy {w.energy} · Sleep {w.sleep}h · Water {w.water} · Exercise {w.exercise} min</p></div>} />
  );
}

export function Notes() {
  const [q, setQ] = useState('');
  return (
    <CrudPage title="Smart Notes" collection="notes" empty="No matching notes."
      filter={(n) => `${n.title} ${n.body} ${n.tags ?? ''}`.toLowerCase().includes(q.toLowerCase())}
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'tags', label: 'Tags' },
        { name: 'body', label: 'Note', type: 'textarea', required: true },
      ]}
      render={(n) => <div><p className="text-sm font-medium">{n.title} {n.tags && <span className="text-xs text-accent">{n.tags}</span>}</p><p className="whitespace-pre-wrap text-sm text-mute">{n.body}</p></div>}>
      <input className="field" placeholder="Search notes" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />
    </CrudPage>
  );
}

export function Shopping() {
  const items = useItems('shopping');
  const { update, settings } = useStore();
  const money = (v: number) => formatMoney(v, settings.currency);
  return (
    <CrudPage title="Shopping Planner" collection="shopping" extra={{ bought: 'no' }} empty="Your list is empty."
      fields={[{ name: 'title', label: 'Item', required: true }, { name: 'price', label: 'Estimated price', type: 'money' }]}
      render={(i) => (
        <label className="flex min-h-10 items-center gap-3 text-sm">
          <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#A78BFA]" checked={i.bought === 'yes'} onChange={(e) => update('shopping', i.id, { bought: e.target.checked ? 'yes' : 'no' })} />
          <span className={`min-w-0 flex-1 break-words ${i.bought === 'yes' ? 'text-mute line-through' : ''}`}>{i.title}</span>
          <span className="shrink-0">{money(i.price)}</span>
        </label>
      )}>
      <Stat label="Still to buy (estimate)" value={money(sum(items.filter((i) => i.bought === 'no').map((i) => i.price)))} />
    </CrudPage>
  );
}

export function LifeInbox() {
  const { add, remove } = useStore.getState();
  return (
    <CrudPage title="Life Inbox" subtitle="Capture anything now, sort it later." collection="inbox" empty="Inbox zero."
      fields={[{ name: 'text', label: 'Idea, reminder or thought', required: true }]}
      render={(i) => (
        <div className="space-y-2">
          <p className="text-sm">{i.text}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => { add('tasks', { title: i.text, priority: 'medium', status: 'todo', minutes: 30 }); remove('inbox', i.id); }}>Make task</button>
            <button className="btn-ghost" onClick={() => { add('notes', { title: i.text.slice(0, 60), body: i.text }); remove('inbox', i.id); }}>Make note</button>
          </div>
        </div>
      )} />
  );
}

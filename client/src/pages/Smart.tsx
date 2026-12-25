import { useState, type FormEvent } from 'react';
import { Bar as ChartBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useItems, useStore } from '../lib/store';
import { addDays, addMonths, fromISO, monthOf, today } from '../lib/dates';
import { answer, type Action } from '../lib/assistant';
import { monthSummary } from '../lib/finance';
import { sum } from '../lib/money';
import { apiPost } from '../lib/api';
import { Card, Page, Stat } from '../components/ui';

interface Message { from: 'you' | 'lifeos'; text: string; action?: Action; state?: 'added' | 'dismissed' }

export function Assistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [useAI, setUseAI] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    const { data, settings } = useStore.getState();
    const reply = answer(text, data, settings, today());
    setMessages((m) => [...m, { from: 'you', text }]);
    if (!reply.handled && useAI) {
      setBusy(true);
      try {
        const { text: ai } = await apiPost<{ text: string }>('/api/ai/chat', { message: text });
        setMessages((m) => [...m, { from: 'lifeos', text: ai }]);
      } catch (err) {
        setMessages((m) => [...m, { from: 'lifeos', text: `${err instanceof Error ? err.message : 'AI is unavailable.'}\n\n${reply.text}` }]);
      } finally {
        setBusy(false);
      }
    } else setMessages((m) => [...m, { from: 'lifeos', text: reply.text, action: reply.action }]);
  }

  function resolve(index: number, action: Action, accept: boolean) {
    if (accept) {
      const { add } = useStore.getState();
      if (action.type === 'task') add('tasks', { title: action.title, due: action.due, priority: 'medium', status: 'todo', minutes: 30 });
      else add('transactions', { kind: 'expense', amount: action.amount, category: action.category, date: today() });
    }
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, state: accept ? 'added' : 'dismissed' } : x)));
  }

  return (
    <Page title="AI Life Assistant" subtitle="Built-in commands read your data on this device. Nothing is changed without your confirmation.">
      <Card>
        <div aria-live="polite" className="mb-4 min-h-48 space-y-3">
          {messages.length === 0 && <div className="flex flex-wrap gap-2">{['Plan my day tomorrow', 'Show my spending this month', 'Find a free slot today', 'Summarize my week'].map((s) => <button key={s} className="btn-ghost" onClick={() => setInput(s)}>{s}</button>)}</div>}
          {messages.map((m, i) => (
            <div key={i} className={`w-fit max-w-[92%] rounded-2xl px-4 py-2 text-sm ${m.from === 'you' ? 'ml-auto bg-silver text-bg' : 'bg-white/10'}`}>
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              {m.action && !m.state && <div className="mt-2 flex gap-2"><button className="btn-primary" onClick={() => resolve(i, m.action!, true)}>Confirm</button><button className="btn-ghost" onClick={() => resolve(i, m.action!, false)}>Cancel</button></div>}
              {m.state && <p className="mt-1 text-xs text-mute">{m.state === 'added' ? 'Added.' : 'Cancelled.'}</p>}
            </div>
          ))}
          {busy && <div className="h-10 w-40 animate-pulse rounded-2xl bg-white/10" aria-label="Thinking" />}
        </div>
        <form onSubmit={send} className="flex gap-2">
          <input className="field" aria-label="Message" placeholder="Ask LifeOS…" value={input} maxLength={2000} onChange={(e) => setInput(e.target.value)} />
          <button className="btn-primary" disabled={busy || !input.trim()}>Send</button>
        </form>
        <label className="mt-3 flex items-start gap-2 text-xs text-mute">
          <input type="checkbox" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} />
          <span>Send questions the built-in commands cannot answer to Google Gemini (only the text you type; needs a key on the server).</span>
        </label>
      </Card>
    </Page>
  );
}

export function Reports() {
  const tasks = useItems('tasks'), txns = useItems('transactions'), focus = useItems('focus'), habits = useItems('habits');
  const now = today();
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6));
  const productivity = week.map((d) => ({
    day: fromISO(d).toLocaleDateString('en-IN', { weekday: 'short' }),
    Tasks: tasks.filter((t) => t.completedAt === d).length,
    'Focus hours': Math.round(sum(focus.filter((f) => f.date === d).map((f) => f.minutes)) / 6) / 10,
  }));
  const spending = Array.from({ length: 6 }, (_, i) => {
    const m = monthOf(addMonths(`${monthOf(now)}-01`, i - 5));
    const s = monthSummary(txns, m);
    return { day: fromISO(`${m}-01`).toLocaleDateString('en-IN', { month: 'short' }), Income: s.income / 100, Expense: s.expense / 100 };
  });
  const habitRate = habits.length ? Math.round((100 * sum(habits.map((h) => week.filter((d) => h.log.includes(d)).length))) / (habits.length * 7)) : 0;

  const chart = (data: Record<string, string | number>[], keys: [string, string]) => (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} />
          <YAxis stroke="#94A3B8" fontSize={11} width={48} />
          <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: '#171A21', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
          <ChartBar dataKey={keys[0]} fill="#CBD5E1" radius={[4, 4, 0, 0]} />
          <ChartBar dataKey={keys[1]} fill="#A78BFA" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <Page title="Reports" subtitle="Calculated only from what you have recorded.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Tasks completed (7 days)" value={sum(productivity.map((p) => p.Tasks))} />
        <Stat label="Focus minutes (7 days)" value={sum(focus.filter((f) => f.date >= week[0]).map((f) => f.minutes))} />
        <Stat label="Habit consistency (7 days)" value={`${habitRate}%`} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="Productivity, last 7 days">{chart(productivity, ['Tasks', 'Focus hours'])}</Card>
        <Card title="Income and expense, 6 months">{chart(spending, ['Income', 'Expense'])}</Card>
      </div>
    </Page>
  );
}

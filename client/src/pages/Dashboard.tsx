import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, CheckSquare, Flame, PiggyBank, Plus, Sparkles, Timer, Wallet } from 'lucide-react';
import { useItems, useStore } from '../lib/store';
import { monthOf, prettyDate, today } from '../lib/dates';
import { monthSummary, upcomingRenewals } from '../lib/finance';
import { formatMoney, sum } from '../lib/money';
import { occursOn, toMinutes } from '../lib/planner';
import { useT } from '../lib/i18n';
import { Bar, Card, Empty } from '../components/ui';

function Ring({ value, label, children }: { value: number; label: string; children: ReactNode }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`${label}: ${Math.round(v)}%`}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
        <motion.circle cx="40" cy="40" r="34" fill="none" stroke="url(#ring)" strokeWidth="7" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: v / 100 || 0.001 }} transition={{ duration: 1.2 }} />
        <defs><linearGradient id="ring"><stop stopColor="#A78BFA" /><stop offset="1" stopColor="#E2E8F0" /></linearGradient></defs>
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">{children}</span>
    </div>
  );
}

const rise = (i: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.07 } });

export default function Dashboard() {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.update);
  const tasks = useItems('tasks'), events = useItems('events'), txns = useItems('transactions');
  const habits = useItems('habits'), goals = useItems('goals'), budgets = useItems('budgets');
  const subs = useItems('subscriptions'), focus = useItems('focus'), notes = useItems('notes');
  const t = useT();
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(timer); }, []);

  const now = today();
  const money = (v: number) => formatMoney(v, settings.currency);
  const month = monthSummary(txns, monthOf(now));
  const limit = sum(budgets.map((b) => b.limit));
  const used = sum(budgets.map((b) => month.byCategory[b.category] ?? 0));
  const open = tasks.filter((x) => x.status !== 'done').sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')).slice(0, 5);
  const todays = events.filter((e) => occursOn(e, now)).sort((a, b) => a.start.localeCompare(b.start));
  const habitsDone = habits.filter((h) => h.log.includes(now)).length;
  const focusToday = sum(focus.filter((f) => f.date === now).map((f) => f.minutes));
  const renewals = upcomingRenewals(subs, now, 30).slice(0, 4);
  const hour = clock.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const start = toMinutes(settings.workStart), end = toMinutes(settings.workEnd);
  const dayDone = end > start ? (100 * (hour * 60 + clock.getMinutes() - start)) / (end - start) : 0;
  const more = (to: string) => <Link to={to} className="text-xs text-accent hover:underline">{t('Open')}</Link>;

  const stats = [
    { icon: Wallet, label: 'Spent this month', value: money(month.expense), hint: `${t('Income')} ${money(month.income)}`, to: '/money', tint: '#A78BFA' },
    { icon: PiggyBank, label: 'Budget left', value: limit ? money(limit - used) : '—', hint: limit ? `/ ${money(limit)}` : t('No budget set'), to: '/budgets', tint: '#34D399' },
    { icon: Flame, label: 'Habits today', value: `${habitsDone}/${habits.length}`, hint: t('Keep the streak'), to: '/habits', tint: '#FBBF24' },
    { icon: Timer, label: 'Focus today', value: `${focusToday} min`, hint: t('Deep work'), to: '/focus', tint: '#38BDF8' },
  ];
  const quick = [['/tasks', 'New task', Plus], ['/money', 'Add expense', Wallet], ['/planner', 'Day Architect', Sparkles], ['/assistant', 'Assistant', Bot], ['/tasks', 'Tasks', CheckSquare]] as const;

  return (
    <div className="space-y-4">
      <motion.section {...rise(0)} className="glass p-5 sm:p-8">
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-silver/70">{clock.toLocaleDateString(settings.language === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <h1 className="headline mt-2 break-words text-2xl font-semibold tracking-tight sm:text-4xl">{t(greeting)}{settings.name ? `, ${settings.name}` : ''}</h1>
            <p className="mt-3 text-4xl font-light tabular-nums sm:text-5xl">{clock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
          </div>
          <div className="flex items-center gap-3">
            <Ring value={dayDone} label={t('Work day')}>{Math.round(Math.max(0, Math.min(100, dayDone)))}%</Ring>
            <span className="text-xs text-silver/80">{t('Work day')}<br />{settings.workStart}–{settings.workEnd}</span>
          </div>
        </div>
      </motion.section>

      <motion.nav {...rise(1)} aria-label="Quick actions" className="flex gap-2 overflow-x-auto pb-1">
        {quick.map(([to, label, Icon]) => <Link key={label} to={to} className="btn-ghost shrink-0 backdrop-blur-xl"><Icon size={15} /> {t(label)}</Link>)}
      </motion.nav>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, hint, to, tint }, i) => (
          <motion.div key={label} {...rise(2 + i)} className="min-w-0">
            <Link to={to} className="glass lift block h-full p-4">
              <span className="icon-tile" style={{ color: tint, boxShadow: `0 0 26px -6px ${tint}` }}><Icon size={18} /></span>
              <p className="mt-3 text-xs text-mute">{t(label)}</p>
              <p className="mt-1 break-words text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
              <p className="mt-1 text-xs text-mute">{hint}</p>
            </Link>
          </motion.div>
        ))}
      </div>

      <motion.div {...rise(6)} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Today's schedule" extra={more('/calendar')}>
          {todays.length === 0 ? <Empty>No events today.</Empty> : (
            <ul className="space-y-3 border-l border-white/15 pl-4 text-sm">{todays.map((e) => <li key={e.id} className="timeline-dot relative flex gap-3"><span className="shrink-0 tabular-nums text-accent">{e.start}</span><span className="min-w-0 break-words">{e.title}</span></li>)}</ul>
          )}
        </Card>
        <Card title="Priority tasks" extra={more('/tasks')}>
          {open.length === 0 ? <Empty>All clear. Add a task to get started.</Empty> : (
            <ul className="space-y-1 text-sm">{open.map((x) => (
              <li key={x.id}><label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 hover:bg-white/5">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#A78BFA]" checked={false} onChange={() => update('tasks', x.id, { status: 'done', completedAt: now })} />
                <span className="min-w-0 flex-1 break-words">{x.title}</span>
                {x.due && <span className={`shrink-0 text-xs ${x.due < now ? 'text-bad' : 'text-mute'}`}>{prettyDate(x.due)}</span>}
              </label></li>
            ))}</ul>
          )}
        </Card>
        <Card title="Goal progress" extra={more('/goals')}>
          {goals.length === 0 ? <Empty>No goals yet.</Empty> : (
            <ul className="space-y-3 text-sm">{goals.slice(0, 4).map((g) => <li key={g.id}><div className="mb-1 flex justify-between gap-2"><span className="min-w-0 break-words">{g.title}</span><span className="text-mute">{g.progress}%</span></div><Bar value={g.progress} label={g.title} /></li>)}</ul>
          )}
        </Card>
        <Card title="Renewals in 30 days" extra={more('/subscriptions')}>
          {renewals.length === 0 ? <Empty>Nothing due.</Empty> : (
            <ul className="space-y-2 text-sm">{renewals.map((r, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 break-words">{r.title} <span className="text-mute">· {prettyDate(r.date)}</span></span><span className="shrink-0">{money(r.amount)}</span></li>)}</ul>
          )}
        </Card>
        <Card title="Quick notes" extra={more('/notes')} className="md:col-span-2">
          {notes.length === 0 ? <Empty>No notes yet.</Empty> : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">{notes.slice(-4).reverse().map((n) => <li key={n.id} className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-3"><p className="truncate text-sm font-medium">{n.title}</p><p className="line-clamp-2 break-words text-xs text-mute">{n.body}</p></li>)}</ul>
          )}
        </Card>
      </motion.div>
    </div>
  );
}

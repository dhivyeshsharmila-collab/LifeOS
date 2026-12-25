import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity, BarChart3, Bot, CalendarDays, CheckSquare, CreditCard, Flag, Home, Inbox, LineChart,
  Menu, NotebookPen, PiggyBank, Repeat, Search, Settings, ShoppingBag, Sparkles, Timer, Wallet, X,
  Briefcase, LogOut, Clock, Contact, FileText, GraduationCap, History, Lightbulb, Plane, Plug, Scale, Share2, Shield, Users, Zap,
} from 'lucide-react';
import { useT } from '../lib/i18n';
import { Avatar } from './Avatar';
import { Logo } from './AuthShell';
import { useStore } from '../lib/store';
import { supabase } from '../lib/sync';
import { setEntered } from '../lib/session';

export const NAV = [
  { group: 'Today', items: [['/', 'Command Center', Home], ['/assistant', 'Assistant', Bot], ['/planner', 'Day Architect', Sparkles], ['/inbox', 'Life Inbox', Inbox], ['/insights', 'Insights', Lightbulb]] },
  { group: 'Plan', items: [['/tasks', 'Tasks', CheckSquare], ['/calendar', 'Calendar', CalendarDays], ['/goals', 'Goals', Flag], ['/focus', 'Focus Room', Timer], ['/time', 'Time Budget', Clock], ['/decisions', 'Decisions', Scale], ['/travel', 'Travel', Plane]] },
  { group: 'Money', items: [['/money', 'Expenses', Wallet], ['/budgets', 'Budgets', CreditCard], ['/savings', 'Savings', PiggyBank], ['/subscriptions', 'Subscriptions', Repeat], ['/twin', 'Financial Twin', LineChart], ['/shopping', 'Shopping', ShoppingBag], ['/shared', 'Shared Expenses', Users]] },
  { group: 'Life', items: [['/habits', 'Habits', Repeat], ['/wellness', 'Wellness', Activity], ['/notes', 'Notes', NotebookPen], ['/documents', 'Documents', FileText], ['/learning', 'Learning', GraduationCap], ['/career', 'Career', Briefcase], ['/contacts', 'Contacts', Contact], ['/timeline', 'Timeline', History], ['/graph', 'Life Graph', Share2]] },
  { group: 'More', items: [['/automations', 'Automations', Zap], ['/integrations', 'Integrations', Plug], ['/reports', 'Reports', BarChart3], ['/admin', 'Admin', Shield], ['/settings', 'Settings', Settings]] },
] as const;
const ALL = NAV.flatMap((g) => [...g.items]);
const MOBILE = ['/', '/tasks', '/money', '/assistant'];

function Profile() {
  const t = useT();
  const { name, avatar, occupation } = useStore((s) => s.settings);
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
      <Avatar name={name} index={avatar} size={38} />
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{name || 'LifeOS'}</p><p className="truncate text-xs text-mute">{occupation ? t(occupation) : ''}</p></div>
      {!supabase && <button className="btn-icon" aria-label={t('Lock')} title={t('Lock')} onClick={() => { setEntered(false); window.location.assign('/'); }}><LogOut size={16} /></button>}
    </div>
  );
}

function SideNav({ onPick }: { onPick: () => void }) {
  const t = useT();
  return (
    <nav aria-label="Main" className="space-y-4">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="px-3 pb-1 text-[11px] uppercase tracking-widest text-mute">{t(g.group)}</p>
          {g.items.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={onPick}
              className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm ${isActive ? 'bg-gradient-to-r from-accent/25 to-white/5 text-ink shadow-[inset_2px_0_0_#A78BFA]' : 'text-mute hover:translate-x-1 hover:bg-white/10 hover:text-ink'} transition ${''}`}>
              <Icon size={17} aria-hidden /> {t(label)}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const t = useT();
  const go = useNavigate();
  const hits = ALL.filter(([, label]) => `${label} ${t(label)}`.toLowerCase().includes(q.toLowerCase()));
  const open = (to: string) => { go(to); onClose(); };
  return (
    <div className="fixed inset-0 z-50 bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-modal="true" aria-label="Command palette"
        className="mx-auto mt-16 max-w-lg rounded-2xl border border-white/10 bg-raised p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <input autoFocus className="field" placeholder="Go to…" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) open(hits[0][0]); }} />
        <ul className="mt-2 max-h-72 overflow-auto">
          {hits.map(([to, label, Icon]) => (
            <li key={to}><button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-white/10" onClick={() => open(to)}><Icon size={16} />{t(label)}</button></li>
          ))}
          {hits.length === 0 && <li className="p-3 text-sm text-mute">No matching page.</li>}
        </ul>
      </motion.div>
    </div>
  );
}

export function Layout() {
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const { pathname } = useLocation();
  const t = useT();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === 'Escape') { setPalette(false); setDrawer(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); setDrawer(false); }, [pathname]);

  const brand = <p className="px-3"><Logo /></p>;

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 space-y-4 overflow-y-auto border-r border-white/10 bg-bg2/40 p-3 backdrop-blur-2xl lg:block">
        {brand}
        <Profile />
        <button className="btn-ghost w-full justify-between" onClick={() => setPalette(true)}>
          <span className="flex items-center gap-2"><Search size={15} /> {t('Search')}</span><kbd className="text-[11px] text-mute">Ctrl K</kbd>
        </button>
        <SideNav onPick={() => {}} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-bg/50 px-3 backdrop-blur-xl lg:hidden">
        {brand}
        <button className="btn-icon" aria-label="Search pages" onClick={() => setPalette(true)}><Search size={19} /></button>
      </header>

      <main className="mx-auto max-w-6xl p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8">
        <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          <Outlet />
        </motion.div>
      </main>

      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/10 bg-bg2/70 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {MOBILE.map((path) => {
          const [to, label, Icon] = ALL.find(([t]) => t === path)!;
          return (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${isActive ? 'text-ink' : 'text-mute'}`}>
              <Icon size={20} aria-hidden /><span className="max-w-full truncate px-1">{t(label === 'Command Center' ? 'Home' : label)}</span>
            </NavLink>
          );
        })}
        <button className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] text-mute" onClick={() => setDrawer(true)}><Menu size={20} aria-hidden /><span>{t('More')}</span></button>
      </nav>

      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setDrawer(false)}>
          <motion.div initial={{ x: -280 }} animate={{ x: 0 }} className="h-full w-72 max-w-[85vw] overflow-y-auto bg-bg2 p-3 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">{brand}<button className="btn-icon" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={19} /></button></div>
            <div className="mb-4"><Profile /></div>
            <SideNav onPick={() => setDrawer(false)} />
          </motion.div>
        </div>
      )}
      {palette && <Palette onClose={() => setPalette(false)} />}
    </div>
  );
}

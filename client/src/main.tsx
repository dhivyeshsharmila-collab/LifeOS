import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { MotionConfig } from 'framer-motion';
import '@fontsource/noto-sans-tamil/tamil-400.css';
import '@fontsource/noto-sans-tamil/tamil-600.css';
import './index.css';
import { supabase, syncNow } from './lib/sync';
import { useStore } from './lib/store';
import { Layout } from './components/Layout';
import { useCardLight } from './lib/cardLight';
import { hasEntered, setEntered } from './lib/session';
import Dashboard from './pages/Dashboard';
import { Calendar, Planner, Tasks } from './pages/Plan';
import { Focus, Goals, Habits, LifeInbox, Notes, Shopping, Wellness } from './pages/Life';
import { AuthPage, SettingsPage } from './pages/Account';
import Onboarding from './pages/Onboarding';
import { runAutomations } from './lib/automation';
import { Contacts, Career, Decisions, Insights, Learning, LifeGraph, SharedExpenses, TimeBudget, Timeline, Travel } from './pages/Advanced';
import { Automations, Integrations } from './pages/Connect';
import Documents from './pages/Docs';
import Admin from './pages/Admin';

// Chart pages are loaded only when opened, which keeps the first load small.
const money = () => import('./pages/Money');
const smart = () => import('./pages/Smart');
const Money = lazy(() => money().then((m) => ({ default: m.Money })));
const Budgets = lazy(() => money().then((m) => ({ default: m.Budgets })));
const Savings = lazy(() => money().then((m) => ({ default: m.Savings })));
const Subscriptions = lazy(() => money().then((m) => ({ default: m.Subscriptions })));
const Twin = lazy(() => money().then((m) => ({ default: m.Twin })));
const Assistant = lazy(() => smart().then((m) => ({ default: m.Assistant })));
const Reports = lazy(() => smart().then((m) => ({ default: m.Reports })));

function App() {
  useCardLight();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [recovery, setRecovery] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [entered, setEnteredState] = useState(hasEntered);
  const enter = () => { setEntered(true); setEnteredState(true); };
  const userId = session?.user.id;
  const { onboarded, language } = useStore((s) => s.settings);

  useEffect(() => { document.documentElement.lang = language; }, [language]);
  // Automations run while the app is open.
  useEffect(() => {
    if (!ready || (supabase && !userId)) return;
    const first = window.setTimeout(() => runAutomations(), 3000);
    const every = window.setInterval(() => runAutomations(), 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(every); };
  }, [ready, userId]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') useStore.getState().reset();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Sync on sign-in, shortly after each change, and every minute.
  useEffect(() => {
    if (!userId) return;
    let timer: number | undefined;
    const run = () => syncNow(userId).then(() => setSyncError(''), () => setSyncError('Sync failed. Your changes are safe on this device and will retry.'));
    void run();
    const unsubscribe = useStore.subscribe((s, prev) => {
      if (s.data === prev.data) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(run, 1500);
    });
    const interval = window.setInterval(run, 60_000);
    return () => { unsubscribe(); window.clearTimeout(timer); window.clearInterval(interval); };
  }, [userId]);

  if (!ready) return <div className="m-auto mt-24 h-24 w-64 animate-pulse rounded-2xl bg-white/10" aria-label="Loading" />;
  if (supabase && (!session || recovery)) return <AuthPage recovery={recovery} onRecovered={() => setRecovery(false)} />;
  if (!onboarded || (!supabase && !entered)) return <Onboarding onEnter={enter} />;

  return (
    <>
      <div className="app-bg" aria-hidden />
      {syncError && <p role="alert" className="bg-warn/10 p-2 text-center text-sm text-warn lg:pl-64">{syncError}</p>}
      <Suspense fallback={<div className="m-6 h-40 animate-pulse rounded-2xl bg-white/10 lg:ml-72" aria-label="Loading" />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/inbox" element={<LifeInbox />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/focus" element={<Focus />} />
          <Route path="/money" element={<Money />} />
          <Route path="/budgets" element={<Budgets />} />
          <Route path="/savings" element={<Savings />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/twin" element={<Twin />} />
          <Route path="/shopping" element={<Shopping />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/wellness" element={<Wellness />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/time" element={<TimeBudget />} />
          <Route path="/decisions" element={<Decisions />} />
          <Route path="/travel" element={<Travel />} />
          <Route path="/shared" element={<SharedExpenses />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/learning" element={<Learning />} />
          <Route path="/career" element={<Career />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/graph" element={<LifeGraph />} />
          <Route path="/automations" element={<Automations />} />
          <Route path="/integrations" element={<Integrations />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);

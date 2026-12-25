import { useState, type ChangeEvent, type FormEvent } from 'react';
import { emptyData, useStore, type Data } from '../lib/store';
import { supabase } from '../lib/sync';
import { COLLECTIONS } from '../lib/types';
import { Card, Page } from '../components/ui';
import { download } from '../lib/download';
import { AuthShell } from '../components/AuthShell';
import { clearFiles } from '../lib/ocr';
import type { Settings } from '../lib/types';

export function parseBackup(text: string): Data {
  const parsed = JSON.parse(text) as { data?: Record<string, unknown> };
  if (!parsed?.data) throw new Error('This is not a LifeOS backup.');
  const data = emptyData() as unknown as Record<string, unknown[]>;
  for (const c of COLLECTIONS) {
    const list = parsed.data[c] ?? [];
    if (!Array.isArray(list) || !list.every((i) => i && typeof i.id === 'string' && typeof i.updatedAt === 'number')) throw new Error(`Backup section "${c}" is damaged.`);
    if (c === 'habits' && !list.every((i) => i.deleted || Array.isArray(i.log))) throw new Error('Backup section "habits" is damaged.');
    data[c] = list;
  }
  return data as unknown as Data;
}

export function SettingsPage() {
  const { settings, setSettings, data, replace, reset } = useStore();
  const [note, setNote] = useState('');

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const next = parseBackup(await file.text());
      if (!confirm('Replace the data on this device with this backup?')) return;
      replace(next);
      setNote('Backup restored.');
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not read the file.');
    }
  }

  async function signOut() {
    await supabase!.auth.signOut();
    await clearFiles();
    reset();
  }

  return (
    <Page title="Settings & Privacy">
      <Card title="Profile">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs text-mute">Name<input className="field mt-1" value={settings.name} onChange={(e) => setSettings({ name: e.target.value })} /></label>
          <label className="text-xs text-mute">Language<select className="field mt-1" value={settings.language} onChange={(e) => setSettings({ language: e.target.value as Settings['language'] })}><option value="en">English</option><option value="ta">தமிழ்</option></select></label>
          <label className="text-xs text-mute">Currency<select className="field mt-1" value={settings.currency} onChange={(e) => setSettings({ currency: e.target.value })}>{['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="text-xs text-mute">Working day starts<input type="time" className="field mt-1" value={settings.workStart} onChange={(e) => e.target.value && setSettings({ workStart: e.target.value })} /></label>
          <label className="text-xs text-mute">Working day ends<input type="time" className="field mt-1" value={settings.workEnd} onChange={(e) => e.target.value && setSettings({ workEnd: e.target.value })} /></label>
        </div>
        <button className="btn-ghost mt-3" onClick={() => setSettings({ onboarded: false })}>Run setup again</button>
        <p className="mt-2 text-xs text-mute">Changing currency changes the symbol only; amounts are not converted.</p>
      </Card>
      <Card title="Your data">
        <p className="mb-3 text-sm text-mute">{supabase ? 'Data is stored in this browser and synced to your account.' : 'Local mode: data is stored only in this browser.'}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => download('lifeos-backup.json', JSON.stringify({ settings, data }, null, 2), 'application/json')}>Export backup</button>
          <label className="btn-ghost cursor-pointer">Import backup<input type="file" accept="application/json" className="sr-only" onChange={importFile} /></label>
          <button className="btn border border-bad/40 text-bad" onClick={() => {
            if (!confirm('Delete all your LifeOS records? This cannot be undone.')) return;
            // mark as deleted so the deletion also reaches the cloud copy
            const wiped = emptyData() as unknown as Record<string, unknown[]>;
            for (const c of COLLECTIONS) wiped[c] = supabase ? data[c].map((i) => ({ id: i.id, updatedAt: Date.now(), deleted: true })) : [];
            replace(wiped as unknown as Data);
            void clearFiles();
            setNote('All records deleted.');
          }}>Delete all records</button>
          {supabase && <button className="btn-ghost" onClick={signOut}>Sign out</button>}
        </div>
        {note && <p role="status" className="mt-3 text-sm text-silver">{note}</p>}
      </Card>
      <Card title="Privacy">
        <p className="text-sm text-mute">No advertising or tracking. Text goes to Gemini only when you tick the box on the Assistant page or press Break down on a task. Google data moves only when you use the Integrations page. Export your data or delete your records here at any time.</p>
      </Card>
    </Page>
  );
}

export function AuthPage({ recovery, onRecovered }: { recovery: boolean; onRecovered: () => void }) {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const view = recovery ? 'reset' : mode;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const redirectTo = window.location.origin;
    const auth = supabase!.auth;
    const { error } = view === 'in' ? await auth.signInWithPassword({ email, password })
      : view === 'up' ? await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, data: { full_name: name.trim() } } })
      : view === 'forgot' ? await auth.resetPasswordForEmail(email, { redirectTo })
      : await auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage(error.message);
    if (view === 'up') useStore.getState().setSettings({ name: name.trim() });
    if (view === 'up') setMessage('Check your email to verify your account.');
    if (view === 'forgot') setMessage('If that account exists, a reset link has been sent.');
    if (view === 'reset') onRecovered();
  }

  return (
    <AuthShell>
        <h2 className="mb-5 text-2xl font-semibold">{{ in: 'Sign in', up: 'Create your account', forgot: 'Reset password', reset: 'Choose a new password' }[view]}</h2>
        <form onSubmit={submit} className="space-y-3">
          {view === 'up' && <input className="field" autoComplete="name" required maxLength={60} placeholder="Full name" aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} />}
          {view !== 'reset' && <input className="field" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />}
          {view !== 'forgot' && <input className="field" type="password" required minLength={8} autoComplete={view === 'in' ? 'current-password' : 'new-password'} placeholder={view === 'reset' ? 'New password' : 'Password'} aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />}
          <button className="btn-primary shine w-full" disabled={busy}>{busy ? 'Please wait…' : { in: 'Sign in', up: 'Create account', forgot: 'Send reset link', reset: 'Set new password' }[view]}</button>
        </form>
        {message && <p role="status" className="mt-3 text-sm text-silver">{message}</p>}
        {!recovery && (
          <>
            <button className="btn-ghost mt-3 w-full" onClick={() => void supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })}>Continue with Google</button>
            <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm text-accent">
              <button onClick={() => setMode(mode === 'up' ? 'in' : 'up')}>{mode === 'up' ? 'Have an account? Sign in' : 'Create account'}</button>
              <button onClick={() => setMode(mode === 'forgot' ? 'in' : 'forgot')}>{mode === 'forgot' ? 'Back' : 'Forgot password?'}</button>
            </div>
          </>
        )}
    </AuthShell>
  );
}

import { useEffect, useState, type ChangeEvent } from 'react';
import { useItems, useStore } from '../lib/store';
import { backupToDrive, disconnect, googleClientId, loadScript, recentMail, restoreFromDrive, syncCalendar, type Mail } from '../lib/google';
import { parseICS, toICS } from '../lib/ics';
import { download } from '../lib/download';
import { runAutomations } from '../lib/automation';
import { CrudList } from '../components/Crud';
import { Card, Empty, Page } from '../components/ui';
import { parseBackup } from './Account';

export function Integrations() {
  const events = useItems('events');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState<Mail[]>([]);

  useEffect(() => { if (googleClientId) loadScript().catch(() => setStatus('Could not load Google sign-in.')); }, []);

  async function run(job: () => Promise<string>) {
    setBusy(true);
    setStatus('Working…');
    try { setStatus(await job()); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Something went wrong.'); }
    finally { setBusy(false); }
  }

  async function importICS(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const found = parseICS(await file.text());
    const { add, data } = useStore.getState();
    const known = new Set(data.events.filter((x) => !x.deleted).flatMap((x) => [x.externalId, `${x.title}|${x.date}|${x.start}`]));
    const fresh = found.filter((f) => !known.has(f.externalId) && !known.has(`${f.title}|${f.date}|${f.start}`));
    fresh.forEach((f) => add('events', f));
    setStatus(`Imported ${fresh.length} events, skipped ${found.length - fresh.length} duplicates.`);
  }

  const off = busy || !googleClientId;
  return (
    <Page title="Integrations" subtitle="You choose when data moves. Each Google feature asks only for its own permission.">
      {!googleClientId && <p className="rounded-xl bg-warn/10 p-3 text-sm text-warn">Google is not set up yet. Add VITE_GOOGLE_CLIENT_ID to client/.env (see RUN_IN_VSCODE.md).</p>}
      {status && <p role="status" className="rounded-xl bg-white/10 p-3 text-sm">{status}</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card title="Google Calendar">
          <p className="mb-3 text-sm text-mute">Brings in the next 60 days and sends new LifeOS events to Google. Later edits and deletions of sent events are not pushed.</p>
          <button className="btn-primary" disabled={off} onClick={() => void run(async () => { const r = await syncCalendar(); return `Imported ${r.imported}, sent ${r.pushed}.`; })}>Sync calendar</button>
        </Card>
        <Card title="Calendar file (ICS)">
          <p className="mb-3 text-sm text-mute">Works without any Google setup.</p>
          <div className="flex flex-wrap gap-2">
            <label className="btn-ghost cursor-pointer">Import ICS<input type="file" accept=".ics,text/calendar" className="sr-only" onChange={(e) => void importICS(e)} /></label>
            <button className="btn-ghost" disabled={!events.length} onClick={() => download('lifeos.ics', toICS(events), 'text/calendar')}>Export ICS</button>
          </div>
        </Card>
        <Card title="Gmail">
          <p className="mb-3 text-sm text-mute">Shows sender and subject of your latest 10 emails. Message text is not requested.</p>
          <button className="btn-primary" disabled={off} onClick={() => void run(async () => { setMail(await recentMail()); return 'Loaded recent email.'; })}>Load inbox</button>
          {mail.length > 0 && <ul className="mt-3 divide-y divide-white/10">{mail.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="truncate text-sm">{m.subject}</p><p className="truncate text-xs text-mute">{m.from}</p></div>
              <button className="btn-ghost" onClick={() => { useStore.getState().add('tasks', { title: `Email: ${m.subject}`.slice(0, 200), priority: 'medium', status: 'todo', minutes: 15 }); setStatus('Task created.'); }}>To task</button></li>
          ))}</ul>}
        </Card>
        <Card title="Google Drive">
          <p className="mb-3 text-sm text-mute">Backs up your records to one file. LifeOS can see only files it created. Uploaded documents' originals are not included.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={off} onClick={() => void run(async () => { const { data, settings } = useStore.getState(); await backupToDrive(JSON.stringify({ settings, data })); return 'Backed up to Drive.'; })}>Back up</button>
            <button className="btn-ghost" disabled={off} onClick={() => void run(async () => {
              const next = parseBackup(await restoreFromDrive());
              if (!confirm('Replace the data on this device with the Drive backup?')) return 'Restore cancelled.';
              useStore.getState().replace(next);
              return 'Restored from Drive.';
            })}>Restore</button>
          </div>
        </Card>
      </div>
      {googleClientId && <button className="btn-ghost" onClick={() => void run(async () => { await disconnect(); setMail([]); return 'Google access revoked.'; })}>Disconnect Google</button>}
    </Page>
  );
}

const TRIGGERS: Record<string, string> = {
  daily: 'Once every day', taskOverdue: 'A task becomes overdue', budgetExceeded: 'A budget is exceeded',
  subscriptionDue: 'A payment is due within N days', bigExpense: 'An expense is above N', documentExpiring: 'A document expires within N days',
};
const ACTIONS: Record<string, string> = { createTask: 'create a task', addToInbox: 'add to Life Inbox', notify: 'show a notification' };

export function Automations() {
  const runs = useItems('runs');
  const [note, setNote] = useState('');
  return (
    <Page title="Automations" subtitle="When → then rules. They run while LifeOS is open."
      actions={<>
        <button className="btn-ghost" onClick={() => { if (typeof Notification === 'undefined') return setNote('This browser has no notifications.'); void Notification.requestPermission().then((p) => setNote(`Notifications: ${p}.`)); }}>Allow notifications</button>
        <button className="btn-primary" onClick={() => setNote(`${runAutomations()} action(s) run.`)}>Run now</button>
      </>}>
      {note && <p role="status" className="rounded-xl bg-white/10 p-3 text-sm">{note}</p>}
      <CrudList collection="automations" empty="No rules yet."
        fields={[
          { name: 'title', label: 'Rule name', required: true },
          { name: 'trigger', label: 'When (trigger)', type: 'select', options: Object.keys(TRIGGERS) },
          { name: 'value', label: 'N (days or amount)', type: 'number', min: 0, max: 10000000, initial: '3' },
          { name: 'action', label: 'Then (action)', type: 'select', options: Object.keys(ACTIONS) },
          { name: 'message', label: 'Message', required: true },
          { name: 'enabled', label: 'Enabled', type: 'select', options: ['yes', 'no'] },
        ]}
        render={(r) => (
          <div>
            <p className="text-sm font-medium">{r.title} {r.enabled === 'no' && <span className="text-xs text-mute">(off)</span>}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-white/10 px-2 py-1">{TRIGGERS[r.trigger]?.replace('N', String(r.value))}</span><span className="text-mute">→</span>
              <span className="rounded-lg bg-accent/15 px-2 py-1">{ACTIONS[r.action]}</span><span className="text-mute">“{r.message}”</span>
            </div>
          </div>
        )} />
      <Card title="History">
        {runs.length === 0 ? <Empty>Nothing has run yet.</Empty> : <ul className="space-y-2 text-sm">{[...runs].reverse().slice(0, 20).map((r) => <li key={r.id}><span className="text-mute">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · {r.rule}</span><br />{r.result}</li>)}</ul>}
      </Card>
    </Page>
  );
}

// Google integration with the official Identity Services token flow.
// Access tokens are kept in memory only and each feature asks for its own narrow scope.
import { addDays, toISO } from './dates';
import { useStore } from './store';
import type { Event } from './types';

export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
export const SCOPES = {
  calendar: 'https://www.googleapis.com/auth/calendar.events',
  gmail: 'https://www.googleapis.com/auth/gmail.metadata',
  drive: 'https://www.googleapis.com/auth/drive.file',
};

interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface OAuth {
  initTokenClient(o: { client_id: string; scope: string; include_granted_scopes: boolean; callback: (r: TokenResponse) => void; error_callback: (e: { type: string }) => void }): { requestAccessToken(): void };
  revoke(token: string, done: () => void): void;
}
declare global { interface Window { google?: { accounts: { oauth2: OAuth } } } }

const tokens = new Map<string, { token: string; until: number }>();
let script: Promise<void> | undefined;
/** Load early so the sign-in pop-up opens straight from the click. */
export function loadScript() {
  script ??= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = 'https://accounts.google.com/gsi/client';
    el.onload = () => resolve();
    el.onerror = () => { script = undefined; reject(new Error('Could not load Google sign-in.')); };
    document.head.appendChild(el);
  });
  return script;
}

export async function getToken(scope: string): Promise<string> {
  const have = tokens.get(scope);
  if (have && have.until > Date.now()) return have.token;
  if (!googleClientId) throw new Error('Add VITE_GOOGLE_CLIENT_ID to client/.env first.');
  await loadScript();
  return new Promise((resolve, reject) => {
    window.google!.accounts.oauth2.initTokenClient({
      client_id: googleClientId, scope, include_granted_scopes: false,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(r.error ?? 'Google access was not granted.'));
        tokens.set(scope, { token: r.access_token, until: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000 });
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'Sign-in window was closed.' : 'Google sign-in failed. Allow pop-ups and retry.')),
    }).requestAccessToken();
  });
}

export async function disconnect() {
  const all = [...tokens.values()];
  tokens.clear();
  await Promise.all(all.map((t) => new Promise<void>((done) => window.google!.accounts.oauth2.revoke(t.token, done))));
}

async function api<T>(scope: string, url: string, init: RequestInit = {}, okStatus: number[] = []): Promise<T> {
  const token = await getToken(scope);
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  if (res.status === 401) tokens.delete(scope);
  if (!res.ok && !okStatus.includes(res.status)) throw new Error(`Google request failed (${res.status}). Check that the API is enabled.`);
  return (res.status === 204 ? {} : await res.json()) as T;
}

/* Calendar */
export interface GEvent { id: string; status?: string; summary?: string; recurringEventId?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string } }
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const googleId = (localId: string) => localId.replace(/-/g, '');

/** Google sends each repeat as its own instance, so exceptions and moved dates are already applied. */
export function fromGoogle(g: GEvent): Omit<Event, 'id' | 'updatedAt'> | null {
  if (g.status === 'cancelled' || !g.start) return null;
  const title = g.summary || '(no title)';
  const externalId = `g:${g.id}`;
  if (g.start.date) return { title, date: g.start.date, start: '00:00', end: '23:59', repeat: 'none', externalId };
  const start = new Date(g.start.dateTime!), end = new Date(g.end!.dateTime!);
  return { title, date: toISO(start), start: clock(start), end: toISO(end) === toISO(start) ? clock(end) : '23:59', repeat: 'none', externalId };
}

/** Import the next 60 days, then push LifeOS events that Google does not have yet. */
export async function syncCalendar() {
  const from = toISO(new Date()), to = addDays(from, 60);
  const remote: GEvent[] = [];
  let page = '';
  do {
    const q = new URLSearchParams({ singleEvents: 'true', maxResults: '2500', timeMin: new Date(`${from}T00:00:00`).toISOString(), timeMax: new Date(`${to}T00:00:00`).toISOString(), ...(page ? { pageToken: page } : {}) });
    const res = await api<{ items?: GEvent[]; nextPageToken?: string }>(SCOPES.calendar, `${CAL}?${q}`);
    remote.push(...(res.items ?? []));
    page = res.nextPageToken ?? '';
  } while (page);

  const { add, update, remove, data } = useStore.getState();
  const local = data.events.filter((e) => !e.deleted);
  // Events that came from this app must not come back as copies.
  const mine = new Set(data.events.map((e) => googleId(e.id)));
  const byExternal = new Map(data.events.filter((e) => e.externalId).map((e) => [e.externalId!, e]));
  let imported = 0, pushed = 0;
  const seen = new Set<string>();

  for (const g of remote) {
    if (mine.has(g.id) || (g.recurringEventId && mine.has(g.recurringEventId))) continue;
    const next = fromGoogle(g);
    if (!next) continue;
    seen.add(next.externalId!);
    const old = byExternal.get(next.externalId!);
    if (!old) { add('events', next); imported++; }
    else if (!old.deleted && (old.title !== next.title || old.date !== next.date || old.start !== next.start || old.end !== next.end)) update('events', old.id, next);
  }
  // Removed or cancelled in Google within the imported window.
  for (const e of local) if (e.externalId?.startsWith('g:') && !e.externalId.startsWith('g:own:') && e.date >= from && e.date < to && !seen.has(e.externalId)) remove('events', e.id);

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (const e of local.filter((x) => !x.externalId && (x.repeat !== 'none' || x.date >= from))) {
    await api(SCOPES.calendar, CAL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: googleId(e.id), summary: e.title,
        start: { dateTime: `${e.date}T${e.start}:00`, timeZone }, end: { dateTime: `${e.date}T${e.end}:00`, timeZone },
        ...(e.repeat === 'none' ? {} : { recurrence: [`RRULE:FREQ=${e.repeat.toUpperCase()}`] }),
      }),
    }, [409]); // 409 = already there, so a retry never duplicates
    update('events', e.id, { externalId: `g:own:${googleId(e.id)}` });
    pushed++;
  }
  return { imported, pushed };
}

/* Gmail: subject and sender only */
export interface Mail { id: string; subject: string; from: string }
export async function recentMail(): Promise<Mail[]> {
  const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
  const list = await api<{ messages?: { id: string }[] }>(SCOPES.gmail, `${base}?maxResults=10&labelIds=INBOX`);
  return Promise.all((list.messages ?? []).map(async (m) => {
    const msg = await api<{ payload: { headers: { name: string; value: string }[] } }>(SCOPES.gmail, `${base}/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`);
    const header = (n: string) => msg.payload.headers.find((h) => h.name.toLowerCase() === n)?.value ?? '';
    return { id: m.id, subject: header('subject') || '(no subject)', from: header('from') };
  }));
}

/* Drive: only the file this app created */
const FILE = 'lifeos-backup.json';
async function findBackup() {
  const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
  const res = await api<{ files: { id: string }[] }>(SCOPES.drive, `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id)`);
  return res.files[0]?.id;
}
export async function backupToDrive(json: string) {
  const id = (await findBackup()) ?? (await api<{ id: string }>(SCOPES.drive, 'https://www.googleapis.com/drive/v3/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FILE }) })).id;
  await api(SCOPES.drive, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });
}
export async function restoreFromDrive(): Promise<string> {
  const id = await findBackup();
  if (!id) throw new Error('No LifeOS backup found in your Drive.');
  return JSON.stringify(await api(SCOPES.drive, `https://www.googleapis.com/drive/v3/files/${id}?alt=media`));
}

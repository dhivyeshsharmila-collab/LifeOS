import { useCallback, useEffect, useState } from 'react';
import { api as call } from '../lib/api';
import { Card, Empty, Page, Stat } from '../components/ui';

interface User { id: string; email?: string; created: string; lastSignIn?: string; banned: boolean }

export default function Admin() {
  const [health, setHealth] = useState<{ ai: boolean; auth: boolean } | null>(null);
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const status = await call<{ ai: boolean; auth: boolean }>('/api/health');
      setHealth(status);
      if (!status.auth) return setError('Admin needs Supabase sign-in. See RUN_IN_VSCODE.md.');
      setUsers((await call<{ users: User[] }>('/api/admin/users')).users);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function ban(u: User) {
    if (!confirm(`${u.banned ? 'Unblock' : 'Block'} ${u.email}?`)) return;
    try {
      await call(`/api/admin/users/${u.id}/ban`, { method: 'POST', body: JSON.stringify({ banned: !u.banned }) });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    }
  }

  return (
    <Page title="Admin" subtitle="Account management only. Admins cannot see anyone's personal records." actions={<button className="btn-ghost" onClick={() => void load()}>Refresh</button>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Server" value={health ? 'Online' : 'Offline'} />
        <Stat label="Sign-in check" value={health?.auth ? 'On' : 'Off'} />
        <Stat label="Gemini AI" value={health?.ai ? 'Configured' : 'Not set'} />
      </div>
      {error && <p role="alert" className="rounded-xl bg-warn/10 p-3 text-sm text-warn">{error}</p>}
      <Card title={`Users${users ? ` (${users.length})` : ''}`}>
        {!users?.length ? <Empty>{users ? 'No users yet.' : 'The user list appears for signed-in admins.'}</Empty> : (
          <ul className="divide-y divide-white/10">{users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-2 text-sm"><div className="min-w-0 flex-1"><p className="break-all">{u.email}</p><p className="text-xs text-mute">Joined {u.created.slice(0, 10)} · last sign-in {u.lastSignIn?.slice(0, 10) ?? 'never'}</p></div>
              <button className="btn-ghost" onClick={() => void ban(u)}>{u.banned ? 'Unblock' : 'Block'}</button></li>
          ))}</ul>
        )}
      </Card>
    </Page>
  );
}

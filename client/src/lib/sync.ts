import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useStore, emptyData, type Data } from './store';
import { COLLECTIONS, type Base } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** null = local mode: everything works, data stays in this browser. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

interface Row { id: string; collection: string; data: Base; updated_at: number }

/** Newest write wins, per record. Local order is kept. Pure so it can be tested. */
export function merge(local: Data, rows: Row[]) {
  const data = emptyData() as unknown as Record<string, Base[]>;
  const push: Row[] = [];
  let changed = false;
  for (const c of COLLECTIONS) {
    const remote = new Map(rows.filter((r) => r.collection === c).map((r) => [r.id, r]));
    const items = (local[c] as Base[]).map((item) => {
      const r = remote.get(item.id);
      remote.delete(item.id);
      if (r && r.updated_at > item.updatedAt) { changed = true; return r.data; }
      if (!r || item.updatedAt > r.updated_at) push.push({ id: item.id, collection: c, data: item, updated_at: item.updatedAt });
      return item;
    });
    if (remote.size) changed = true;
    data[c] = [...items, ...[...remote.values()].map((r) => r.data)];
  }
  return { data: data as unknown as Data, push, changed };
}

let running = false;
export async function syncNow(userId: string): Promise<void> {
  if (!supabase || running) return;
  running = true;
  try {
    const state = useStore.getState();
    // Never upload one account's local data into another account.
    if (state.owner && state.owner !== userId) state.reset();
    useStore.setState({ owner: userId });

    const rows: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('records')
        .select('id,collection,data,updated_at').order('id').range(from, from + 999);
      if (error) throw error;
      rows.push(...(data as Row[]));
      if (data.length < 1000) break;
    }
    // Merge against the latest local state so edits made while loading are kept.
    const { data, push, changed } = merge(useStore.getState().data, rows);
    if (changed) useStore.getState().replace(data);
    for (let i = 0; i < push.length; i += 500) {
      const { error } = await supabase.from('records')
        .upsert(push.slice(i, i + 500).map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,id' });
      if (error) throw error;
    }
  } finally {
    running = false;
  }
}

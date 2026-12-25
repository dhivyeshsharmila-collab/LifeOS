import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { COLLECTIONS, type CollectionName, type Collections, type Settings } from './types';

export type Data = { [K in CollectionName]: Collections[K][] };
export const emptyData = () => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as Data;
export const defaultSettings: Settings = { name: '', currency: 'INR', workStart: '09:00', workEnd: '18:00', language: 'en', occupation: '', onboarded: false, email: '', avatar: 0 };

interface State {
  data: Data;
  settings: Settings;
  owner: string | null; // cloud user id that the local data belongs to
  add: <K extends CollectionName>(c: K, item: Omit<Collections[K], 'id' | 'updatedAt'>) => void;
  update: <K extends CollectionName>(c: K, id: string, patch: Partial<Collections[K]>) => void;
  remove: (c: CollectionName, id: string) => void;
  setSettings: (s: Partial<Settings>) => void;
  replace: (data: Data) => void;
  reset: () => void;
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      data: emptyData(),
      settings: defaultSettings,
      owner: null,
      add: (c, item) => set((s) => ({
        data: { ...s.data, [c]: [...s.data[c], { ...item, id: crypto.randomUUID(), updatedAt: Date.now() }] },
      })),
      update: (c, id, patch) => set((s) => ({
        data: { ...s.data, [c]: s.data[c].map((i) => (i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i)) },
      })),
      // soft delete so the deletion also syncs to other devices
      remove: (c, id) => set((s) => ({
        data: { ...s.data, [c]: s.data[c].map((i) => (i.id === id ? { ...i, deleted: true, updatedAt: Date.now() } : i)) },
      })),
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      replace: (data) => set({ data }),
      reset: () => set({ data: emptyData(), settings: defaultSettings, owner: null }),
    }),
    {
      name: 'lifeos',
      // Data saved by an older version has no newer collections or settings, so fill them in.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<State>;
        return { ...current, ...s, data: { ...emptyData(), ...s.data }, settings: { ...defaultSettings, ...s.settings } };
      },
    },
  ),
);

/** Live (not deleted) items of a collection. */
export function useItems<K extends CollectionName>(c: K): Collections[K][] {
  const all = useStore((s) => s.data[c]) as Collections[K][];
  return useMemo(() => all.filter((i) => !i.deleted), [all]);
}

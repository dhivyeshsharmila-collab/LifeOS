import { useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useStore, useItems } from '../lib/store';
import { parseMoney } from '../lib/money';
import { today } from '../lib/dates';
import type { CollectionName, Collections } from '../lib/types';
import { Card, Empty, Page } from './ui';
import { useT } from '../lib/i18n';

export interface Field {
  name: string; label: string;
  type?: 'text' | 'money' | 'number' | 'date' | 'time' | 'textarea' | 'select';
  options?: string[]; required?: boolean; initial?: string; min?: number; max?: number;
}
type Values = Record<string, string>;

const initialValues = (fields: Field[]): Values =>
  Object.fromEntries(fields.map((f) => [f.name, f.initial ?? (f.type === 'select' ? f.options![0] : f.type === 'date' && f.required ? today() : '')]));

/** Validated add/edit form driven by a field list. */
export function ItemForm({ fields, initial, submitLabel, onSubmit, onCancel }: {
  fields: Field[]; initial?: Values; submitLabel: string;
  onSubmit: (v: Record<string, unknown>) => string | void; onCancel?: () => void;
}) {
  const [values, setValues] = useState<Values>(() => initial ?? initialValues(fields));
  const [error, setError] = useState('');
  const t = useT();

  function submit(e: FormEvent) {
    e.preventDefault();
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = (values[f.name] ?? '').trim();
      if (f.required && !raw) return setError(`${f.label} is required.`);
      if (f.type === 'money') {
        const v = parseMoney(raw || '0');
        if (v === null || (f.required && v === 0)) return setError(`${f.label}: enter a valid amount.`);
        out[f.name] = v;
      } else if (f.type === 'number') {
        const v = Number(raw || f.min || 0);
        if (!Number.isFinite(v) || v < (f.min ?? 0) || v > (f.max ?? 1e9)) return setError(`${f.label} must be between ${f.min ?? 0} and ${f.max ?? 1e9}.`);
        out[f.name] = v;
      } else out[f.name] = raw || undefined;
    }
    const problem = onSubmit(out);
    if (problem) return setError(problem);
    setError('');
    if (!initial) setValues(initialValues(fields));
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {fields.map((f) => {
        const props = {
          className: 'field', value: values[f.name] ?? '',
          onChange: (e: { target: { value: string } }) => setValues({ ...values, [f.name]: e.target.value }),
        };
        return (
          <label key={f.name} className={`block min-w-0 text-xs text-mute ${f.type === 'textarea' ? 'sm:col-span-2 xl:col-span-3' : ''}`}>
            <span className="mb-1 block">{t(f.label)}{f.required && ' *'}</span>
            {f.type === 'select' ? (
              <select {...props}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
            ) : f.type === 'textarea' ? (
              <textarea {...props} rows={4} />
            ) : (
              <input {...props} type={f.type === 'date' || f.type === 'time' ? f.type : 'text'} inputMode={f.type === 'money' || f.type === 'number' ? 'decimal' : undefined} />
            )}
          </label>
        );
      })}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-3">
        <button className="btn-primary">{t(submitLabel)}</button>
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>{t('Cancel')}</button>}
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      </div>
    </form>
  );
}

const toForm = (fields: Field[], item: object): Values => Object.fromEntries(fields.map((f) => {
  const v = (item as Record<string, unknown>)[f.name];
  return [f.name, v === undefined ? '' : f.type === 'money' ? String((v as number) / 100) : String(v)];
}));

/** List with add, edit and delete for any collection. */
export function CrudList<K extends CollectionName>({ collection, fields, render, empty, extra, sort, filter }: {
  collection: K; fields: Field[]; render: (item: Collections[K]) => ReactNode; empty: string;
  extra?: Partial<Collections[K]>; sort?: (a: Collections[K], b: Collections[K]) => number;
  filter?: (item: Collections[K]) => boolean;
}) {
  const items = useItems(collection);
  const { add, update, remove } = useStore.getState();
  const t = useT();
  const [editing, setEditing] = useState<string | null>(null);
  let list = filter ? items.filter(filter) : items;
  if (sort) list = [...list].sort(sort);

  return (
    <>
      <Card title="Add new">
        <ItemForm fields={fields} submitLabel="Add" onSubmit={(v) => { add(collection, { ...extra, ...v } as never); }} />
      </Card>
      <Card title={`${t('Items')} (${list.length})`}>
        {list.length === 0 ? <Empty>{empty}</Empty> : (
          <ul className="divide-y divide-white/10">
            {list.map((item) => (
              <li key={item.id} className="py-3">
                {editing === item.id ? (
                  <ItemForm fields={fields} initial={toForm(fields, item)} submitLabel="Save" onCancel={() => setEditing(null)}
                    onSubmit={(v) => { update(collection, item.id, v as Partial<Collections[K]>); setEditing(null); }} />
                ) : (
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 break-words">{render(item)}</div>
                    <button className="btn-icon" aria-label="Edit" onClick={() => setEditing(item.id)}><Pencil size={16} /></button>
                    <button className="btn-icon" aria-label="Delete" onClick={() => { if (confirm('Delete this item?')) remove(collection, item.id); }}><Trash2 size={16} /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export function CrudPage<K extends CollectionName>({ title, subtitle, children, ...list }: Parameters<typeof CrudList<K>>[0] & { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <Page title={title} subtitle={subtitle}>
      {children}
      <CrudList {...list} />
    </Page>
  );
}

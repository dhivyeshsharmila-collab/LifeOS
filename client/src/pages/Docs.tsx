import { useState, type ChangeEvent } from 'react';
import { useItems, useStore } from '../lib/store';
import { prettyDate, today } from '../lib/dates';
import { formatMoney } from '../lib/money';
import { deleteFile, extractText, loadFile, receiptTotal, saveFile } from '../lib/ocr';
import { download } from '../lib/download';
import { Card, Empty, Page } from '../components/ui';
import type { Doc } from '../lib/types';

export default function Documents() {
  const docs = useItems('documents');
  const { add, update, remove, settings } = useStore();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setError('Choose a file smaller than 10 MB.');
    setError('');
    setBusy('Reading the file…');
    try {
      const text = await extractText(file, setBusy);
      const key = crypto.randomUUID();
      await saveFile(key, file);
      add('documents', { title: file.name, fileName: key, mime: file.type, size: file.size, text: text.slice(0, 50_000), date: today() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.');
    } finally {
      setBusy('');
    }
  }

  async function open(d: Doc) {
    const blob = await loadFile(d.fileName);
    if (!blob) return setError('The original file is on the device where you added it.');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = d.title;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const list = docs.filter((d) => `${d.title} ${d.text}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Page title="Documents" subtitle="Images, PDFs and text files. English and Tamil text is read on this device.">
      <Card title="Add a document">
        <label className={`btn-primary cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          Choose file<input type="file" aria-label="Choose file" accept="image/*,application/pdf,text/plain" className="sr-only" onChange={upload} />
        </label>
        {busy && <p role="status" className="mt-3 animate-pulse text-sm text-mute">{busy}</p>}
        {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
      </Card>
      <input className="field" aria-label="Search documents" placeholder="Search inside documents" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 ? <Empty>No documents found.</Empty> : list.map((d) => {
        const total = receiptTotal(d.text);
        return (
          <Card key={d.id}>
            <p className="break-all text-sm font-medium">{d.title}</p>
            <p className="text-xs text-mute">{prettyDate(d.date)} · {Math.ceil(d.size / 1024)} KB</p>
            <details className="mt-2"><summary className="cursor-pointer text-sm text-accent">Extracted text</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-sans text-xs text-mute">{d.text || 'No text found.'}</pre></details>
            <label className="mt-3 block max-w-xs text-xs text-mute">Expiry date (optional)<input type="date" className="field mt-1" value={d.expiry ?? ''} onChange={(e) => update('documents', d.id, { expiry: e.target.value || undefined })} /></label>
            <div className="mt-3 flex flex-wrap gap-2">
              {total && <button className="btn-primary" onClick={() => {
                if (confirm(`Add ${formatMoney(total, settings.currency)} as an expense?`)) add('transactions', { kind: 'expense', amount: total, category: 'Other', date: today(), note: d.title });
              }}>Add {formatMoney(total, settings.currency)} expense</button>}
              <button className="btn-ghost" onClick={() => void open(d)}>Download</button>
              <button className="btn-ghost" onClick={() => download(`${d.title}.txt`, d.text, 'text/plain')}>Save text</button>
              <button className="btn-ghost" onClick={() => { if (confirm('Delete this document?')) { remove('documents', d.id); void deleteFile(d.fileName); } }}>Delete</button>
            </div>
          </Card>
        );
      })}
    </Page>
  );
}

// Text extraction runs in the browser; files are never uploaded.
import { parseMoney } from './money';

async function ocr(images: (Blob | HTMLCanvasElement)[], onProgress: (s: string) => void) {
  const { createWorker } = await import('tesseract.js');
  const base = `${location.origin}/ocr`;
  const worker = await createWorker(['eng', 'tam'], 1, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core`, langPath: `${base}/lang` });
  try {
    let text = '';
    for (const [i, image] of images.entries()) {
      onProgress(`Reading page ${i + 1} of ${images.length}…`);
      text += (await worker.recognize(image)).data.text + '\n';
    }
    return text.trim();
  } finally {
    await worker.terminate();
  }
}

export async function extractText(file: File, onProgress: (s: string) => void): Promise<string> {
  if (file.type.startsWith('text/')) return (await file.text()).slice(0, 50_000);
  if (file.type.startsWith('image/')) return ocr([file], onProgress);
  if (file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
    try {
      const pdf = await task.promise;
      const pages = Math.min(pdf.numPages, 10);
      let text = '';
      for (let n = 1; n <= pages; n++) {
        const content = await (await pdf.getPage(n)).getTextContent();
        text += content.items.map((i) => ('str' in i ? i.str : '')).join(' ') + '\n';
      }
      if (text.trim().length > 20) return text.trim().slice(0, 50_000);
      // Scanned PDF: draw each page and OCR it.
      const canvases: HTMLCanvasElement[] = [];
      for (let n = 1; n <= pages; n++) {
        const page = await pdf.getPage(n);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        canvases.push(canvas);
      }
      return ocr(canvases, onProgress);
    } finally {
      await task.destroy();
    }
  }
  throw new Error('Use an image, PDF or text file.');
}

/** Best guess at a receipt total; the user always confirms it. */
export function receiptTotal(text: string): number | null {
  const amounts = (line: string) => (line.match(/\d[\d,]*(?:\.\d{1,2})?/g) ?? []).map(parseMoney).filter((v): v is number => v !== null && v > 0 && v < 1e11);
  const lines = text.split('\n');
  const totals = lines.filter((l) => /total|amount (due|paid|payable)|net payable|மொத்தம்/i.test(l) && !/sub\s*-?total/i.test(l)).flatMap(amounts);
  return totals.length ? Math.max(...totals) : null;
}

/* Original files are kept in IndexedDB, which is separate for each browser. */
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('lifeos-files', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction('files', mode);
    const req = fn(tx.objectStore('files'));
    tx.oncomplete = () => { d.close(); resolve(req.result); };
    tx.onerror = () => { d.close(); reject(tx.error); };
  });
}
export const saveFile = (key: string, file: Blob) => run('readwrite', (s) => s.put(file, key));
export const loadFile = (key: string) => run<Blob | undefined>('readonly', (s) => s.get(key));
export const deleteFile = (key: string) => run('readwrite', (s) => s.delete(key));
export const clearFiles = () => run('readwrite', (s) => s.clear());

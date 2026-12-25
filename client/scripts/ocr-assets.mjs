// Copies the OCR engine and language files into public/ so OCR runs without any external CDN.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const dir = (pkg) => path.dirname(require.resolve(`${pkg}/package.json`));
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'ocr');
mkdirSync(path.join(out, 'core'), { recursive: true });
mkdirSync(path.join(out, 'lang'), { recursive: true });

copyFileSync(path.join(dir('tesseract.js'), 'dist', 'worker.min.js'), path.join(out, 'worker.min.js'));
const core = dir('tesseract.js-core');
for (const f of readdirSync(core)) if (/lstm\.wasm\.js$/.test(f)) copyFileSync(path.join(core, f), path.join(out, 'core', f));
for (const lang of ['eng', 'tam']) {
  copyFileSync(path.join(dir(`@tesseract.js-data/${lang}`), '4.0.0_best_int', `${lang}.traineddata.gz`), path.join(out, 'lang', `${lang}.traineddata.gz`));
}

// Remembers, for this browser tab only, that the welcome screen was passed.
const KEY = 'lifeos-entered';
export function hasEntered() {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function setEntered(value: boolean) {
  try { if (value) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch { /* storage blocked: show the welcome screen again */ }
}

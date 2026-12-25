import { addDays, toISO } from './dates';
import type { Event } from './types';

type NewEvent = Omit<Event, 'id' | 'updatedAt'>;
const compact = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const unescape = (s: string) => s.replace(/\\([\\,;nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? ' ' : c));

export function toICS(events: Event[]): string {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const body = events.flatMap((e) => [
    'BEGIN:VEVENT', `UID:${e.id}@lifeos`, `DTSTAMP:${stamp}`,
    `DTSTART:${compact(e.date, e.start)}`, `DTEND:${compact(e.date, e.end)}`,
    ...(e.repeat === 'none' ? [] : [`RRULE:FREQ=${e.repeat.toUpperCase()}`]),
    `SUMMARY:${escape(e.title)}`, 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LifeOS//EN', ...body, 'END:VCALENDAR', ''].join('\r\n');
}

function parseStamp(value: string) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (!h) return { date: `${y}-${mo}-${d}`, time: null };
  if (z) {
    const local = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
    return { date: toISO(local), time: `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}` };
  }
  return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}` };
}

/** Reads simple events. Named time zones are treated as local time; complex repeat rules import once. */
export function parseICS(text: string): NewEvent[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const out: NewEvent[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = {};
    else if (line === 'END:VEVENT' && cur) {
      const start = parseStamp(cur.DTSTART ?? '');
      const end = parseStamp(cur.DTEND ?? '');
      if (start) {
        const freq = /^FREQ=(DAILY|WEEKLY|MONTHLY)$/.exec(cur.RRULE ?? '')?.[1];
        const startTime = start.time ?? '00:00';
        let endTime = end && end.time && end.date === start.date ? end.time : '23:59';
        if (!start.time || (end && end.date > addDays(start.date, 1))) endTime = '23:59';
        out.push({
          title: unescape(cur.SUMMARY ?? 'Untitled').slice(0, 200), date: start.date, start: startTime,
          end: endTime > startTime ? endTime : '23:59', repeat: freq ? (freq.toLowerCase() as NewEvent['repeat']) : 'none',
          externalId: cur.UID ? `ics:${cur.UID}:${cur['RECURRENCE-ID'] ?? ''}` : undefined,
        });
      }
      cur = null;
    } else if (cur) {
      const i = line.indexOf(':');
      if (i > 0) cur[line.slice(0, i).split(';')[0]] ??= line.slice(i + 1);
    }
  }
  return out;
}

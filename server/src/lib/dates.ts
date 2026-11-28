import { DateTime, IANAZone } from 'luxon';

/** All streak/day logic uses "date keys" (YYYY-MM-DD) in the user's own IANA timezone, computed on the server. */
export const isValidTimezone = (tz: string) => IANAZone.isValidZone(tz);
export const safeZone = (tz?: string) => (tz && isValidTimezone(tz) ? tz : 'UTC');

export function dateKey(tz: string, at: Date = new Date()): string {
  return DateTime.fromJSDate(at).setZone(safeZone(tz)).toISODate()!;
}
export function addDays(key: string, n: number): string {
  return DateTime.fromISO(key, { zone: 'UTC' }).plus({ days: n }).toISODate()!;
}
/** whole days from a to b (b - a) */
export function diffDays(a: string, b: string): number {
  return Math.round(DateTime.fromISO(b, { zone: 'UTC' }).diff(DateTime.fromISO(a, { zone: 'UTC' }), 'days').days);
}
export function isoWeekKey(key: string): string {
  const d = DateTime.fromISO(key, { zone: 'UTC' });
  return `${d.weekYear}-W${String(d.weekNumber).padStart(2, '0')}`;
}
export function weekStartKey(key: string): string {
  return DateTime.fromISO(key, { zone: 'UTC' }).startOf('week').toISODate()!;
}
export function monthStartKey(key: string): string {
  return DateTime.fromISO(key, { zone: 'UTC' }).startOf('month').toISODate()!;
}
/** The instant at which the user's current local day ends. */
export function nextLocalMidnight(tz: string, at: Date = new Date()): Date {
  return DateTime.fromJSDate(at).setZone(safeZone(tz)).plus({ days: 1 }).startOf('day').toJSDate();
}
export function localHour(tz: string, at: Date = new Date()): number {
  return DateTime.fromJSDate(at).setZone(safeZone(tz)).hour;
}
/** 1 = Monday … 7 = Sunday */
export function localWeekday(tz: string, at: Date = new Date()): number {
  return DateTime.fromJSDate(at).setZone(safeZone(tz)).weekday;
}
export function rangeKeys(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}

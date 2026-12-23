import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import type { TaskPriority } from './types';

const RELEASE_DATE_STEPS = [
  { maxDays: -1, color: '#ff3030' },
  { maxDays: 0, color: '#ff5d5d' },
  { maxDays: 1, color: '#ff755d' },
  { maxDays: 2, color: '#ff8d5d' },
  { maxDays: 3, color: '#ffa55d' },
  { maxDays: 4, color: '#ffbd5d' },
  { maxDays: 5, color: '#ffd55d' },
  { maxDays: 6, color: '#f0dd65' },
  { maxDays: 7, color: '#d7dd6b' },
  { maxDays: 10, color: '#bedc71' },
  { maxDays: 14, color: '#a5dc77' },
  { maxDays: 21, color: '#8cdb7d' },
  { maxDays: 30, color: '#73db83' },
  { maxDays: 60, color: '#5bd88b' },
  { maxDays: Infinity, color: '#43d592' },
];

export function normalizePriority(value: unknown): TaskPriority {
  return value === 'P0' || value === 'P1' ? value : 'P2';
}

export function normalizeReleaseDate(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = parseISO(value);
  return isValid(date) && format(date, 'yyyy-MM-dd') === value ? value : undefined;
}

export function localDate(date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function releaseDateLabel(value: string, today: string): string {
  if (value === today) return '今天';
  return format(parseISO(value), value.slice(0, 4) === today.slice(0, 4) ? 'M/d' : 'yyyy/M/d');
}

export function releaseDateUrgency(value: string | undefined, today: string) {
  const date = normalizeReleaseDate(value);
  const current = normalizeReleaseDate(today);
  if (!date || !current) return undefined;
  // Calendar-day arithmetic keeps the color stable across DST and time zones.
  const days = differenceInCalendarDays(parseISO(date), parseISO(current));
  const tier = RELEASE_DATE_STEPS.findIndex((step) => days <= step.maxDays);
  return { days, tier, color: RELEASE_DATE_STEPS[tier].color, overdue: days < 0 };
}

export function shouldCommitEnter(event: React.KeyboardEvent<HTMLInputElement>) {
  return event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229;
}

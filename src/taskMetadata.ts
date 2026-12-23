import { format, isValid, parseISO } from 'date-fns';
import type { TaskPriority } from './types';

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

export function shouldCommitEnter(event: React.KeyboardEvent<HTMLInputElement>) {
  return event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229;
}

import type { Me } from './api';

export function parseJson(value: unknown): Record<string, any> {
  if (!value) return {};
  if (typeof value === 'object') return value as Record<string, any>;
  try {
    return JSON.parse(String(value)) as Record<string, any>;
  } catch {
    return {};
  }
}

export function notificationText(i18nKey: string, payload: unknown,
                                 tr: (key: string, vars?: Record<string, string | number | undefined>) => string): string {
  const vars = parseJson(payload);
  const key = i18nKey.startsWith('notification.') ? i18nKey : `notification.${i18nKey}`;
  return tr(key, vars);
}

/** Mirrors the server: only granted permission codes decide access, never the role label. */
export function can(me: Me | null, code: string): boolean {
  return !!me && me.permissions.includes(code);
}

let dateFormat = 'YYYY-MM-DD';
let workspaceTimezone = '';

/** Keeps the workspace timezone available to fallback date helpers. */
export function setWorkspaceTimezone(next: unknown) {
  const value = String(next ?? '');
  try {
    if (!value) throw new Error('empty');
    Intl.DateTimeFormat('en', { timeZone: value });
    workspaceTimezone = value;
  } catch {
    workspaceTimezone = '';
  }
}

/** Keeps the workspace date format available to plain formatting helpers. */
export function setDateFormat(next: unknown) {
  const value = String(next ?? '');
  dateFormat = value === 'MM/DD/YYYY' || value === 'DD/MM/YYYY' ? value : 'YYYY-MM-DD';
}

export function dateOnly(value: unknown): string {
  if (!value) return '—';
  const text = String(value);
  const day = text.substring(0, 10);
  if (day.length !== 10) return text;
  const [year, month, date] = day.split('-');
  if (dateFormat === 'MM/DD/YYYY') return `${month}/${date}/${year}`;
  if (dateFormat === 'DD/MM/YYYY') return `${date}/${month}/${year}`;
  return day;
}

export function dateTime(value: unknown): string {
  if (!value) return '—';
  const text = String(value).replace('T', ' ');
  const day = dateOnly(text);
  return text.length >= 19 ? `${day} ${text.substring(10, 19)}` : day;
}

/** Translates a server error code and falls back to the server message. */
export function errorText(failure: unknown, tr: (key: string) => string): string {
  const code = (failure as { code?: string } | null)?.code;
  if (code) {
    const key = `error.${code}`;
    const translated = tr(key);
    if (translated !== key) return translated;
  }
  const message = (failure as Error | null)?.message;
  return message || tr('msg.failed');
}

/** Whole days between the workspace-local today and the given date; negative means passed. */
export function daysUntil(value: unknown): number | null {
  if (!value) return null;
  const day = String(value).substring(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: workspaceTimezone || undefined,
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const field = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const now = `${field('year')}-${field('month')}-${field('day')}`;
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${now}T00:00:00Z`)) / 86400000);
}

export function num(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatBytes(value: unknown): string {
  const bytes = Number(value ?? 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function fileKind(mime: unknown): 'image' | 'pdf' | 'text' | 'other' {
  const value = String(mime ?? '').toLowerCase();
  if (value.startsWith('image/')) return 'image';
  if (value === 'application/pdf') return 'pdf';
  if (value.startsWith('text/') || value.includes('json') || value.includes('csv')
    || value.includes('xml') || value.includes('javascript')) return 'text';
  return 'other';
}

export function listFromText(value: string): (string | number)[] {
  return value.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => (/^-?\d+$/.test(entry) ? Number(entry) : entry));
}

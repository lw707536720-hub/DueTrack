import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { useApp } from '../store';
import { dateOnly, daysUntil, errorText } from '../utils';

const paths: Record<string, string> = {
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  items: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  work: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  recurring: 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87',
  departments: 'M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 21V9h4a2 2 0 0 1 2 2v10M9 7h2M9 11h2',
  members: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  roles: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  handovers: 'M4 8h16M4 8l4-4M4 8l4 4M20 16H4M20 16l-4-4M20 16l-4 4',
  import: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  export: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  settings: 'M4 7h16M4 12h16M4 17h16M9 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4M15 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4M11 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  tags: 'M20 12l-8 8-9-9V3h8l9 9zM7.5 7.5h.01',
  archive: 'M3 4h18v4H3zM5 8v12h14V8M9 12h6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  plus: 'M12 5v14M5 12h14',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
  close: 'M18 6L6 18M6 6l12 12',
  chevron: 'M9 18l6-6-6-6',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  refresh: 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  check: 'M20 6L9 17l-5-5',
  calendar: 'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18',
  layers: 'M12 2 2 7l10 5 10-5-10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  folder: 'M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  loop: 'M17 2l4 4-4 4M7 22l-4-4 4-4M21 6H8a4 4 0 0 0-4 4v1M3 18h13a4 4 0 0 0 4-4v-1',
  siren: 'M7 18v-5a5 5 0 0 1 10 0v5M3 21h18M12 3V1M5 6L3.6 4.6M19 6l1.4-1.4',
  building: 'M9 3h6v4H9zM3 17h6v4H3zM15 17h6v4h-6zM12 7v5M6 17v-3h12v3',
  database: 'M12 7c4.42 0 8-1.34 8-3s-3.58-3-8-3-8 1.34-8 3 3.58 3 8 3zM4 4v16c0 1.66 3.58 3 8 3s8-1.34 8-3V4M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3',
  wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4'
};

export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const d = paths[name] ?? paths.items;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function PageHead({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <div className="page-sub muted small">{subtitle}</div>}
      </div>
      {actions && <div className="btn-row">{actions}</div>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = '' }: {
  title?: string; subtitle?: string; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <div>
            {title && <div className="card-title">{title}</div>}
            {subtitle && <div className="muted small">{subtitle}</div>}
          </div>
          {actions && <div className="btn-row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, tone = 'default', icon }: {
  label: string; value: ReactNode; tone?: 'default' | 'danger' | 'warn' | 'ok' | 'info'; icon?: string;
}) {
  return (
    <div className={`stat tone-${tone}`}>
      <div className="stat-top">
        <span className="label">{label}</span>
        {icon && <span className="stat-icon"><Icon name={icon} /></span>}
      </div>
      <div className="value">{value ?? '—'}</div>
    </div>
  );
}

export function Badge({ value, kind = '' }: { value?: string | null; kind?: string }) {
  const { tr } = useApp();
  if (!value) return <span className="muted">—</span>;
  const key = String(value).toUpperCase();
  const tone = kind === 'notification'
    ? (['OVERDUE', 'REMINDER_FAILED', 'REJECTED', 'EXTENSION_REJECTED'].includes(key) ? 'danger'
      : ['DUE_SOON', 'PENDING_REVIEW', 'EXTENSION_REQUESTED'].includes(key) ? 'warn'
        : ['EXTENSION_APPROVED', 'HANDOVER'].includes(key) ? 'ok' : 'info')
    : kind === 'status'
      ? (['COMPLETED', 'ACTIVE'].includes(key) ? 'ok'
        : ['OVERDUE', 'CANCELLED', 'FAILED', 'UNASSIGNED'].includes(key) ? 'danger'
          : ['DUE_SOON', 'PENDING_REVIEW', 'IN_PROGRESS', 'PLANNED', 'RETRIED',
            'SUSPENDED', 'DISABLED', 'LOCKED', 'PAUSED'].includes(key) ? 'warn'
            : ['REMOVED', 'ARCHIVED'].includes(key) ? ''
              : 'info')
      : kind === 'risk'
        ? (key === 'OVERDUE' || key === 'UNASSIGNED' ? 'danger' : key === 'DUE_SOON' ? 'warn' : 'ok')
        : kind === 'planStatus'
          ? (key === 'FAILED' ? 'danger' : key === 'RETRIED' || key === 'SKIPPED' || key === 'SUPERSEDED' ? 'warn'
            : key === 'SENT' ? 'ok' : 'info')
          : '';
  const lookup = kind === 'notification' ? `notificationType.${key}` : `${kind}.${key}`;
  const label = kind ? tr(lookup) : value;
  return <span className={`badge ${tone}`}><span className="dot" />{label === lookup ? value : label}</span>;
}

/** Absolute date plus the distance to it, so "when" never needs mental arithmetic. */
export function DueDate({ value, daysLeft }: { value: unknown; daysLeft?: unknown }) {
  const { tr } = useApp();
  // Prefer the server value computed in the workspace time zone; fall back to local math.
  const serverDays = typeof daysLeft === 'number' ? daysLeft : null;
  const days = serverDays ?? daysUntil(value);
  if (days === null) return <span className="muted">—</span>;
  const tone = days < 0 ? 'danger' : days <= 7 ? 'warn' : '';
  const relative = days < 0
    ? tr('due.overdue', { n: Math.abs(days) })
    : days === 0 ? tr('due.today') : tr('due.inDays', { n: days });
  return (
    <span className={`due ${tone}`}>
      <span className="due-date mono">{dateOnly(value)}</span>
      <span className="due-rel">{relative}</span>
    </span>
  );
}

export function Button({ children, onClick, kind = 'default', size = '', icon, disabled, type = 'button', title }: {
  children?: ReactNode; onClick?: () => void;
  kind?: 'default' | 'primary' | 'danger' | 'danger-solid' | 'ghost';
  size?: 'sm' | ''; icon?: string; disabled?: boolean; type?: 'button' | 'submit'; title?: string;
}) {
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
            className={`btn ${kind} ${size}`}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <span className="field-hint muted small">{hint}</span>}
    </label>
  );
}

export function Modal({ title, children, onClose, footer, wide = false, dirty = false }: {
  title: string; children: ReactNode; onClose: () => void; footer?: ReactNode;
  wide?: boolean; dirty?: boolean;
}) {
  const { tr } = useApp();
  const [askDiscard, setAskDiscard] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  /** Keyboard users must stay inside the dialog while it is open. */
  function trapFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!nodes || nodes.length === 0) return;
    const list = Array.from(nodes);
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const requestClose = useCallback(() => {
    if (dirty) setAskDiscard(true); else onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      bodyRef.current?.querySelector<HTMLElement>('input, select, textarea')?.focus();
    }, 30);
    return () => {
      window.clearTimeout(timer);
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // The topmost dialog owns Escape; nested ConfirmDialog stops propagation at capture.
      if (document.querySelector('.modal.confirm')) return;
      if (askDiscard) return;
      requestClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [requestClose, askDiscard]);

  return (
    <>
      <div className="modal-backdrop" onMouseDown={requestClose}>
        <div className={`modal ${wide ? 'wide' : ''}`} ref={dialogRef} role="dialog" aria-modal="true"
             onKeyDown={trapFocus} onMouseDown={(event) => event.stopPropagation()}>
          <div className="modal-head">
            <strong>{title}</strong>
            <button className="icon-btn" onClick={requestClose} aria-label={tr('common.close')}>
              <Icon name="close" />
            </button>
          </div>
          <div className="modal-body" ref={bodyRef}>{children}</div>
          {footer && <div className="modal-foot">{footer}</div>}
        </div>
      </div>
      {askDiscard && (
        <ConfirmDialog title={tr('common.unsavedTitle')} confirmLabel={tr('common.discard')}
                       cancelLabel={tr('common.cancel')}
                       onClose={() => setAskDiscard(false)}
                       onConfirm={() => { setAskDiscard(false); onClose(); }}>
          {tr('common.unsavedBody')}
        </ConfirmDialog>
      )}
    </>
  );
}

/** Blocking confirmation for destructive actions; the confirm button is unavailable while busy. */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel, busy = false, onConfirm, onClose }: {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { tr } = useApp();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      dialogRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    }, 30);
    return () => {
      window.clearTimeout(timer);
      previous?.focus?.();
    };
  }, []);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || busy) return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [onClose, busy]);
  function trapFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!nodes || nodes.length === 0) return;
    const list = Array.from(nodes);
    if (event.shiftKey && document.activeElement === list[0]) {
      event.preventDefault();
      list[list.length - 1].focus();
    } else if (!event.shiftKey && document.activeElement === list[list.length - 1]) {
      event.preventDefault();
      list[0].focus();
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={() => { if (!busy) onClose(); }}>
      <div className="modal confirm" role="alertdialog" aria-modal="true" ref={dialogRef}
           onKeyDown={trapFocus}
           onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <strong>{title}</strong>
          <button className="icon-btn" onClick={onClose} aria-label={tr('common.close')} disabled={busy}>
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body"><div className="confirm-text">{children}</div></div>
        <div className="modal-foot">
          <Button onClick={onClose} disabled={busy}>{cancelLabel ?? tr('common.cancel')}</Button>
          <Button kind="danger-solid" onClick={onConfirm} disabled={busy}>
            {busy ? tr('common.loading') : (confirmLabel ?? tr('common.delete'))}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Pairs a destructive row action with a blocking confirmation.
 * Usage: `const [confirmDelete, confirmNode] = useConfirmDelete({...})`
 * then `onClick={() => confirmDelete(row, doRemove)}` and render `confirmNode`.
 */
export function useConfirmDelete(options: {
  title: string;
  body: (row: any) => ReactNode;
  confirmLabel?: string;
  onError?: (failure: unknown) => void;
}) {
  const { tr } = useApp();
  const [target, setTarget] = useState<{ row: any; action: (row: any) => Promise<void> } | null>(null);
  const [busy, setBusy] = useState(false);

  function request(row: any, action: (row: any) => Promise<void>) {
    setTarget({ row, action });
  }

  async function run() {
    if (!target) return;
    setBusy(true);
    try {
      await target.action(target.row);
      setTarget(null);
    } catch (failure) {
      options.onError?.(failure);
    } finally {
      setBusy(false);
    }
  }

  const node = target ? (
    <ConfirmDialog title={options.title} confirmLabel={options.confirmLabel ?? tr('common.delete')}
                   busy={busy} onClose={() => setTarget(null)} onConfirm={run}>
      {options.body(target.row)}
    </ConfirmDialog>
  ) : null;

  return [request, node] as const;
}

export type Column = {
  key: string;
  label: string;
  render?: (row: any) => ReactNode;
  width?: string;
};

export function DataTable({ columns, rows, onRow, empty, selectable = false, selected, onToggle, onToggleAll }: {
  columns: Column[]; rows: any[]; onRow?: (row: any) => void; empty?: string;
  selectable?: boolean;
  selected?: Set<string | number>;
  onToggle?: (key: string | number) => void;
  onToggleAll?: (checked: boolean) => void;
}) {
  const { tr } = useApp();
  const rowKey = (row: any, index: number): string | number => row.id ?? index;
  const isChecked = (row: any, index: number) => !!selected?.has(rowKey(row, index));
  const allChecked = rows.length > 0 && rows.every((row, index) => isChecked(row, index));
  const someChecked = !allChecked && rows.some((row, index) => isChecked(row, index));
  // Mobile cards keep every row actionable: the trailing actions column is pinned to the card.
  const actionsColumn = columns.length >= 5 && columns[columns.length - 1].key === 'actions'
    ? columns[columns.length - 1] : undefined;

  if (!rows.length) {
    return <div className="empty"><Icon name="list" size={22} /><div>{empty ?? tr('common.noData')}</div></div>;
  }
  return (
    <>
      <div className="table-wrap desktop-table">
        <table className={`table ${selectable ? 'has-select' : ''}`}>
          <thead>
            <tr>
              {selectable && (
                <th className="col-select">
                  <input type="checkbox" checked={allChecked} aria-label={tr('common.selectAll')}
                         ref={(element) => { if (element) element.indeterminate = someChecked; }}
                         onChange={(event) => onToggleAll?.(event.target.checked)} />
                </th>
              )}
              {columns.map((c) => <th key={c.key} style={c.width ? { width: c.width } : undefined}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={rowKey(row, index)}
                  className={`${onRow ? 'clickable' : ''} ${isChecked(row, index) ? 'selected' : ''}`}
                  tabIndex={onRow ? 0 : undefined}
                  onClick={() => onRow?.(row)}
                  onKeyDown={onRow ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onRow(row);
                    }
                  } : undefined}>
                {selectable && (
                  <td className="col-select" onClick={(event) => event.stopPropagation()}>
                    <input type="checkbox" checked={isChecked(row, index)}
                           aria-label={tr('common.selectRow')}
                           onChange={() => onToggle?.(rowKey(row, index))} />
                  </td>
                )}
                {columns.map((c) => <td key={c.key}>{c.render ? c.render(row) : (row[c.key] ?? '—')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-cards">
        {rows.map((row, index) => (
          <div key={rowKey(row, index)}
               className={`mcard ${onRow ? 'clickable' : ''} ${isChecked(row, index) ? 'selected' : ''}`}
               tabIndex={onRow ? 0 : undefined}
               onClick={() => onRow?.(row)}
               onKeyDown={onRow ? (event) => {
                 if (event.key === 'Enter' || event.key === ' ') {
                   event.preventDefault();
                   onRow(row);
                 }
               } : undefined}>
            <div className="mcard-title">
              {selectable && (
                <input type="checkbox" className="mcard-check" checked={isChecked(row, index)}
                       aria-label={tr('common.selectRow')}
                       onClick={(event) => event.stopPropagation()}
                       onChange={() => onToggle?.(rowKey(row, index))} />
              )}
              <span>{columns[0]?.render ? columns[0].render(row) : row[columns[0]?.key]}</span>
            </div>
            {columns.slice(1, 5).map((c) => (
              <div className="mcard-row" key={c.key}>
                <span className="muted">{c.label}</span>
                <span>{c.render ? c.render(row) : (row[c.key] ?? '—')}</span>
              </div>
            ))}
            {actionsColumn && (
              <div className="mcard-actions" onClick={(event) => event.stopPropagation()}>
                {actionsColumn.render ? actionsColumn.render(row) : row[actionsColumn.key]}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export function Tabs({ tabs, value, onChange }: {
  tabs: Array<{ key: string; label: string }>; value: string; onChange: (key: string) => void;
}) {
  return (
    <div className="tabs">
      {tabs.map((tab) => (
        <button key={tab.key} className={`tab ${value === tab.key ? 'active' : ''}`}
                onClick={() => onChange(tab.key)}>{tab.label}</button>
      ))}
    </div>
  );
}

export function Pager({ page, size, total, onChange, sizes, onSize }: {
  page: number; size: number; total: number; onChange: (page: number) => void;
  sizes?: number[]; onSize?: (size: number) => void;
}) {
  const { tr } = useApp();
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="pager">
      <span className="muted small">{tr('common.page')} {page} {tr('common.of')} {pages} · {total} {tr('common.total')}</span>
      <div className="btn-row">
        {sizes && onSize && (
          <select className="select" style={{ width: 'auto' }} value={size} aria-label={tr('common.pageSize')}
                  onChange={(event) => onSize(Number(event.target.value))}>
            {sizes.map((entry) => (
              <option key={entry} value={entry}>{entry} {tr('common.pageSize')}</option>
            ))}
          </select>
        )}
        <Button size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>{tr('common.previous')}</Button>
        <Button size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>{tr('common.next')}</Button>
      </div>
    </div>
  );
}

export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { tr } = useApp();
  const trRef = useRef(tr);
  trRef.current = tr;
  const sequence = useRef(0);
  const stable = useCallback(loader, deps);
  const reload = useCallback(() => {
    const current = ++sequence.current;
    setLoading(true);
    setError('');
    stable()
      .then((value) => { if (current === sequence.current) setData(value); })
      .catch((failure: unknown) => {
        if (current === sequence.current) {
          setError(errorText(failure, trRef.current) || trRef.current('msg.loadFailed'));
        }
      })
      .finally(() => { if (current === sequence.current) setLoading(false); });
  }, [stable]);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload, setData };
}

/** Shows when a fixed-size list may be hiding older records. */
export function TruncationNote({ size }: { size: number }) {
  const { tr } = useApp();
  return <div className="calendar-note">{tr('common.listTruncated', { n: size })}</div>;
}

/** Placeholder rows keep the layout from collapsing while a page loads. */
export function Loading({ rows = 6 }: { rows?: number }) {
  const { tr } = useApp();
  return (
    <div className="skeleton-table" aria-busy="true">
      <span className="sr-only">{tr('common.loading')}</span>
      <div className="skeleton-row head" />
      {Array.from({ length: rows }, (_, index) => <div className="skeleton-row" key={index} />)}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return message ? <div className="error">{message}</div> : null;
}

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\uFEFF' + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

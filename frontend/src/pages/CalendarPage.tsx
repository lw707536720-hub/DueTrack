import { useEffect, useState, type MouseEvent } from 'react';
import { api, type Me, type Row } from '../api';
import { Button, Card, DataTable, ErrorNote, Icon, Loading, PageHead, useLoad } from '../components/ui';
import ItemDetailPage from './ItemDetailPage';
import { useApp } from '../store';
import { dateOnly } from '../utils';

type CalEntry = { row: Row; kind: 'action' | 'expiry' | 'overdue' };
type DayDetail = { day: string; items: CalEntry[] };
type Hover = { entry: CalEntry; x: number; y: number };

const CLOSED = new Set(['COMPLETED', 'CANCELLED', 'ARCHIVED']);
const HIDDEN_STATUSES = new Set(['COMPLETED', 'CANCELLED', 'ARCHIVED']);
const emptyFilters = {
  query: '', status: '', risk: '', categoryId: '', departmentId: '',
  ownerUserId: '', locationId: ''
};

/** Calendar grouping keys must stay in YYYY-MM-DD regardless of the workspace display format. */
function isoDay(value: unknown): string {
  if (!value) return '';
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.substring(0, 10) : '';
}

function shiftMonth(monthValue: string, delta: number): string {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) return '';
  const [year, index] = monthValue.split('-').map(Number);
  const date = new Date(year, index - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export default function CalendarPage({ me }: { me: Me | null }) {
  const { lang, tr } = useApp();
  const [month, setMonth] = useState('');
  const [params, setParams] = useState<Row>(() => ({ ...emptyFilters }));
  const [search, setSearch] = useState('');
  const [hover, setHover] = useState<Hover | null>(null);
  const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const key = JSON.stringify({ month, params });

  function requestParams(): Row {
    return { ...params, month: month || undefined, ownerId: params.ownerUserId };
  }
  const { data, loading, error, reload } = useLoad(() => api.calendar(requestParams()), [key]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setParams((current) => (current.query === search ? current : { ...current, query: search }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setHover(null);
      setDayDetail(null);
      setPeekId(null);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  function set(name: string, value: unknown) {
    setParams((current) => ({ ...current, [name]: value }));
  }
  function clearFilters() {
    setSearch('');
    setParams({ ...emptyFilters });
  }
  function showHover(event: MouseEvent<HTMLElement>, entry: CalEntry) {
    const x = Math.max(8, Math.min(event.clientX + 14, window.innerWidth - 308));
    const y = Math.max(8, Math.min(event.clientY + 14, window.innerHeight - 260));
    setHover({ entry, x, y });
  }
  function openItem(id: unknown) {
    setHover(null);
    setDayDetail(null);
    setPeekId(String(id));
  }

  const displayMonth = data?.month || month || '';
  const today = data?.today || '';
  const rows: Row[] = data?.rows ?? [];
  const weekStart = data?.weekStart === 'SUNDAY' ? 0 : 1;
  const byDay = new Map<string, CalEntry[]>();

  function put(day: string, entry: CalEntry) {
    if (!day) return;
    const list = byDay.get(day) ?? [];
    if (!list.some((existing) => existing.row.id === entry.row.id)) {
      list.push(entry);
      byDay.set(day, list);
    }
  }

  let year = 0;
  let index = 0;
  let daysInMonth = 0;
  let cells: (number | null)[] = [];
  if (/^\d{4}-\d{2}$/.test(displayMonth)) {
    [year, index] = displayMonth.split('-').map(Number);
    daysInMonth = new Date(year, index, 0).getDate();
    const lead = (new Date(year, index - 1, 1).getDay() - weekStart + 7) % 7;
    const totalCells = Math.ceil((lead + daysInMonth) / 7) * 7;
    cells = Array.from({ length: totalCells }, (_, position) => {
      const dayNumber = position - lead + 1;
      return dayNumber >= 1 && dayNumber <= daysInMonth ? dayNumber : null;
    });
    const prefix = `${year}-${String(index).padStart(2, '0')}-`;
    rows.forEach((row) => {
      const action = isoDay(row.actionDeadline);
      const expiry = isoDay(row.expiryDate);
      const main = action || expiry;
      if (action) put(action, { row, kind: 'action' });
      if (expiry) put(expiry, { row, kind: 'expiry' });
      if (main && !CLOSED.has(String(row.status)) && main < today) {
        for (let day = 1; day <= daysInMonth; day += 1) {
          put(`${prefix}${String(day).padStart(2, '0')}`, { row, kind: 'overdue' });
        }
      }
    });
  }

  const dow = Array.from({ length: 7 }, (_, offset) =>
    new Date(2024, 0, 7 + weekStart + offset)
      .toLocaleDateString(lang === 'zh-CN' ? 'zh-CN' : 'en-US', { weekday: 'short' }));
  const filtersActive = Object.values(params).some((value) => value !== '' && value !== undefined);

  return (
    <div>
      <PageHead title={tr('calendar.title')} subtitle={tr('calendar.subtitle')} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <input className="input grow" placeholder={tr('common.search')} value={search}
                 onChange={(event) => setSearch(event.target.value)} />
          <select className="select" value={params.status} onChange={(event) => set('status', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('common.status')}</option>
            {(dict?.statuses ?? []).filter((status: string) => !HIDDEN_STATUSES.has(status))
              .map((status: string) =>
                <option key={status} value={status}>{tr(`status.${status}`)}</option>)}
          </select>
          <select className="select" value={params.risk} onChange={(event) => set('risk', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('item.risk')}</option>
            {(dict?.risks ?? []).map((risk: string) =>
              <option key={risk} value={risk}>{tr(`risk.${risk}`)}</option>)}
          </select>
          <select className="select" value={params.categoryId} onChange={(event) => set('categoryId', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('item.category')}</option>
            {(dict?.categories ?? []).map((row: Row) =>
              <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <select className="select" value={params.departmentId} onChange={(event) => set('departmentId', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('common.department')}</option>
            {(dict?.departments ?? []).map((row: Row) =>
              <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <select className="select" value={params.ownerUserId} onChange={(event) => set('ownerUserId', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('common.owner')}</option>
            {(dict?.users ?? []).map((row: Row) =>
              <option key={row.id} value={row.id}>{row.displayName ?? row.email}</option>)}
          </select>
          <select className="select" value={params.locationId} onChange={(event) => set('locationId', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('item.location')}</option>
            {(dict?.locations ?? []).map((row: Row) =>
              <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <Button size="sm" icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>
          <Button size="sm" onClick={clearFilters} disabled={!filtersActive}>{tr('common.clearFilters')}</Button>
        </div>
        {data?.truncated && <div className="calendar-note">{tr('calendar.truncated', { n: 2000 })}</div>}
        <div className="calendar-head">
          <div className="btn-row">
            <Button size="sm" onClick={() => setMonth(shiftMonth(displayMonth, -1))} disabled={!displayMonth}>
              {tr('common.prevMonth')}
            </Button>
            <Button size="sm" onClick={() => setMonth('')}>{tr('common.today')}</Button>
            <Button size="sm" onClick={() => setMonth(shiftMonth(displayMonth, 1))} disabled={!displayMonth}>
              {tr('common.nextMonth')}
            </Button>
          </div>
          <div className="calendar-month">{displayMonth}</div>
        </div>
        {loading && !data ? <Loading /> : (
          <>
            <div className="calendar-grid">
              {dow.map((label, position) => <div className="calendar-dow" key={`dow-${position}`}>{label}</div>)}
              {cells.map((dayNumber, position) => {
                if (dayNumber === null) {
                  return <div className="calendar-cell blank" key={`blank-${position}`} />;
                }
                const dayKey = `${year}-${String(index).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
                const items = byDay.get(dayKey) ?? [];
                return (
                  <div className={`calendar-cell ${dayKey === today ? 'today' : ''}`} key={dayKey}>
                    <span className="day">{dayNumber}</span>
                    {items.slice(0, 3).map((entry) => (
                      <button key={`${entry.row.id}-${entry.kind}`} type="button"
                              className={`cal-event kind-${entry.kind} ${
                                entry.row.risk === 'OVERDUE' ? 'overdue'
                                  : entry.row.risk === 'DUE_SOON' ? 'soon' : ''}`}
                              aria-label={`${entry.row.itemNo ?? ''} ${entry.row.title ?? ''}`}
                              onMouseEnter={(event) => showHover(event, entry)}
                              onMouseMove={(event) => showHover(event, entry)}
                              onMouseLeave={() => setHover(null)}
                              onFocus={() => setHover(null)}
                              onClick={() => openItem(entry.row.id)}>
                        <span className={`cal-tag tag-${entry.kind}`}>{tr(`calendar.tag.${entry.kind}`)}</span>
                        <span className="cal-event-title">{entry.row.title}</span>
                      </button>
                    ))}
                    {items.length > 3 && (
                      <button type="button" className="cal-more"
                              onMouseEnter={() => setHover(null)}
                              onClick={() => {
                                setHover(null);
                                setPeekId(null);
                                setDayDetail({ day: dayKey, items });
                              }}>
                        {tr('calendar.more', { n: items.length - 3 })}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {rows.length === 0 && <div className="empty">{tr('calendar.empty')}</div>}
          </>
        )}
      </Card>

      {hover && (
        <div className="cal-hover-card" style={{ left: hover.x, top: hover.y }} role="tooltip">
          <div className="cal-hover-head">
            <span className="cal-hover-no mono">{hover.entry.row.itemNo ?? '—'}</span>
            <strong>{hover.entry.row.title ?? '—'}</strong>
          </div>
          <div className="cal-hover-grid">
            <span>{tr('common.status')}</span><span>{tr(`status.${hover.entry.row.status}`)}</span>
            <span>{tr('calendar.kind')}</span><span>{tr(`calendar.kind.${hover.entry.kind}`)}</span>
            <span>{tr('item.risk')}</span><span>{tr(`risk.${hover.entry.row.risk ?? 'NONE'}`)}</span>
            <span>{tr('common.owner')}</span><span>{hover.entry.row.ownerName ?? '—'}</span>
            <span>{tr('common.department')}</span><span>{hover.entry.row.departmentName ?? '—'}</span>
            <span>{tr('item.actionDeadline')}</span><span>{dateOnly(hover.entry.row.actionDeadline)}</span>
            <span>{tr('item.expiryDate')}</span><span>{dateOnly(hover.entry.row.expiryDate)}</span>
          </div>
          <div className="cal-hover-hint">{tr('calendar.hoverHint')}</div>
        </div>
      )}

      {dayDetail && (
        <>
          <div className="peek-scrim" onClick={() => setDayDetail(null)} />
          <aside className="item-drawer calendar-day-drawer" role="dialog" aria-modal="true"
                 aria-label={tr('calendar.dayTitle', { date: dayDetail.day })}>
            <header className="item-drawer-head">
              <div className="item-drawer-title">
                <span className="item-drawer-no mono">{tr('calendar.title')}</span>
                <h2>{tr('calendar.dayTitle', { date: dayDetail.day })}</h2>
              </div>
              <button className="icon-btn" onClick={() => setDayDetail(null)} aria-label={tr('common.close')}>
                <Icon name="close" />
              </button>
            </header>
            <div className="item-drawer-body">
              <DataTable
                columns={[
                  { key: 'itemNo', label: tr('item.itemNo'), render: (entry: CalEntry) => entry.row.itemNo ?? '—' },
                  { key: 'title', label: tr('common.title'), render: (entry: CalEntry) => entry.row.title ?? '—' },
                  { key: 'kind', label: tr('calendar.kind'), render: (entry: CalEntry) => tr(`calendar.kind.${entry.kind}`) },
                  { key: 'status', label: tr('common.status'), render: (entry: CalEntry) => tr(`status.${entry.row.status}`) },
                  { key: 'owner', label: tr('common.owner'), render: (entry: CalEntry) => entry.row.ownerName ?? '—' },
                  { key: 'risk', label: tr('item.risk'), render: (entry: CalEntry) => tr(`risk.${entry.row.risk ?? 'NONE'}`) },
                ]}
                rows={dayDetail.items}
                onRow={(entry: CalEntry) => openItem(entry.row.id)}
                empty={tr('calendar.empty')}
              />
            </div>
          </aside>
        </>
      )}
      {peekId && <ItemDetailPage me={me} itemId={peekId} drawer onClose={() => setPeekId(null)} />}
    </div>
  );
}

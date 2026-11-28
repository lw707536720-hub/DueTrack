import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, type Me, type Row } from '../api';
import {
  Badge, Button, Card, ConfirmDialog, DataTable, DueDate, ErrorNote, Field, Loading, Modal, PageHead, Pager, Tabs, useLoad
} from '../components/ui';
import ItemForm from '../components/ItemForm';
import ItemDetailPage from './ItemDetailPage';
import { useApp } from '../store';
import { can, dateTime, errorText } from '../utils';

type Props = { me: Me | null; initialNew?: boolean; archived?: boolean };

const emptyFilters = {
  status: '', risk: '', categoryId: '', departmentId: '', locationId: '', ownerUserId: '',
  sort: '', includeArchived: ''
};

export default function ItemsPage({ me, initialNew = false, archived = false }: Props) {
  const { tr, toast } = useApp();
  const navigate = useNavigate();
  const [urlParams] = useSearchParams();
  const [params, setParams] = useState<Row>(() => {
    const fallback = {
      query: '', ...emptyFilters,
      status: archived ? 'ARCHIVED' : '',
      includeArchived: archived ? '1' : '',
      page: 1, size: 20
    };
    if (archived) return fallback;
    const urlQuery = urlParams.get('query');
    if (urlQuery) return { ...fallback, query: urlQuery };
    // Coming back from a detail page keeps the filters the user had applied.
    try {
      const stored = sessionStorage.getItem('dt.items.filters');
      return stored ? { ...fallback, ...JSON.parse(stored) } : fallback;
    } catch {
      return fallback;
    }
  });
  const [search, setSearch] = useState(params.query as string);
  const [showForm, setShowForm] = useState(initialNew);
  const [editing, setEditing] = useState<Row | null>(null);
  /** "Use as template" seeds a create form; the entry is consumed so a plain /items/new stays blank. */
  const [preset] = useState<Row | null>(() => {
    if (!initialNew) return null;
    try {
      const raw = sessionStorage.getItem('dt.item.template');
      if (!raw) return null;
      sessionStorage.removeItem('dt.item.template');
      return JSON.parse(raw) as Row;
    } catch {
      return null;
    }
  });
  /** Renewal entry: carry the old certificate as predecessor into the create form. */
  const [renewPreset] = useState<Row | null>(() => {
    if (!initialNew) return null;
    try {
      const raw = sessionStorage.getItem('dt.item.renew');
      if (!raw) return null;
      sessionStorage.removeItem('dt.item.renew');
      return JSON.parse(raw) as Row;
    } catch {
      return null;
    }
  });
  const [bin, setBin] = useState('archive');
  const [selected, setSelected] = useState<Set<string | number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ action: 'delete' | 'purge'; row: Row } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [handover, setHandover] = useState<{ fromUserId: string; toUserId: string; reason: string } | null>(null);
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const key = JSON.stringify(params);
  // Server names: ownerId (not ownerUserId) and the inverse excludeArchived flag.
  function requestParams(): Row {
    const showArchived = Boolean(params.includeArchived) || params.status === 'ARCHIVED' || archived;
    return {
      ...params,
      ownerId: params.ownerUserId,
      excludeArchived: showArchived ? undefined : '1'
    };
  }
  const { data, loading, error, reload, setData } = useLoad(() => api.items(requestParams()), [key]);
  const { data: trashRows, loading: trashLoading, reload: reloadTrash } = useLoad(
    () => archived && bin === 'trash' ? api.trash({ size: 100 }) : Promise.resolve([] as Row[]),
    [archived, bin]);

  // Typing in the search box must not fire one request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setParams((current) => (current.query === search ? current : { ...current, query: search, page: 1 }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (archived) return;
    try { sessionStorage.setItem('dt.items.filters', JSON.stringify(params)); } catch { /* private mode */ }
  }, [params, archived]);

  function set(name: string, value: unknown) {
    setParams((current) => ({ ...current, [name]: value, page: 1 }));
    setSelected(new Set());
  }

  function clearFilters() {
    setSearch('');
    setParams((current) => ({ ...current, query: '', ...emptyFilters, page: 1 }));
    setSelected(new Set());
  }

  function toggleRow(key: string | number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked
      ? new Set((data?.rows ?? []).map((row: Row) => row.id))
      : new Set());
  }

  function selectedRows(): Row[] {
    return (data?.rows ?? []).filter((row: Row) => selected.has(row.id));
  }

  /** Archiving is the only action the API takes one item at a time, so it runs serially. */
  async function runBulk(action: 'archive' | 'cancel') {
    const targets = selectedRows().filter((row) => !['ARCHIVED', 'CANCELLED', 'COMPLETED'].includes(String(row.status)));
    if (!targets.length) {
      toast(tr('msg.nothingSelected'), 'error');
      return;
    }
    setBulkBusy(true);
    let failed = 0;
    for (const row of targets) {
      try {
        await api.transition(Number(row.id), {
          action,
          reason: tr(action === 'archive' ? 'items.bulkArchiveReason' : 'items.bulkCancelReason')
        });
      } catch {
        failed += 1;
      }
    }
    setBulkBusy(false);
    setSelected(new Set());
    reload();
    const summary = tr('msg.bulkDone', { done: targets.length - failed, failed });
    if (failed === 0 && action === 'archive') {
      toast(summary, 'ok', {
        label: tr('common.undo'),
        run: async () => {
          for (const row of targets) {
            try { await api.transition(Number(row.id), { action: 'restore' }); } catch { /* already gone */ }
          }
          reload();
        }
      });
    } else {
      toast(summary, failed ? 'error' : 'ok');
    }
  }

  function openHandover() {
    const targets = selectedRows();
    if (!targets.length) {
      toast(tr('msg.nothingSelected'), 'error');
      return;
    }
    const owners = new Set(targets.map((row) => String(row.ownerUserId ?? '')));
    if (owners.size !== 1 || ![...owners][0]) {
      toast(tr('org.handoverHint'), 'error');
      return;
    }
    setHandover({ fromUserId: [...owners][0], toUserId: '', reason: '' });
  }

  async function submitHandover() {
    if (!handover || !handover.toUserId || !handover.reason.trim()) {
      toast(tr('msg.required'), 'error');
      return;
    }
    setBulkBusy(true);
    try {
      await api.createHandover({
        fromUserId: Number(handover.fromUserId),
        toUserId: Number(handover.toUserId),
        reason: handover.reason.trim(),
        itemIds: selectedRows().map((row) => Number(row.id))
      });
      toast(tr('msg.saved'));
      setHandover(null);
      setSelected(new Set());
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBulkBusy(false);
    }
  }

  /** The list row is a projection; editing needs the full record or fields would be wiped. */
  async function startEdit(row: Row) {
    try {
      setEditing(await api.item(row.id));
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  /**
   * Closing the drawer patches only the touched row, so the scroll position, page and checkbox
   * selection survive an edit instead of being reset by a full reload.
   */
  const closePeek = useCallback(() => {
    const id = peekId;
    setPeekId(null);
    if (!id) { reload(); return; }
    api.item(id)
      .then((fresh) => {
        setData((current) => current
          ? { ...current, rows: current.rows.map((row: Row) => Number(row.id) === Number(fresh.id)
            ? { ...row, ...fresh } : row) }
          : current);
      })
      .catch(() => reload());
  }, [peekId, setData, reload]);

  async function runConfirm() {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      if (confirm.action === 'purge') {
        await api.purgeItem(Number(confirm.row.id));
        reloadTrash();
      } else {
        await api.deleteItem(Number(confirm.row.id));
        reload();
      }
      toast(tr('msg.deleted'));
      setConfirm(null);
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function restore(row: Row) {
    try {
      await api.transition(Number(row.id), { action: 'restore' });
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  async function recover(row: Row) {
    try {
      await api.recoverItem(Number(row.id));
      toast(tr('msg.saved'));
      reloadTrash();
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  const rows = (data?.rows ?? []) as Row[];
  const showFirstItemEmpty = !loading && rows.length === 0;
  const filtersActive = Boolean(params.status || params.risk || params.categoryId || params.departmentId
    || params.locationId || params.ownerUserId || params.query || params.sort);

  return (
    <div>
      <PageHead title={archived ? tr('nav.archive') : tr('nav.items')}
                subtitle={tr('app.tagline')}
                actions={<Button kind="primary" icon="plus" disabled={!can(me, 'item:create')}
                                 onClick={() => setShowForm(true)}>{tr('item.new')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        {archived && <Tabs value={bin} onChange={setBin} tabs={[
          { key: 'archive', label: tr('common.archive') },
          { key: 'trash', label: tr('recycle.title') }
        ]} />}
        {(!archived || bin === 'archive') && <>
        <div className="toolbar">
          <input className="input grow" placeholder={tr('common.search')} value={search}
                 onChange={(event) => setSearch(event.target.value)} />
          <select className="select" value={params.status} onChange={(event) => set('status', event.target.value)}>
            <option value="">{tr('common.all')} · {tr('common.status')}</option>
            {(dict?.statuses ?? []).map((status: string) =>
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
          <select className="select" value={params.sort} onChange={(event) => set('sort', event.target.value)}>
            <option value="">{tr('item.sortRisk')}</option>
            <option value="deadline">{tr('item.sortDeadline')}</option>
            <option value="deadlineDesc">{tr('item.sortDeadlineDesc')}</option>
            <option value="title">{tr('item.sortTitle')}</option>
            <option value="updated">{tr('item.sortUpdated')}</option>
          </select>
          <label className="checkbox-row">
            <input type="checkbox" checked={Boolean(params.includeArchived)}
                   onChange={(event) => set('includeArchived', event.target.checked ? '1' : '')} />
            {tr('item.includeArchived')}
          </label>
          <Button size="sm" icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>
          <Button size="sm" onClick={clearFilters} disabled={!filtersActive}>{tr('common.clearFilters')}</Button>
        </div>

        {selected.size > 0 && (
          <div className="bulk-bar">
            <span className="bulk-count">{tr('common.selectedCount', { n: selected.size })}</span>
            <div className="bulk-actions">
              <Button size="sm" icon="archive" disabled={!can(me, 'item:update') || bulkBusy}
                      onClick={() => runBulk('archive')}>
                {tr('item.archive')}
              </Button>
              <Button size="sm" kind="danger" disabled={!can(me, 'item:update') || bulkBusy}
                      onClick={() => runBulk('cancel')}>
                {tr('items.bulkCancel')}
              </Button>
              <Button size="sm" icon="handovers" disabled={!can(me, 'handover:create') || bulkBusy}
                      onClick={openHandover}>
                {tr('items.bulkHandover')}
              </Button>
              <button className="link-btn" onClick={() => setSelected(new Set())}>{tr('common.clear')}</button>
            </div>
          </div>
        )}

        {loading && !data ? <Loading /> : showFirstItemEmpty ? (
          <div className="empty">
            <strong>{tr('items.emptyTitle')}</strong>
            <div className="muted small" style={{ margin: '6px 0 14px' }}>{tr('items.emptyBody')}</div>
            {filtersActive
              ? <Button kind="primary" icon="refresh" onClick={clearFilters}>{tr('common.clearFilters')}</Button>
              : <Button kind="primary" icon="plus" disabled={!can(me, 'item:create')}
                        onClick={() => setShowForm(true)}>{tr('item.new')}</Button>}
          </div>
        ) : (
          <>
            <DataTable
              columns={[
                { key: 'title', label: tr('common.title'), render: (row) =>
                  <span><strong>{row.itemNo}</strong> · {row.title}</span> },
                { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
                { key: 'risk', label: tr('item.risk'), render: (row) => <Badge value={row.risk} kind="risk" /> },
                { key: 'category', label: tr('item.category'), render: (row) => row.categoryName ?? '—' },
                { key: 'location', label: tr('item.location'), render: (row) => row.locationName ?? '—' },
                { key: 'owner', label: tr('common.owner'), render: (row) => row.ownerName ?? '—' },
                { key: 'deadline', label: tr('item.actionDeadline'), render: (row) => <DueDate value={row.actionDeadline ?? row.expiryDate} daysLeft={row.daysLeft} /> },
                { key: 'actions', label: tr('common.actions'), render: (row) => (
                  <span className="row-actions" onClick={(event) => event.stopPropagation()}>
                    <Button size="sm" onClick={() => setPeekId(String(row.id))}>{tr('common.view')}</Button>
                    <Button size="sm" icon="edit" disabled={!can(me, 'item:update')}
                            onClick={() => startEdit(row)} />
                    {(row.status === 'COMPLETED' || row.status === 'ARCHIVED') &&
                      <Button size="sm" icon="refresh" disabled={!can(me, 'item:create')}
                              onClick={() => {
                                try { sessionStorage.setItem('dt.item.renew', JSON.stringify(row)); } catch { /* private mode */ }
                                navigate('/items/new');
                              }}>{tr('item.renew')}</Button>}
                    {(row.status === 'ARCHIVED' || row.status === 'CANCELLED') &&
                      <Button size="sm" icon="refresh" disabled={!can(me, 'item:update')}
                              onClick={() => restore(row)}>{tr('common.restore')}</Button>}
                    {row.status === 'DRAFT' && <Button size="sm" kind="danger" icon="trash"
                            disabled={!can(me, 'item:delete')}
                            onClick={() => setConfirm({ action: 'delete', row })} />}
                  </span>
                ) }
              ]}
              rows={rows}
              onRow={(row) => setPeekId(String(row.id))}
              selectable
              selected={selected}
              onToggle={toggleRow}
              onToggleAll={toggleAll}
            />
            <Pager page={data?.page ?? 1} size={data?.size ?? 20} total={data?.total ?? 0}
                   sizes={[20, 50, 100]}
                   onSize={(size) => setParams((current) => ({ ...current, size, page: 1 }))}
                   onChange={(page) => setParams((current) => ({ ...current, page }))} />
          </>
        )}
        </>}
        {archived && bin === 'trash' && (
          trashLoading && !trashRows ? <Loading /> : <DataTable
            columns={[
              { key: 'title', label: tr('common.title'), render: (row) =>
                <span><strong>{row.itemNo}</strong> · {row.title}</span> },
              { key: 'owner', label: tr('common.owner'), render: (row) => row.ownerName ?? '—' },
              { key: 'deletedAt', label: tr('common.deletedAt'), render: (row) => dateTime(row.deletedAt) },
              { key: 'actions', label: tr('common.actions'), render: (row) => (
                <span className="row-actions">
                  <Button size="sm" icon="refresh" disabled={!can(me, 'item:update')}
                          onClick={() => recover(row)}>{tr('common.restore')}</Button>
                  <Button size="sm" kind="danger" icon="trash" disabled={!can(me, 'item:delete')}
                          onClick={() => setConfirm({ action: 'purge', row })}>{tr('common.purge')}</Button>
                </span>
              ) }
            ]}
            rows={trashRows ?? []}
            empty={tr('recycle.empty')}
          />
        )}
      </Card>

      {(showForm || editing) && <ItemForm initial={editing ?? preset} predecessor={!editing ? renewPreset : null}
        onClose={() => { setShowForm(false); setEditing(null); }}
        onSaved={(row) => {
          const wasEditing = !!editing;
          setShowForm(false);
          setEditing(null);
          if (!initialNew && row?.id) {
            if (wasEditing) {
              // In-place patch keeps the list state; navigating would drop filters and scroll.
              setData((current) => current
                ? { ...current, rows: current.rows.map((entry: Row) => Number(entry.id) === Number(row.id)
                  ? { ...entry, ...row } : entry) }
                : current);
              return;
            }
            reload();
            navigate(`/items/${row.id}`);
            return;
          }
          reload();
        }} />}

      {peekId && <ItemDetailPage me={me} itemId={peekId} drawer onClose={closePeek} />}

      {handover && <Modal title={tr('items.bulkHandover')} onClose={() => setHandover(null)}
                          footer={<>
                            <Button onClick={() => setHandover(null)}>{tr('common.cancel')}</Button>
                            <Button kind="primary" disabled={bulkBusy} onClick={submitHandover}>
                              {bulkBusy ? tr('common.loading') : tr('common.submit')}
                            </Button>
                          </>}>
        <Field label={`${tr('org.handoverTo')} *`}>
          <select className="select" value={handover.toUserId}
                  onChange={(event) => setHandover({ ...handover, toUserId: event.target.value })}>
            <option value="">—</option>
            {(dict?.users ?? [])
              .filter((row: Row) => String(row.id) !== handover.fromUserId)
              .map((row: Row) => <option key={row.id} value={row.id}>{row.displayName ?? row.email}</option>)}
          </select>
        </Field>
        <Field label={`${tr('common.reason')} *`}>
          <textarea className="textarea" value={handover.reason}
                    onChange={(event) => setHandover({ ...handover, reason: event.target.value })} />
        </Field>
      </Modal>}

      {confirm && <ConfirmDialog
        title={confirm.action === 'purge' ? tr('confirm.purgeTitle') : tr('confirm.deleteTitle')}
        confirmLabel={confirm.action === 'purge' ? tr('confirm.confirmPurge') : tr('confirm.confirmDelete')}
        busy={confirmBusy} onClose={() => setConfirm(null)} onConfirm={runConfirm}>
        {confirm.action === 'purge' ? tr('confirm.purgeBody') : tr('confirm.deleteItemBody')}
      </ConfirmDialog>}
    </div>
  );
}

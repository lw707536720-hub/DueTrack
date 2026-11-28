import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, type Me, type Row } from '../api';
import {
  Badge, Button, Card, ConfirmDialog, DataTable, DueDate, ErrorNote, Field, Icon, Loading, Modal, PageHead, Tabs, useLoad
} from '../components/ui';
import ItemForm from '../components/ItemForm';
import { useApp } from '../store';
import { can, dateOnly, dateTime, errorText, formatBytes, parseJson } from '../utils';

type ItemAction = {
  key: string; label: string; reason?: boolean; note?: boolean;
  kind?: 'default' | 'danger'; primary?: boolean; review?: boolean; needsReviewer?: boolean;
};

const actionByStatus: Record<string, ItemAction[]> = {
  DRAFT: [{ key: 'activate', label: 'item.activate', primary: true }],
  NOT_STARTED: [
    { key: 'start', label: 'item.start', primary: true },
    { key: 'submit', label: 'item.submit', note: true },
    { key: 'archive', label: 'item.archive', reason: true },
    { key: 'cancel', label: 'item.cancel', reason: true, kind: 'danger' }
  ],
  IN_PROGRESS: [
    { key: 'submit', label: 'item.submit', note: true, primary: true },
    { key: 'complete', label: 'item.complete', needsReviewer: false },
    { key: 'archive', label: 'item.archive', reason: true },
    { key: 'cancel', label: 'item.cancel', reason: true, kind: 'danger' }
  ],
  PENDING_REVIEW: [
    { key: 'confirm', label: 'item.confirm', primary: true, review: true },
    { key: 'reject', label: 'item.reject', reason: true, kind: 'danger', review: true }
  ],
  COMPLETED: [{ key: 'archive', label: 'item.archive', reason: true }],
  CANCELLED: [{ key: 'restore', label: 'item.restore' }],
  ARCHIVED: [{ key: 'restore', label: 'item.restore' }]
};

/**
 * Renders the full item record. Used both as the `/items/:id` page and as the
 * right-hand peek that opens from the list, so the list keeps its scroll and filters.
 */
export default function ItemDetailPage({ me, itemId, drawer = false, onClose }: {
  me: Me | null; itemId?: string; drawer?: boolean; onClose?: () => void;
}) {
  const { id: routeId } = useParams();
  const id = itemId ?? routeId;
  const navigate = useNavigate();
  const { tr, toast } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.item(id ?? '0'), [id]);
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const [tab, setTab] = useState('activities');
  const [pending, setPending] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitNote, setSubmitNote] = useState('');
  const [submitEvidence, setSubmitEvidence] = useState<File | null>(null);
  const [progress, setProgress] = useState('');
  const [editing, setEditing] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [extensionOpen, setExtensionOpen] = useState(false);
  const [extForm, setExtForm] = useState({ newDeadline: '', reason: '', approverId: '' });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmAttachment, setConfirmAttachment] = useState<Row | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!drawer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // A stacked dialog owns Escape while it is open.
      if (editing || renewing || extensionOpen || pending || submitting) return;
      onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawer, onClose, editing, renewing, extensionOpen, pending, submitting]);

  useEffect(() => {
    if (!drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [drawer]);

  async function run(action: string, value?: string, note?: string) {
    try {
      const body: Row = { action, reason: value ?? '' };
      if (note !== undefined) body.note = note;
      await api.transition(Number(id), body);
      toast(tr('msg.saved'));
      setPending(null);
      setReason('');
      setSubmitting(false);
      setSubmitNote('');
      setSubmitEvidence(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  /** Submits a result with a required note and an optional evidence file. */
  async function submitForReview() {
    if (!submitNote.trim()) {
      toast(tr('item.completionNoteRequired'), 'error');
      return;
    }
    setConfirmBusy(true);
    try {
      if (submitEvidence) {
        await api.uploadAttachment(Number(id), submitEvidence);
      }
      await run('submit', undefined, submitNote.trim());
    } finally {
      setConfirmBusy(false);
    }
  }

  function trigger(action: ItemAction) {
    if (action.note) {
      setSubmitNote('');
      setSubmitEvidence(null);
      setSubmitting(true);
    } else if (action.reason) {
      setReason('');
      setPending(action.key);
    } else {
      run(action.key);
    }
  }

  async function addProgress() {
    if (!progress.trim()) return;
    try {
      await api.addActivity(Number(id), { remark: progress.trim() });
      setProgress('');
      toast(tr('msg.saved'));
      reload();
    } catch {
      toast(tr('msg.failed'), 'error');
    }
  }

  async function upload(file: File) {
    try {
      await api.uploadAttachment(Number(id), file);
      toast(tr('msg.created'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  /** Seeds the create form with this item's reusable fields (no numbers, dates or status). */
  function useAsTemplate() {
    const seed: Row = {
      title: item.title,
      description: item.description,
      categoryId: item.categoryId,
      departmentId: item.departmentId,
      locationId: item.locationId,
      externalContactId: item.externalContactId,
      ownerUserId: item.ownerUserId,
      backupOwnerUserId: item.backupOwnerUserId,
      reviewerUserId: item.reviewerUserId,
      noticePeriodDays: item.noticePeriodDays,
      autoRenew: item.autoRenew,
      watchers: (item.watchers ?? []).map((row: Row) => String(row.userId ?? row.id)),
      tags: (item.tags ?? []).map((row: Row) => String(row.id))
    };
    try { sessionStorage.setItem('dt.item.template', JSON.stringify(seed)); } catch { /* private mode */ }
    navigate('/items/new');
  }

  async function deleteItem() {
    setConfirmBusy(true);
    try {
      await api.deleteItem(Number(id));
      toast(tr('msg.deleted'));
      setConfirmDelete(false);
      if (drawer) onClose?.();
      else navigate('/items');
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function removeAttachment() {
    if (!confirmAttachment) return;
    setConfirmBusy(true);
    try {
      await api.deleteAttachment(Number(confirmAttachment.id));
      toast(tr('msg.deleted'));
      setConfirmAttachment(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function requestExtension() {
    if (!extForm.newDeadline || !extForm.reason.trim()) {
      toast(tr('msg.required'), 'error');
      return;
    }
    try {
      await api.requestExtension({
        itemId: Number(id),
        newDeadline: extForm.newDeadline,
        reason: extForm.reason.trim(),
        approverId: extForm.approverId || null
      });
      toast(tr('msg.created'));
      setExtensionOpen(false);
      setExtForm({ newDeadline: '', reason: '', approverId: '' });
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  if (loading && !data) {
    if (!drawer) return <Loading />;
    return (
      <>
        <div className="peek-scrim" onClick={onClose} />
        <aside className="item-drawer" aria-busy="true">
          <div className="item-drawer-body"><Loading /></div>
        </aside>
      </>
    );
  }
  if (!data) return <ErrorNote message={error || tr('msg.loadFailed')} />;

  const item = data as Row;
  const mayReview = !!me && Number(item.reviewerUserId) === Number(me.userId);
  // The server owns the state machine; its whitelist decides which actions are valid now.
  const allowed: string[] | null = Array.isArray(item.availableActions)
    ? (item.availableActions as unknown[]).map(String) : null;
  const actions = (actionByStatus[item.status] ?? []).filter((action) => {
    if (allowed && !allowed.includes(action.key)) return false;
    if (action.review && !mayReview) return false;
    if (action.key === 'complete' && item.reviewerUserId) return false;
    if (action.key === 'submit' && !item.reviewerUserId) return false;
    return true;
  });
  const primary = actions.find((action) => action.primary);
  const secondary = actions.filter((action) => action !== primary);
  const reviewActions = secondary.filter((action) => action.review);
  const utilityActions = secondary.filter((action) => !action.review);
  const canExtend = can(me, 'extension:create') && !['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(item.status);

  const content: ReactNode = (
    <>
      <ErrorNote message={error} />

      <Card>
        <div className="btn-row" style={{ marginBottom: 14 }}>
          <Badge value={item.status} kind="status" />
          <Badge value={item.risk} kind="risk" />
          <span className="muted small">{tr('common.updatedAt')}: {dateTime(item.updatedAt)}</span>
        </div>
        <div className="btn-row">
          {primary && (
            <Button size="sm" kind="primary" disabled={!can(me, 'item:update')}
                    onClick={() => trigger(primary)}>
              {tr(primary.label)}
            </Button>
          )}
          {reviewActions.map((action) => (
            <Button key={action.key} size="sm" kind={action.kind === 'danger' ? 'danger' : 'default'}
                    disabled={!can(me, 'item:update')} onClick={() => trigger(action)}>
              {tr(action.label)}
            </Button>
          ))}
          {canExtend && <Button size="sm" icon="clock" onClick={() => setExtensionOpen(true)}>{tr('item.requestExtension')}</Button>}
          {utilityActions.length > 0 && (
            <details className="more-actions">
              <summary className="btn sm">{tr('common.moreActions')}</summary>
              <div className="more-actions-menu">
                {utilityActions.map((action) => (
                  <button key={action.key} type="button"
                          className={`menu-item ${action.kind === 'danger' ? 'danger' : ''}`}
                          disabled={!can(me, 'item:update')}
                          onClick={() => trigger(action)}>
                    {tr(action.label)}
                  </button>
                ))}
              </div>
            </details>
          )}
        </div>
        <div className="btn-row" style={{ marginTop: 8 }}>
          {(item.status === 'COMPLETED' || item.status === 'ARCHIVED') && (
            <Button size="sm" icon="refresh" disabled={!can(me, 'item:create')}
                    onClick={() => setRenewing(true)}>{tr('item.renew')}</Button>
          )}
          {item.status === 'DRAFT' && <Button size="sm" kind="danger" icon="trash"
                  onClick={() => setConfirmDelete(true)}>{tr('common.delete')}</Button>}
        </div>
      </Card>

      <div className="grid-2">
        <Card title={tr('item.sectionBasic')}>
          <div className="kv">
            <div className="kv-row"><span>{tr('common.description')}</span><span>{item.description ?? '—'}</span></div>
            <div className="kv-row"><span>{tr('item.category')}</span><span>{item.categoryName ?? '—'}</span></div>
            <div className="kv-row"><span>{tr('item.department')}</span><span>{item.departmentName ?? '—'}</span></div>
            <div className="kv-row"><span>{tr('item.location')}</span><span>{item.locationName ?? '—'}</span></div>
            <div className="kv-row"><span>{tr('item.externalContact')}</span><span>{item.externalContactName ?? '—'}</span></div>
            <div className="kv-row"><span>{tr('common.createdAt')}</span><span>{dateTime(item.createdAt)}</span></div>
            <div className="kv-row"><span>{tr('item.autoRenew')}</span><span>{tr(item.autoRenew ? 'common.yes' : 'common.no')}</span></div>
          </div>
        </Card>
        <Card title={tr('item.sectionDates')}>
          <div className="kv">
            <div className="kv-row"><span>{tr('item.validFrom')}</span><span>{dateOnly(item.validFrom)}</span></div>
            <div className="kv-row"><span>{tr('item.expiryDate')}</span><span>{dateOnly(item.expiryDate)}</span></div>
            <div className="kv-row"><span>{tr('item.actionDeadline')}</span><span>
              <DueDate value={item.actionDeadline} daysLeft={item.daysLeft} />
            </span></div>
            <div className="kv-row"><span>{tr('item.noticePeriodDays')}</span><span>{item.noticePeriodDays ?? 0}</span></div>
            <div className="kv-row"><span>{tr('item.status')}</span><span>{tr(`status.${item.status}`)}</span></div>
          </div>
        </Card>
      </div>

      <Card title={tr('item.sectionResponsibility')}>
        <div className="grid-3">
          <div className="kv-row"><span>{tr('item.owner')}</span><span>{item.ownerName ?? tr('risk.UNASSIGNED')}</span></div>
          <div className="kv-row"><span>{tr('item.backupOwner')}</span><span>{item.backupOwnerName ?? '—'}</span></div>
          <div className="kv-row"><span>{tr('item.reviewer')}</span><span>{item.reviewerName ?? '—'}</span></div>
        </div>
        <div className="chip-row" style={{ marginTop: 12 }}>
          {(item.watchers ?? []).map((row: Row) => <span className="chip" key={row.userId}>{row.displayName}</span>)}
          {(item.tags ?? []).map((row: Row) => <span className="chip" key={row.id}>{row.name}</span>)}
        </div>
      </Card>

      {(item.predecessor || (item.successors ?? []).length > 0) && <Card title={tr('item.renewalChain')}>
        <div className="kv">
          {item.predecessor && <div className="kv-row">
            <span>{tr('item.predecessor')}</span>
            <span><button type="button" className="link-btn" onClick={() => navigate(`/items/${item.predecessor.id}`)}>
              {item.predecessor.itemNo} · {item.predecessor.title} ({tr(`status.${item.predecessor.status}`)})
            </button></span>
          </div>}
          {(item.successors ?? []).map((row: Row) => <div className="kv-row" key={row.id}>
            <span>{tr('item.successor')}</span>
            <span><button type="button" className="link-btn" onClick={() => navigate(`/items/${row.id}`)}>
              {row.itemNo} · {row.title} ({tr(`status.${row.status}`)})
            </button></span>
          </div>)}
        </div>
      </Card>}

      <Card>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: 'activities', label: tr('item.activities') },
          { key: 'attachments', label: `${tr('item.attachments')} (${(item.attachments ?? []).length})` },
          { key: 'plans', label: `${tr('item.plans')} (${(item.plans ?? []).length})` },
          { key: 'extensions', label: `${tr('nav.extensions')} (${(item.extensions ?? []).length})` }
        ]} />

        {tab === 'activities' && <>
          <div className="toolbar">
            <input className="input grow" placeholder={tr('item.addProgress')} value={progress}
                   onChange={(event) => setProgress(event.target.value)} />
            <Button kind="primary" onClick={addProgress}>{tr('common.add')}</Button>
          </div>
          <div className="timeline">
            {(item.activities ?? []).length === 0 && <div className="empty">{tr('common.noData')}</div>}
            {(item.activities ?? []).map((row: Row) => (
              <div className="timeline-item" key={row.id}>
                <span className="timeline-dot" />
                <div className="timeline-body">
                  <strong>{(() => {
                    const key = `activity.${row.action}`;
                    const label = tr(key);
                    return label === key ? String(row.action) : label;
                  })()}</strong>
                  <span className="muted small"> · {row.actorNameSnapshot} · {dateTime(row.createdAt)}</span>
                  {row.remark && <div className="muted small">{row.remark}</div>}
                </div>
              </div>
            ))}
          </div>
        </>}

        {tab === 'attachments' && <>
          <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
                 style={{ display: 'none' }}
                 onChange={(event) => { const file = event.target.files?.[0]; if (file) upload(file); }} />
          <div className="toolbar">
            <Button icon="upload" kind="primary" disabled={!can(me, 'attachment:create')}
                    onClick={() => fileRef.current?.click()}>{tr('common.upload')}</Button>
            <span className="muted small">{tr('attachment.hint')}</span>
          </div>
          <DataTable
            columns={[
              { key: 'fileName', label: tr('item.attachments'), render: (row) => row.fileName },
              { key: 'mime', label: tr('common.type'), render: (row) => row.mime },
              { key: 'sizeBytes', label: tr('attachment.size'), render: (row) => formatBytes(row.sizeBytes) },
              { key: 'uploadedAt', label: tr('common.createdAt'), render: (row) => dateTime(row.uploadedAt) },
              { key: 'actions', label: tr('common.actions'), render: (row) => (
                <span className="row-actions">
                  <a className="btn sm" href={api.previewAttachment(Number(row.id))} target="_blank"
                     rel="noreferrer">{tr('common.open')}</a>
                  <a className="btn sm" href={api.downloadAttachment(Number(row.id))}>{tr('common.download')}</a>
                  <Button size="sm" kind="danger" icon="trash" disabled={!can(me, 'attachment:delete')}
                          onClick={() => setConfirmAttachment(row)} />
                </span>
              ) }
            ]}
            rows={item.attachments ?? []}
          />
        </>}

        {tab === 'plans' && <DataTable
          columns={[
            { key: 'plannedAt', label: tr('item.plans'), render: (row) => dateTime(row.plannedAt) },
            { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
            { key: 'ruleName', label: tr('data.ruleName'), render: (row) => row.ruleName ?? '—' },
            { key: 'targets', label: tr('data.ruleTargets'), render: (row) => {
              const raw = row.targetsJson ?? row.targets_json;
              const parsed = parseJson(raw);
              const list: unknown[] = Array.isArray(parsed) ? parsed : String(raw ?? '').split(',');
              const labels = list.map((entry) => String(entry).trim()).filter(Boolean).map((entry) => {
                const key = `target.${entry}`;
                const label = tr(key);
                return label === key ? entry : label;
              });
              return labels.length ? labels.join(', ') : '—';
            } }
          ]}
          rows={item.plans ?? []}
        />}

        {tab === 'extensions' && <DataTable
          columns={[
            { key: 'oldDeadline', label: tr('ext.oldDeadline'), render: (row) => dateOnly(row.oldDeadline) },
            { key: 'newDeadline', label: tr('ext.newDeadline'), render: (row) => dateOnly(row.newDeadline) },
            { key: 'reason', label: tr('ext.reason'), render: (row) => row.reason },
            { key: 'status', label: tr('common.status'), render: (row) => tr(`ext.status.${row.status}`) },
            { key: 'requesterName', label: tr('ext.requester'), render: (row) => row.requesterName ?? '—' },
            { key: 'approverName', label: tr('ext.approver'), render: (row) => row.approverName ?? '—' }
          ]}
          rows={item.extensions ?? []}
        />}
      </Card>

      {extensionOpen && <Modal title={tr('item.requestExtension')} onClose={() => setExtensionOpen(false)}
                               footer={<>
                                 <Button onClick={() => setExtensionOpen(false)}>{tr('common.cancel')}</Button>
                                 <Button kind="primary" onClick={requestExtension}>{tr('common.submit')}</Button>
                               </>}>
        <Field label={`${tr('ext.newDeadline')} *`} hint={tr('ext.newDeadlineHint')}>
          <input type="date" className="input" value={extForm.newDeadline}
                 onChange={(event) => setExtForm({ ...extForm, newDeadline: event.target.value })} />
        </Field>
        <Field label={tr('ext.approver')} hint={tr('common.optional')}>
          <select className="select" value={extForm.approverId}
                  onChange={(event) => setExtForm({ ...extForm, approverId: event.target.value })}>
            <option value="">—</option>
            {(dict?.users ?? []).map((row: Row) => (
              <option key={row.id} value={row.id}>{row.displayName}</option>
            ))}
          </select>
        </Field>
        <Field label={`${tr('ext.reason')} *`}>
          <textarea className="textarea" value={extForm.reason}
                    onChange={(event) => setExtForm({ ...extForm, reason: event.target.value })} />
        </Field>
      </Modal>}

      {submitting && <Modal title={tr('item.submitForReview')} onClose={() => setSubmitting(false)}
                            footer={<>
                              <Button onClick={() => setSubmitting(false)}>{tr('common.cancel')}</Button>
                              <Button kind="primary" disabled={confirmBusy} onClick={submitForReview}>{tr('common.submit')}</Button>
                            </>}>
        <Field label={`${tr('item.completionNote')} *`} hint={tr('item.completionNoteHint')}>
          <textarea className="textarea" rows={4} value={submitNote}
                    onChange={(event) => setSubmitNote(event.target.value)} />
        </Field>
        <Field label={tr('item.evidence')} hint={tr('item.evidenceHint')}>
          <input type="file" className="input" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
                 onChange={(event) => setSubmitEvidence(event.target.files?.[0] ?? null)} />
        </Field>
      </Modal>}

      {pending && <Modal title={tr('common.reason')} onClose={() => setPending(null)}
                         footer={<>
                           <Button onClick={() => setPending(null)}>{tr('common.cancel')}</Button>
                           <Button kind="primary" onClick={() => run(pending, reason)}>{tr('common.submit')}</Button>
                         </>}>
        <Field label={`${tr('common.reason')} *`} hint={tr('item.reasonRequired')}>
          <textarea className="textarea" value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </Modal>}

      {editing && <ItemForm initial={item} onClose={() => setEditing(false)} onSaved={() => {
        setEditing(false); reload();
      }} />}

      {renewing && <ItemForm predecessor={item} onClose={() => setRenewing(false)} onSaved={(row) => {
        setRenewing(false);
        if (drawer) { onClose?.(); reload(); }
        else navigate(`/items/${row.id}`);
      }} />}

      {confirmDelete && <ConfirmDialog title={tr('confirm.deleteTitle')}
                                       confirmLabel={tr('confirm.confirmDelete')}
                                       busy={confirmBusy} onClose={() => setConfirmDelete(false)}
                                       onConfirm={deleteItem}>
        {tr('confirm.deleteItemBody')}
      </ConfirmDialog>}

      {confirmAttachment && <ConfirmDialog title={tr('confirm.deleteTitle')}
                                           confirmLabel={tr('confirm.confirmDelete')}
                                           busy={confirmBusy} onClose={() => setConfirmAttachment(null)}
                                           onConfirm={removeAttachment}>
        {tr('confirm.deleteAttachmentBody')}
      </ConfirmDialog>}
    </>
  );

  if (drawer) {
    return (
      <>
        <div className="peek-scrim" onClick={onClose} />
        <aside className="item-drawer" role="dialog" aria-modal="true"
               aria-label={`${item.itemNo} ${item.title}`}>
          <header className="item-drawer-head">
            <div className="item-drawer-title">
              <span className="item-drawer-no mono">{item.itemNo}</span>
              <h2 title={item.title}>{item.title}</h2>
              <div className="muted small">{item.categoryName ?? '—'} · {item.departmentName ?? '—'}</div>
            </div>
            <div className="btn-row">
              <Button size="sm" icon="edit" disabled={!can(me, 'item:update')}
                      onClick={() => setEditing(true)}>{tr('common.edit')}</Button>
              <Button size="sm" icon="plus" disabled={!can(me, 'item:create')}
                      onClick={useAsTemplate}>{tr('item.useAsTemplate')}</Button>
              <button className="icon-btn" onClick={onClose} aria-label={tr('common.close')}>
                <Icon name="close" />
              </button>
            </div>
          </header>
          <div className="item-drawer-body">{content}</div>
        </aside>
      </>
    );
  }

  return (
    <div>
      <PageHead title={`${item.itemNo} · ${item.title}`}
                subtitle={`${item.categoryName ?? '—'} · ${item.departmentName ?? '—'}`}
                actions={<>
                  <Button icon="edit" disabled={!can(me, 'item:update')} onClick={() => setEditing(true)}>{tr('common.edit')}</Button>
                  <Button icon="plus" disabled={!can(me, 'item:create')} onClick={useAsTemplate}>{tr('item.useAsTemplate')}</Button>
                  <Button onClick={() => navigate('/items')}>{tr('common.back')}</Button>
                </>} />
      {content}
    </div>
  );
}

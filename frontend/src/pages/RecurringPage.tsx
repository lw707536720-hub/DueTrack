import { useState } from 'react';
import { api, type Row } from '../api';
import { Badge, Button, Card, DataTable, ErrorNote, Field, Loading, Modal, PageHead, Tabs, TruncationNote, useLoad } from '../components/ui';
import { useApp } from '../store';
import { dateOnly } from '../utils';

export default function RecurringPage() {
  const { tr, toast } = useApp();
  const [tab, setTab] = useState('templates');
  const [reloadKey, setReloadKey] = useState(0);
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [reasonFor, setReasonFor] = useState<Row | null>(null);
  const [reason, setReason] = useState('');
  const [form, setForm] = useState({ name: '', rrule: 'FREQ=MONTHLY;INTERVAL=1', dueOffsetDays: '14',
    ownerUserId: '', reviewerUserId: '', completionInstruction: '' });

  const emptyForm = { name: '', rrule: 'FREQ=MONTHLY;INTERVAL=1', dueOffsetDays: '14',
    ownerUserId: '', reviewerUserId: '', completionInstruction: '' };

  function openNew() {
    setEditingId(null);
    setForm(emptyForm);
    setShowNew(true);
  }

  function openEdit(row: Row) {
    setEditingId(Number(row.id));
    setForm({
      name: String(row.name ?? ''),
      rrule: String(row.rrule ?? 'FREQ=MONTHLY;INTERVAL=1'),
      dueOffsetDays: String(row.dueOffsetDays ?? 14),
      ownerUserId: row.defaultOwnerUserId ? String(row.defaultOwnerUserId) : '',
      reviewerUserId: row.defaultReviewerUserId ? String(row.defaultReviewerUserId) : '',
      completionInstruction: String(row.completionInstruction ?? '')
    });
    setShowNew(true);
  }
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const { data: templates, loading, error, reload } = useLoad(() => api.templates(), [reloadKey]);
  const { data: occurrences, reload: reloadOccurrences } = useLoad(() => api.occurrences({ size: 100 }), [reloadKey]);

  function refresh() { setReloadKey((value) => value + 1); reload(); reloadOccurrences(); }

  async function create() {
    if (!form.name.trim()) { toast(tr('msg.required'), 'error'); return; }
    const body = {
      name: form.name.trim(), rrule: form.rrule, dueOffsetDays: Number(form.dueOffsetDays) || 0,
      ownerUserId: form.ownerUserId || null, reviewerUserId: form.reviewerUserId || null,
      completionInstruction: form.completionInstruction
    };
    try {
      if (editingId) await api.updateTemplate(editingId, body);
      else await api.createTemplate(body);
      toast(editingId ? tr('msg.saved') : tr('msg.created'));
      setShowNew(false);
      refresh();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function generate(id: number) {
    try { await api.generateTemplate(id); toast(tr('msg.saved')); refresh(); }
    catch { toast(tr('msg.failed'), 'error'); }
  }

  async function status(row: Row, next: string) {
    try { await api.updateTemplate(Number(row.id), { status: next }); toast(tr('msg.saved')); refresh(); }
    catch { toast(tr('msg.failed'), 'error'); }
  }

  async function occurrence(row: Row, complete: boolean) {
    try {
      if (complete) await api.completeOccurrence(Number(row.id), {});
      else await api.skipOccurrence(Number(row.id), { reason });
      toast(tr('msg.saved'));
      setReasonFor(null);
      setReason('');
      refresh();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  const userOptions = (dict?.users ?? []) as Row[];

  return (
    <div>
      <PageHead title={tr('recurring.title')} subtitle={tr('app.tagline')}
                actions={<Button kind="primary" icon="plus" onClick={openNew}>{tr('common.create')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: 'templates', label: tr('recurring.templates') },
          { key: 'occurrences', label: tr('recurring.occurrences') }
        ]} />
        {loading && !templates ? <Loading /> : tab === 'templates' ? (
          <DataTable
            columns={[
              { key: 'name', label: tr('recurring.name'), render: (row) => row.name },
              { key: 'rrule', label: tr('recurring.rrule'), render: (row) => row.rrule },
              { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
              { key: 'count', label: tr('recurring.occurrences'), render: (row) => row.occurrenceCount ?? 0 },
              { key: 'actions', label: tr('common.actions'), render: (row) => (
                <span className="row-actions">
                  <Button size="sm" icon="edit" onClick={() => openEdit(row)}>{tr('recurring.editTemplate')}</Button>
                  <Button size="sm" onClick={() => generate(Number(row.id))}>{tr('recurring.generate')}</Button>
                  <Button size="sm" onClick={() => status(row, row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')}>
                    {row.status === 'ACTIVE' ? tr('recurring.pause') : tr('recurring.resume')}
                  </Button>
                </span>
              ) }
            ]}
            rows={templates ?? []}
          />
        ) : (
          <DataTable
            columns={[
              { key: 'periodKey', label: tr('recurring.periodKey'), render: (row) => row.periodKey },
              { key: 'templateName', label: tr('recurring.templates'), render: (row) => row.templateName },
              { key: 'dueDate', label: tr('recurring.dueDate'), render: (row) => dateOnly(row.dueDate) },
              { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
              { key: 'actions', label: tr('common.actions'), render: (row) => (
                <span className="row-actions">
                  <Button size="sm" onClick={() => occurrence(row, true)}>{tr('recurring.complete')}</Button>
                  <Button size="sm" kind="danger" onClick={() => setReasonFor(row)}>{tr('recurring.skip')}</Button>
                </span>
              ) }
            ]}
            rows={occurrences ?? []}
          />
        )}
        {(occurrences?.length ?? 0) >= 100 && <TruncationNote size={100} />}
      </Card>

      {showNew && <Modal title={editingId ? tr('recurring.editTemplate') : tr('common.create')} onClose={() => setShowNew(false)}
                         footer={<><Button onClick={() => setShowNew(false)}>{tr('common.cancel')}</Button>
                           <Button kind="primary" onClick={create}>{tr('common.save')}</Button></>}>
        <Field label={`${tr('recurring.name')} *`}>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={tr('recurring.rrule')}>
          <input className="input" value={form.rrule} onChange={(e) => setForm({ ...form, rrule: e.target.value })} />
        </Field>
        <Field label={tr('recurring.dueOffsetDays')}>
          <input className="input" type="number" value={form.dueOffsetDays}
                 onChange={(e) => setForm({ ...form, dueOffsetDays: e.target.value })} />
        </Field>
        <div className="form-grid">
          <Field label={tr('item.owner')}>
            <select className="select" value={form.ownerUserId}
                    onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })}>
              <option value="">—</option>
              {userOptions.map((row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
            </select>
          </Field>
          <Field label={tr('item.reviewer')}>
            <select className="select" value={form.reviewerUserId}
                    onChange={(e) => setForm({ ...form, reviewerUserId: e.target.value })}>
              <option value="">—</option>
              {userOptions.map((row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
            </select>
          </Field>
        </div>
        <Field label={tr('recurring.instruction')}>
          <textarea className="textarea" value={form.completionInstruction}
                    onChange={(e) => setForm({ ...form, completionInstruction: e.target.value })} />
        </Field>
      </Modal>}

      {reasonFor && <Modal title={tr('common.reason')} onClose={() => setReasonFor(null)}
                           footer={<><Button onClick={() => setReasonFor(null)}>{tr('common.cancel')}</Button>
                             <Button kind="danger" onClick={() => occurrence(reasonFor, false)}>{tr('common.submit')}</Button></>}>
        <Field label={`${tr('common.reason')} *`}>
          <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>}
    </div>
  );
}

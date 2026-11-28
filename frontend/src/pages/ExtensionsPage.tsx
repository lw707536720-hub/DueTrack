import { useState } from 'react';
import { api, type Me, type Row } from '../api';
import { Button, Card, DataTable, ErrorNote, Field, Loading, Modal, PageHead, TruncationNote, useLoad } from '../components/ui';
import { useApp } from '../store';
import { can, dateOnly, dateTime, errorText } from '../utils';

const blank = { itemId: '', newDeadline: '', reason: '', approverId: '' };

export default function ExtensionsPage({ me }: { me: Me | null }) {
  const { tr, toast } = useApp();
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useLoad(() => api.extensions({ status, size: 100 }), [status]);
  const { data: items } = useLoad(() => api.items({ size: 200 }), []);
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(blank);
  const [decision, setDecision] = useState<{ row: Row; approve: boolean } | null>(null);
  const [note, setNote] = useState('');

  async function create() {
    if (!form.itemId || !form.newDeadline || !form.reason.trim()) {
      toast(tr('msg.required'), 'error');
      return;
    }
    try {
      await api.requestExtension({
        itemId: Number(form.itemId),
        newDeadline: form.newDeadline,
        reason: form.reason.trim(),
        approverId: form.approverId || null
      });
      toast(tr('msg.created'));
      setShow(false);
      setForm(blank);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  async function decide() {
    if (!decision) return;
    if (!decision.approve && !note.trim()) {
      toast(tr('msg.required'), 'error');
      return;
    }
    try {
      await api.decideExtension(Number(decision.row.id), {
        decision: decision.approve ? 'APPROVE' : 'REJECT',
        note: note.trim() || null
      });
      toast(tr('ext.decided'));
      setDecision(null);
      setNote('');
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  return (
    <div>
      <PageHead title={tr('ext.title')} subtitle={tr('ext.subtitle')}
                actions={<>
                  <Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>
                  <Button kind="primary" icon="plus" disabled={!can(me, 'extension:create')}
                          onClick={() => { setForm(blank); setShow(true); }}>{tr('ext.new')}</Button>
                </>} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <select className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{tr('common.all')}</option>
            <option value="PENDING">{tr('ext.status.PENDING')}</option>
            <option value="APPROVED">{tr('ext.status.APPROVED')}</option>
            <option value="REJECTED">{tr('ext.status.REJECTED')}</option>
          </select>
        </div>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'item', label: tr('ext.item'), render: (row) => `${row.itemNo ?? ''} ${row.itemTitle ?? ''}` },
            { key: 'oldDeadline', label: tr('ext.oldDeadline'), render: (row) => dateOnly(row.oldDeadline) },
            { key: 'newDeadline', label: tr('ext.newDeadline'), render: (row) => dateOnly(row.newDeadline) },
            { key: 'reason', label: tr('ext.reason'), render: (row) => row.reason },
            { key: 'requesterName', label: tr('ext.requester'), render: (row) => row.requesterName ?? '—' },
            { key: 'status', label: tr('ext.status'), render: (row) => (
              <span className={`badge ${row.status === 'APPROVED' ? 'ok' : row.status === 'REJECTED' ? 'danger' : 'warn'}`}>
                {tr(`ext.status.${row.status}`)}
              </span>
            ) },
            { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              row.status === 'PENDING' && can(me, 'extension:approve')
                ? <span className="row-actions">
                    <Button size="sm" icon="check" onClick={() => setDecision({ row, approve: true })}>
                      {tr('common.approve')}
                    </Button>
                    <Button size="sm" kind="danger" onClick={() => setDecision({ row, approve: false })}>
                      {tr('common.reject')}
                    </Button>
                  </span>
                : '—'
            ) }
          ]}
          rows={data ?? []}
        />}
        {(data?.length ?? 0) >= 100 && <TruncationNote size={100} />}
      </Card>

      {show && <Modal title={tr('ext.new')} onClose={() => setShow(false)}
                       footer={<>
                         <Button onClick={() => setShow(false)}>{tr('common.cancel')}</Button>
                         <Button kind="primary" onClick={create}>{tr('common.submit')}</Button>
                       </>}>
        <Field label={`${tr('ext.item')} *`}>
          <select className="select" value={form.itemId}
                  onChange={(event) => setForm({ ...form, itemId: event.target.value })}>
            <option value="">—</option>
            {(items?.rows ?? []).map((row: Row) => (
              <option key={row.id} value={row.id}>{row.itemNo} {row.title}</option>
            ))}
          </select>
        </Field>
        <Field label={`${tr('ext.newDeadline')} *`} hint={tr('ext.newDeadlineHint')}>
          <input type="date" className="input" value={form.newDeadline}
                 onChange={(event) => setForm({ ...form, newDeadline: event.target.value })} />
        </Field>
        <Field label={tr('ext.approver')} hint={tr('common.optional')}>
          <select className="select" value={form.approverId}
                  onChange={(event) => setForm({ ...form, approverId: event.target.value })}>
            <option value="">—</option>
            {(dict?.users ?? []).map((row: Row) => (
              <option key={row.id} value={row.id}>{row.displayName}</option>
            ))}
          </select>
        </Field>
        <Field label={`${tr('ext.reason')} *`}>
          <textarea className="textarea" value={form.reason}
                    onChange={(event) => setForm({ ...form, reason: event.target.value })} />
        </Field>
      </Modal>}

      {decision && <Modal title={decision.approve ? tr('common.approve') : tr('common.reject')}
                          onClose={() => setDecision(null)}
                          footer={<>
                            <Button onClick={() => setDecision(null)}>{tr('common.cancel')}</Button>
                            <Button kind="primary" onClick={decide}>{tr('common.submit')}</Button>
                          </>}>
        <Field label={decision.approve ? tr('ext.decisionNote') : `${tr('ext.rejectReason')} *`}>
          <textarea className="textarea" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </Modal>}
    </div>
  );
}

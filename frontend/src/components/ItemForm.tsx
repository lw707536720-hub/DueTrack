import { useMemo, useState, type FormEvent } from 'react';
import { api, type Row } from '../api';
import { Button, ConfirmDialog, Field, Modal, useLoad } from './ui';
import { useApp } from '../store';
import { dateOnly, errorText, parseJson } from '../utils';

type Props = {
  initial?: Row | null;
  /** When renewing a certificate, the old item to link as predecessor. */
  predecessor?: Row | null;
  onClose: () => void;
  onSaved: (row: Row) => void;
};

const blank = {
  title: '', description: '', categoryId: '', departmentId: '', ownerUserId: '',
  backupOwnerUserId: '', reviewerUserId: '', validFrom: '', expiryDate: '',
  actionDeadline: '', noticePeriodDays: '30', autoRenew: false, watchers: [] as string[],
  tags: [] as string[], locationId: '', externalContactId: '', status: 'NOT_STARTED', reason: ''
};

/** Same day arithmetic as the server: pure calendar math, never crosses a time zone. */
function shiftDays(value: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().substring(0, 10);
}

export default function ItemForm({ initial, predecessor, onClose, onSaved }: Props) {
  const { tr, toast } = useApp();
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const [form, setForm] = useState(() => {
    if (!initial) {
      // Renewal inherits the old certificate's owner, reviewer, category and notice period.
      if (predecessor) {
        const renewPick = (key: string, fallback: string) =>
          predecessor[key] === null || predecessor[key] === undefined ? fallback : String(predecessor[key]);
        return {
          ...blank,
          title: renewPick('title', ''),
          categoryId: renewPick('categoryId', ''),
          departmentId: renewPick('departmentId', ''),
          ownerUserId: renewPick('ownerUserId', ''),
          reviewerUserId: renewPick('reviewerUserId', ''),
          noticePeriodDays: renewPick('noticePeriodDays', '30')
        };
      }
      return { ...blank };
    }
    const pick = (key: string, fallback: string) =>
      initial[key] === null || initial[key] === undefined ? fallback : String(initial[key]);
    return {
      ...blank,
      title: pick('title', ''),
      description: pick('description', ''),
      categoryId: pick('categoryId', ''),
      departmentId: pick('departmentId', ''),
      ownerUserId: pick('ownerUserId', ''),
      backupOwnerUserId: pick('backupOwnerUserId', ''),
      reviewerUserId: pick('reviewerUserId', ''),
      validFrom: pick('validFrom', '').substring(0, 10),
      expiryDate: pick('expiryDate', '').substring(0, 10),
      actionDeadline: pick('actionDeadline', '').substring(0, 10),
      noticePeriodDays: pick('noticePeriodDays', '0'),
      autoRenew: Boolean(initial.autoRenew),
      locationId: pick('locationId', ''),
      externalContactId: pick('externalContactId', ''),
      status: pick('status', 'NOT_STARTED'),
      // Accepts both server rows ({userId}/{id}) and the plain id strings used by templates.
      watchers: Array.isArray(initial.watchers)
        ? initial.watchers.map((row: Row | string) =>
          typeof row === 'string' ? row : String(row.userId ?? row.id)) : [],
      tags: Array.isArray(initial.tags)
        ? initial.tags.map((row: Row | string) => (typeof row === 'string' ? row : String(row.id))) : []
    };
  });
  const [linksTouched, setLinksTouched] = useState({ watchers: false, tags: false });
  // Auto: deadline follows expiry - notice period. Manual: user overrides it.
  const wasAuto = !initial || !initial.actionDeadline
    || String(initial.actionDeadline).substring(0, 10)
      === shiftDays(String(initial.expiryDate ?? '').substring(0, 10), Number(initial.noticePeriodDays ?? 0));
  const [deadlineAuto, setDeadlineAuto] = useState(wasAuto);
  const [confirmOverride, setConfirmOverride] = useState(false);
  const [template, setTemplate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);

  function set(key: string, value: unknown) {
    setForm((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }

  function applyTemplate(id: string) {
    setTemplate(id);
    setDirty(true);
    const found = (dict?.templates ?? []).find((row: Row) => String(row.id) === id);
    if (!found) return;
    const defaults = parseJson(found.defaultsJson ?? found.defaults_json);
    setForm((current) => ({
      ...current,
      title: current.title || String(found.name),
      categoryId: found.categoryId ? String(found.categoryId) : current.categoryId,
      noticePeriodDays: String(defaults.noticePeriodDays ?? 30),
      autoRenew: Boolean(defaults.autoRenew),
      status: defaults.status === 'DRAFT' ? 'DRAFT' : 'NOT_STARTED'
    }));
  }

  /** Checkbox picks work on touch, unlike a Ctrl+click multi select. */
  function toggleValue(key: 'watchers' | 'tags', value: string) {
    const current = form[key];
    const next = current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value];
    set(key, next);
    setDirty(true);
    setLinksTouched((state) => ({ ...state, [key]: true }));
  }

  /** The notice period drives the reminder anchor, so the deadline must be previewed live. */
  const previewDeadline = useMemo(() => shiftDays(form.expiryDate, Number(form.noticePeriodDays) || 0),
    [form.expiryDate, form.noticePeriodDays]);

  function validate(): string | null {
    const missing: string[] = [];
    if (!form.title.trim()) missing.push(tr('common.title'));
    if (!form.categoryId) missing.push(tr('item.category'));
    if (!form.departmentId) missing.push(tr('common.department'));
    if (!form.ownerUserId) missing.push(tr('item.owner'));
    if (!form.expiryDate && !form.actionDeadline) missing.push(tr('item.expiryDate'));
    setInvalid(missing);
    const notice = Number(form.noticePeriodDays);
    if (form.noticePeriodDays !== '' && (!Number.isFinite(notice) || notice < 0 || notice > 3650)) {
      return tr('item.noticePeriodDays');
    }
    if (missing.length) return `${tr('msg.required')}: ${missing.join(', ')}`;
    if (initial && form.reason.trim().length === 0) return tr('item.reasonRequired');
    return null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const failureMessage = validate();
    if (failureMessage) {
      setError(failureMessage);
      return;
    }
    setBusy(true);
    setError('');
    const body: Row = {
      title: form.title.trim(),
      description: form.description,
      categoryId: form.categoryId || null,
      departmentId: form.departmentId || null,
      ownerUserId: form.ownerUserId || null,
      backupOwnerUserId: form.backupOwnerUserId || null,
      reviewerUserId: form.reviewerUserId || null,
      validFrom: form.validFrom || null,
      expiryDate: form.expiryDate || null,
      // Auto mode sends null so the server derives expiry - notice period.
      actionDeadline: deadlineAuto ? null : (form.actionDeadline || null),
      noticePeriodDays: Number(form.noticePeriodDays) || 0,
      autoRenew: form.autoRenew,
      locationId: form.locationId || null,
      externalContactId: form.externalContactId || null
    };
    if (!initial) body.status = form.status;
    if (!initial && predecessor) body.predecessorItemId = Number(predecessor.id);
    if (!initial || linksTouched.watchers) body.watchers = form.watchers;
    if (!initial || linksTouched.tags) body.tags = form.tags;
    if (initial) body.reason = form.reason;
    try {
      const saved = initial
        ? await api.updateItem(Number(initial.id), body)
        : await api.createItem(body);
      toast(initial ? tr('msg.saved') : tr('msg.created'));
      onSaved(saved);
    } catch (failure) {
      setError(errorText(failure, tr));
    } finally {
      setBusy(false);
    }
  }

  const userOptions = (dict?.users ?? []) as Row[];
  const deptOptions = (dict?.departments ?? []) as Row[];
  const categoryOptions = (dict?.categories ?? []) as Row[];
  const locationOptions = (dict?.locations ?? []) as Row[];
  const contactOptions = (dict?.contacts ?? []) as Row[];
  const invalidHint = (key: string) => (invalid.includes(tr(key)) ? tr('msg.required') : undefined);

  return (
    <Modal title={initial ? tr('item.edit') : predecessor ? tr('item.renewFrom') : tr('item.new')} onClose={onClose} wide dirty={dirty}>
      <form id="item-form" onSubmit={submit}>
        {error && <div className="error">{error}</div>}
        <div className="section-title">{tr('item.sectionBasic')}</div>
        <div className="form-grid">
          {!initial && <Field label={tr('item.template')}>
            <select className="select" value={template} onChange={(event) => applyTemplate(event.target.value)}>
              <option value="">—</option>
              {(dict?.templates ?? []).map((row: Row) =>
                <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>}
          <Field label={`${tr('common.title')} *`} hint={invalidHint('common.title')}>
            <input className="input" value={form.title} onChange={(event) => set('title', event.target.value)} />
          </Field>
          <div className="span-2"><Field label={tr('common.description')}>
            <textarea className="textarea" value={form.description}
                      onChange={(event) => set('description', event.target.value)} />
          </Field></div>
          <Field label={`${tr('item.category')} *`} hint={invalidHint('item.category')}>
            <select className="select" value={form.categoryId} onChange={(event) => set('categoryId', event.target.value)}>
              <option value="">—</option>
              {categoryOptions.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label={`${tr('item.department')} *`} hint={invalidHint('common.department')}>
            <select className="select" value={form.departmentId} onChange={(event) => set('departmentId', event.target.value)}>
              <option value="">—</option>
              {deptOptions.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label={tr('item.location')}>
            <select className="select" value={form.locationId} onChange={(event) => set('locationId', event.target.value)}>
              <option value="">—</option>
              {locationOptions.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label={tr('item.externalContact')} hint={tr('contact.hint')}>
            <select className="select" value={form.externalContactId}
                    onChange={(event) => set('externalContactId', event.target.value)}>
              <option value="">—</option>
              {contactOptions.map((row) => <option key={row.id} value={row.id}>
                {row.name}{row.organization ? ` (${row.organization})` : ''}
              </option>)}
            </select>
          </Field>
        </div>

        <div className="section-title">{tr('item.sectionDates')}</div>
        <div className="form-grid-3">
          <Field label={tr('item.validFrom')}>
            <input type="date" className="input" value={form.validFrom}
                   onChange={(event) => set('validFrom', event.target.value)} />
          </Field>
          <Field label={`${tr('item.expiryDate')} *`} hint={invalidHint('item.expiryDate')}>
            <input type="date" className="input" value={form.expiryDate}
                   onChange={(event) => set('expiryDate', event.target.value)} />
          </Field>
          <Field label={tr('item.actionDeadline')} hint={tr('item.actionDeadlineHint')}>
            {deadlineAuto ? (
              <input type="date" className="input" value={previewDeadline} readOnly aria-readonly="true" />
            ) : (
              <input type="date" className="input" value={form.actionDeadline}
                     onChange={(event) => set('actionDeadline', event.target.value)} />
            )}
          </Field>
          <Field label={tr('item.noticePeriodDays')}>
            <input type="number" min="0" max="3650" className="input" value={form.noticePeriodDays}
                   onChange={(event) => set('noticePeriodDays', event.target.value)} />
          </Field>
          <Field label={tr('item.status')}>
            <select className="select" value={form.status} disabled={Boolean(initial)}
                    onChange={(event) => set('status', event.target.value)}>
              {initial
                ? <option value={form.status}>{tr(`status.${form.status}`)}</option>
                : <>
                    <option value="NOT_STARTED">{tr('status.NOT_STARTED')}</option>
                    <option value="DRAFT">{tr('status.DRAFT')}</option>
                  </>}
            </select>
          </Field>
          <label className="checkbox-row" style={{ alignSelf: 'end', paddingBottom: 12 }}>
            <input type="checkbox" checked={form.autoRenew}
                   onChange={(event) => set('autoRenew', event.target.checked)} />
            {tr('item.autoRenew')}
          </label>
        </div>
        <div className="btn-row" style={{ marginTop: 4, marginBottom: 8 }}>
          <label className="checkbox-row">
            <input type="checkbox" checked={deadlineAuto}
                   onChange={(event) => {
                     if (!event.target.checked) setConfirmOverride(true);
                     else { setDeadlineAuto(true); set('actionDeadline', ''); }
                   }} />
            {tr('item.deadlineAuto')}
          </label>
          {!deadlineAuto && <span className="muted small">{tr('item.deadlineManualHint')}</span>}
        </div>
        <div className="muted small" style={{ marginTop: -4, marginBottom: 12 }}>
          {previewDeadline
            ? tr('item.deadlinePreview', { date: dateOnly(previewDeadline) })
            : tr('item.deadlinePreviewEmpty')}
        </div>

        <div className="section-title">{tr('item.sectionResponsibility')}</div>
        <div className="form-grid">
          <Field label={`${tr('item.owner')} *`} hint={invalidHint('item.owner')}>
            <select className="select" value={form.ownerUserId} onChange={(event) => set('ownerUserId', event.target.value)}>
              <option value="">—</option>
              {userOptions.map((row) => <option key={row.id} value={row.id}>{row.displayName} ({row.email})</option>)}
            </select>
          </Field>
          <Field label={tr('item.backupOwner')}>
            <select className="select" value={form.backupOwnerUserId}
                    onChange={(event) => set('backupOwnerUserId', event.target.value)}>
              <option value="">—</option>
              {userOptions.map((row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
            </select>
          </Field>
          <Field label={tr('item.reviewer')}>
            <select className="select" value={form.reviewerUserId}
                    onChange={(event) => set('reviewerUserId', event.target.value)}>
              <option value="">—</option>
              {userOptions.map((row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
            </select>
          </Field>
          <Field label={tr('item.watchers')} hint={tr('item.watchersHint')}>
            <div className="pick-list">
              {userOptions.length === 0 && <span className="muted small">{tr('common.noData')}</span>}
              {userOptions.map((row) => (
                <label className="checkbox-row" key={row.id}>
                  <input type="checkbox" checked={form.watchers.includes(String(row.id))}
                         onChange={() => toggleValue('watchers', String(row.id))} />
                  {row.displayName}
                </label>
              ))}
            </div>
          </Field>
          <div className="span-2"><Field label={tr('item.tags')} hint={tr('item.tagsHint')}>
            <div className="pick-list">
              {(dict?.tags ?? []).length === 0 && <span className="muted small">{tr('common.noData')}</span>}
              {(dict?.tags ?? []).map((row: Row) => (
                <label className="checkbox-row" key={row.id}>
                  <input type="checkbox" checked={form.tags.includes(String(row.id))}
                         onChange={() => toggleValue('tags', String(row.id))} />
                  {row.name}
                </label>
              ))}
            </div>
          </Field></div>
        </div>

        {initial && <Field label={`${tr('common.reason')} *`} hint={tr('item.reasonRequired')}>
          <input className="input" value={form.reason} onChange={(event) => set('reason', event.target.value)} />
        </Field>}
        <div className="modal-foot" style={{ padding: '14px 0 0', borderTop: 0 }}>
          <Button onClick={onClose}>{tr('common.cancel')}</Button>
          <Button kind="primary" type="submit" disabled={busy}>
            {busy ? tr('common.loading') : tr('common.save')}
          </Button>
        </div>
      </form>
      {confirmOverride && <ConfirmDialog title={tr('item.deadlineOverrideTitle')}
                                         confirmLabel={tr('common.confirm')}
                                         onClose={() => setConfirmOverride(false)}
                                         onConfirm={() => {
                                           setDeadlineAuto(false);
                                           set('actionDeadline', previewDeadline);
                                           setDirty(true);
                                           setConfirmOverride(false);
                                         }}>
        {tr('item.deadlineOverrideBody', { date: dateOnly(previewDeadline) })}
      </ConfirmDialog>}
    </Modal>
  );
}

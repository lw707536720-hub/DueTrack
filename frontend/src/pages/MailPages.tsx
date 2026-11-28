import { useEffect, useState } from 'react';
import { api, type Row } from '../api';
import { Badge, Button, Card, DataTable, ErrorNote, Field, Loading, Modal, PageHead, Tabs, useLoad } from '../components/ui';
import { useApp } from '../store';
import { dateTime, errorText, num } from '../utils';

const EVENTS = ['REMINDER', 'OVERDUE', 'NEW_ASSIGNMENT', 'PENDING_REVIEW',
  'EXTENSION_REQUESTED', 'EXTENSION_APPROVED', 'EXTENSION_REJECTED'];
const LOCALES = ['en', 'zh-CN'];
const VARIABLES = ['itemNo', 'title', 'owner', 'deadline', 'risk', 'workspace', 'link'];

const emptyConfig: Row = {
  enabled: false, host: '', port: 587, security: 'STARTTLS', username: '', password: '',
  fromAddress: '', fromName: '', replyTo: '', appBaseUrl: ''
};

export function MailSettingsPage() {
  const { tr, toast } = useApp();
  const [tab, setTab] = useState('config');
  const { data, loading, error, reload } = useLoad(() => api.mailConfig(), []);
  const { data: logs, loading: logsLoading, reload: reloadLogs } = useLoad(
    () => (tab === 'logs' ? api.mailLogs({ size: 50 }) : Promise.resolve([] as Row[])), [tab]);
  const [form, setForm] = useState<Row>(emptyConfig);
  const [testTo, setTestTo] = useState('');
  const [testResult, setTestResult] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setForm({ ...emptyConfig, ...data });
    }
  }, [data]);

  async function save() {
    setSaving(true);
    try {
      const saved = await api.saveMailConfig({
        enabled: form.enabled, host: form.host, port: num(form.port) || 587,
        security: form.security, username: form.username, password: form.password,
        fromAddress: form.fromAddress, fromName: form.fromName,
        replyTo: form.replyTo, appBaseUrl: form.appBaseUrl
      });
      setForm({ ...emptyConfig, ...saved });
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    setTestResult(null);
    try {
      const result = await api.testMail(testTo);
      setTestResult(result);
      if (result.ok) {
        toast(tr('mail.testOk'));
        reloadLogs();
      } else {
        toast(String(result.error ?? tr('mail.testFail')), 'error');
      }
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  if (loading && !data) return <Loading />;

  return (
    <div>
      <PageHead title={tr('mail.title')} subtitle={tr('mail.subtitle')} />
      <ErrorNote message={error} />
      <Card>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: 'config', label: tr('mail.tabConfig') },
          { key: 'logs', label: tr('mail.tabLogs') }
        ]} />

        {tab === 'config' && (
          <>
            {!form.secretKeyPresent && (
              <div className="notice warn">{tr('mail.secretKeyMissing')}</div>
            )}
            <div className="form-grid">
              <Field label={tr('mail.enabled')}>
                <select className="select" value={String(Boolean(form.enabled))}
                        onChange={(event) => setForm({ ...form, enabled: event.target.value === 'true' })}>
                  <option value="true">{tr('common.yes')}</option>
                  <option value="false">{tr('common.no')}</option>
                </select>
              </Field>
              <Field label={tr('mail.security')}>
                <select className="select" value={String(form.security ?? 'STARTTLS')}
                        onChange={(event) => setForm({ ...form, security: event.target.value })}>
                  <option value="STARTTLS">STARTTLS</option>
                  <option value="SSL">SSL</option>
                  <option value="NONE">NONE</option>
                </select>
              </Field>
              <Field label={`${tr('mail.host')} *`}>
                <input className="input" value={form.host ?? ''} placeholder="smtp.example.com"
                       onChange={(event) => setForm({ ...form, host: event.target.value })} />
              </Field>
              <Field label={tr('mail.port')}>
                <input className="input" type="number" value={form.port ?? 587}
                       onChange={(event) => setForm({ ...form, port: event.target.value })} />
              </Field>
              <Field label={tr('mail.username')}>
                <input className="input" value={form.username ?? ''}
                       onChange={(event) => setForm({ ...form, username: event.target.value })} />
              </Field>
              <Field label={tr('mail.password')} hint={tr('mail.passwordHint')}>
                <input className="input" type="password" value={form.password ?? ''}
                       onChange={(event) => setForm({ ...form, password: event.target.value })} />
              </Field>
              <Field label={`${tr('mail.fromAddress')} *`}>
                <input className="input" type="email" value={form.fromAddress ?? ''}
                       onChange={(event) => setForm({ ...form, fromAddress: event.target.value })} />
              </Field>
              <Field label={tr('mail.fromName')}>
                <input className="input" value={form.fromName ?? ''}
                       onChange={(event) => setForm({ ...form, fromName: event.target.value })} />
              </Field>
              <Field label={tr('mail.replyTo')}>
                <input className="input" type="email" value={form.replyTo ?? ''}
                       onChange={(event) => setForm({ ...form, replyTo: event.target.value })} />
              </Field>
              <Field label={tr('mail.appBaseUrl')} hint={tr('mail.appBaseUrlHint')}>
                <input className="input" value={form.appBaseUrl ?? ''} placeholder="https://duetrack.example.com"
                       onChange={(event) => setForm({ ...form, appBaseUrl: event.target.value })} />
              </Field>
            </div>
            <div className="btn-row" style={{ marginTop: 4 }}>
              <Button kind="primary" onClick={save} disabled={saving}>{tr('common.save')}</Button>
            </div>

            <h4 style={{ margin: '20px 0 10px' }}>{tr('mail.testTitle')}</h4>
            <div className="toolbar">
              <input className="input grow" placeholder={tr('mail.testTo')} value={testTo}
                     onChange={(event) => setTestTo(event.target.value)} />
              <Button icon="check" onClick={sendTest}>{tr('mail.test')}</Button>
            </div>
            {testResult && (
              <div className={`notice ${testResult.ok ? 'ok' : 'warn'}`}>
                {testResult.ok
                  ? `${tr('mail.testOk')} → ${testResult.recipient}`
                  : `${tr('mail.testFail')}: ${testResult.error}`}
              </div>
            )}
          </>
        )}

        {tab === 'logs' && (logsLoading && !logs ? <Loading /> : <DataTable
          columns={[
            { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) },
            { key: 'event', label: tr('mail.event'), render: (row) => row.event },
            { key: 'recipient', label: tr('mail.recipient'), render: (row) => row.recipient },
            { key: 'subject', label: tr('mail.subject'), render: (row) => row.subject ?? '—' },
            { key: 'result', label: tr('common.status'), render: (row) => (
              <span className={`badge ${row.result === 'SENT' ? 'ok' : 'danger'}`}>{row.result}</span>
            ) },
            { key: 'errorMsg', label: tr('common.failed'), render: (row) => row.errorMsg ?? '—' }
          ]}
          rows={logs ?? []}
          empty={tr('mail.logsEmpty')}
        />)}
      </Card>
    </div>
  );
}

const emptyTemplate = { subject: '', bodyHtml: '', enabled: true };

export function MailTemplatesPage() {
  const { tr, toast } = useApp();
  const [event, setEvent] = useState('');
  const [locale, setLocale] = useState('');
  const { data, loading, error, reload } = useLoad(() => api.mailTemplates({ event, locale }), [event, locale]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState(emptyTemplate);
  const [preview, setPreview] = useState<Row | null>(null);
  const [breaking, setBreaking] = useState(false);

  function openEdit(row: Row) {
    setEditing(row);
    setForm({
      subject: String(row.subject ?? ''),
      bodyHtml: String(row.bodyHtml ?? ''),
      enabled: Boolean(row.enabled)
    });
  }

  async function save() {
    if (!editing) return;
    if (!form.subject.trim() || !form.bodyHtml.trim()) {
      toast(tr('msg.required'), 'error');
      return;
    }
    try {
      await api.updateMailTemplate(Number(editing.id), form);
      toast(tr('msg.saved'));
      setEditing(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  async function openPreview(row: Row) {
    setBreaking(true);
    try {
      const result = await api.previewMailTemplate(Number(row.id));
      setPreview(result);
    } catch {
      toast(tr('msg.failed'), 'error');
    } finally {
      setBreaking(false);
    }
  }

  return (
    <div>
      <PageHead title={tr('mail.templatesTitle')} subtitle={tr('mail.templatesHint')} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <select className="select" value={event} onChange={(e) => setEvent(e.target.value)}>
            <option value="">{tr('common.all')} · {tr('mail.event')}</option>
            {EVENTS.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select className="select" value={locale} onChange={(e) => setLocale(e.target.value)}>
            <option value="">{tr('common.all')} · {tr('common.language')}</option>
            {LOCALES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'event', label: tr('mail.event'), render: (row) => <span className="chip">{row.event}</span> },
            { key: 'locale', label: tr('common.language'), render: (row) => row.locale },
            { key: 'subject', label: tr('mail.subject'), render: (row) => row.subject },
            { key: 'enabled', label: tr('common.status'), render: (row) => (
              <Badge value={row.enabled ? 'COMPLETED' : 'DRAFT'} kind="status" />
            ) },
            { key: 'updatedAt', label: tr('common.updatedAt'), render: (row) => dateTime(row.updatedAt) },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              <span className="row-actions">
                <Button size="sm" onClick={() => openEdit(row)}>{tr('common.edit')}</Button>
                <Button size="sm" disabled={breaking} onClick={() => openPreview(row)}>{tr('mail.preview')}</Button>
              </span>
            ) }
          ]}
          rows={data ?? []}
          empty={tr('mail.templatesEmpty')}
        />}
      </Card>

      {editing && <Modal title={`${tr('common.edit')} · ${editing.event} (${editing.locale})`} wide
                         onClose={() => setEditing(null)}
                         footer={<>
                           <Button onClick={() => setEditing(null)}>{tr('common.cancel')}</Button>
                           <Button onClick={() => openPreview(editing)}>{tr('mail.preview')}</Button>
                           <Button kind="primary" onClick={save}>{tr('common.save')}</Button>
                         </>}>
        <div className="form-grid">
          <Field label={tr('mail.subject')}>
            <input className="input" value={form.subject}
                   onChange={(event) => setForm({ ...form, subject: event.target.value })} />
          </Field>
          <Field label={tr('mail.enabledTemplate')}>
            <select className="select" value={String(form.enabled)}
                    onChange={(event) => setForm({ ...form, enabled: event.target.value === 'true' })}>
              <option value="true">{tr('common.yes')}</option>
              <option value="false">{tr('common.no')}</option>
            </select>
          </Field>
        </div>
        <Field label={tr('mail.body')}>
          <textarea className="textarea code" rows={14} value={form.bodyHtml}
                    onChange={(event) => setForm({ ...form, bodyHtml: event.target.value })} />
        </Field>
        <div className="chip-row">
          <span className="muted small">{tr('mail.variables')}</span>
          {VARIABLES.map((name) => <span className="chip" key={name}>{`{${name}}`}</span>)}
        </div>
      </Modal>}

      {preview && <Modal title={tr('mail.preview')} wide onClose={() => setPreview(null)}
                         footer={<Button onClick={() => setPreview(null)}>{tr('common.close')}</Button>}>
        <div className="kv-row"><span>{tr('mail.subject')}</span><span>{preview.subject}</span></div>
        <iframe className="preview-frame" srcDoc={String(preview.bodyHtml ?? '')} title="mail-preview" />
      </Modal>}
    </div>
  );
}

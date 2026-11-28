import { useRef, useState } from 'react';
import { api, type Row } from '../api';
import {
  Badge, Button, Card, ConfirmDialog, DataTable, downloadText, ErrorNote, Field, Loading, Modal, PageHead, Pager,
  TruncationNote, useConfirmDelete, useLoad
} from '../components/ui';
import { useApp } from '../store';
import { dateTime, errorText, num } from '../utils';

const IMPORT_HEADER = 'title,category,department,owner_email,valid_from,expiry_date,action_deadline,notice_period_days,notes';

export function ImportPage() {
  const { tr, toast } = useApp();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Row | null>(null);
  const { data: tasks, reload } = useLoad(() => api.importTasks(), []);
  const inputRef = useRef<HTMLInputElement>(null);

  async function run() {
    try {
      const outcome = await api.importCsv(file ?? text);
      setResult(outcome);
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  /** A first import is impossible without the exact header contract. */
  function downloadTemplate() {
    downloadText('duetrack-import-template.csv',
      `${IMPORT_HEADER}\nFire extinguisher inspection,Compliance,Facilities,owner@example.com,2026-01-01,2027-01-01,2026-10-03,90,Annual check\n`);
  }

  function downloadErrors() {
    const rows = (result?.errors ?? []) as Row[];
    const body = rows.map((row) => `${row.line},"${String(row.error ?? '').replace(/"/g, '""')}"`).join('\n');
    downloadText('duetrack-import-errors.csv', `${tr('data.line')},${tr('data.errorColumn')}\n${body}`);
  }

  return (
    <div>
      <PageHead title={tr('data.importTitle')} subtitle={tr('data.importHint')} />
      <Card>
        <input ref={inputRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }}
               onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <div className="btn-row">
          <Button icon="import" onClick={() => inputRef.current?.click()}>{tr('data.importFile')}</Button>
          <Button icon="export" onClick={downloadTemplate}>{tr('data.downloadTemplate')}</Button>
          <span className="muted small">{file?.name ?? ''}</span>
        </div>
        <p className="muted small">{tr('data.templateHint')}</p>
        <Field label={tr('data.importPaste')}>
          <textarea className="textarea" style={{ minHeight: 160 }} value={text}
                    onChange={(event) => setText(event.target.value)} />
        </Field>
        <Button kind="primary" onClick={run} disabled={!file && !text.trim()}>{tr('data.importRun')}</Button>
      </Card>

      {result && <Card title={`${tr('common.success')}: ${num(result.success)} · ${tr('common.failed')}: ${num(result.failed)}`}>
        <div className="toolbar">
          <div className="section-title" style={{ margin: 0 }}>{tr('data.errors')}</div>
          <div className="spacer" />
          <Button size="sm" icon="export" disabled={!(result.errors ?? []).length}
                  onClick={downloadErrors}>{tr('data.errorReport')}</Button>
        </div>
        <DataTable columns={[
          { key: 'line', label: tr('data.line'), render: (row) => row.line },
          { key: 'error', label: tr('data.errorColumn'), render: (row) => row.error }
        ]} rows={result.errors ?? []} />
      </Card>}

      <Card title={tr('data.tasks')}>
        <DataTable columns={[
          { key: 'fileName', label: tr('data.importFile'), render: (row) => row.fileName },
          { key: 'totalRows', label: tr('common.total'), render: (row) => num(row.totalRows) },
          { key: 'successRows', label: tr('common.success'), render: (row) => num(row.successRows) },
          { key: 'failedRows', label: tr('common.failed'), render: (row) => num(row.failedRows) },
          { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) }
        ]} rows={tasks ?? []} />
      </Card>
    </div>
  );
}

export function ExportPage({ me }: { me?: { workspaceTimezone?: string } | null }) {
  const { tr, toast } = useApp();
  const { data: dict } = useLoad(() => api.dictionaries(), []);
  const { data: items } = useLoad(() => api.items({ size: 200, includeArchived: '1' }), []);
  const { data: tasks, reload } = useLoad(() => api.exportTasks(), []);
  const [scope, setScope] = useState('WORKSPACE');
  const [scopeId, setScopeId] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  async function run(nextScope = scope, nextScopeId = scopeId) {
    try {
      const csv = await api.exportCsv(nextScope, nextScopeId ? Number(nextScopeId) : undefined, includeArchived);
      const stamp = new Intl.DateTimeFormat('en-CA', {
        timeZone: me?.workspaceTimezone || undefined,
        year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(new Date());
      downloadText(`duetrack-${nextScope.toLowerCase()}-${stamp}.csv`, csv);
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  const options: Row[] = scope === 'DEPARTMENT'
    ? (dict?.departments ?? []) : scope === 'ITEM' ? (items?.rows ?? []) : [];

  return (
    <div>
      <PageHead title={tr('data.exportTitle')} subtitle={tr('data.exportHint')} />
      <Card>
        <div className="form-grid">
          <Field label={tr('common.filter')}>
            <select className="select" value={scope} onChange={(event) => { setScope(event.target.value); setScopeId(''); }}>
              <option value="WORKSPACE">{tr('data.exportWorkspace')}</option>
              <option value="DEPARTMENT">{tr('data.exportDepartment')}</option>
              <option value="ITEM">{tr('data.exportItem')}</option>
            </select>
          </Field>
          {scope !== 'WORKSPACE' && <Field label={tr('common.view')}>
            <select className="select" value={scopeId} onChange={(event) => setScopeId(event.target.value)}>
              <option value="">—</option>
              {options.map((row) => <option key={row.id} value={row.id}>
                {scope === 'ITEM' ? `${row.itemNo} ${row.title}` : row.name}
              </option>)}
            </select>
          </Field>}
        </div>
        <label className="checkbox-row" style={{ marginBottom: 12 }}>
          <input type="checkbox" checked={includeArchived}
                 onChange={(event) => setIncludeArchived(event.target.checked)} />
          {tr('data.includeArchived')}
        </label>
        <Button kind="primary" icon="export" onClick={run}>{tr('data.exportRun')}</Button>
      </Card>
      <Card title={tr('data.tasks')}>
        <DataTable columns={[
          { key: 'scope', label: tr('common.type'), render: (row) => row.scope },
          { key: 'rowCount', label: tr('common.total'), render: (row) => num(row.rowCount) },
          { key: 'locale', label: tr('common.language'), render: (row) => row.locale },
          { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) },
          { key: 'actions', label: tr('common.actions'), render: (row) => (
            <Button size="sm" icon="export" onClick={() => run(String(row.scope), String(row.scopeId ?? ''))}>
              {tr('common.download')}
            </Button>
          ) }
        ]} rows={tasks ?? []} />
      </Card>
    </div>
  );
}

export function CategoriesPage() {
  const { tr, toast } = useApp();
  const { data: dict, reload } = useLoad(() => api.dictionaries(), []);
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [editing, setEditing] = useState<{ kind: 'category' | 'tag'; id: number; name: string } | null>(null);
  const [pending, setPending] = useState<{ kind: 'category' | 'tag'; row: Row } | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(kind: 'category' | 'tag') {
    const name = (kind === 'category' ? category : tag).trim();
    if (!name) { toast(tr('msg.required'), 'error'); return; }
    try {
      if (kind === 'category') await api.addCategory({ name }); else await api.addTag({ name });
      toast(tr('msg.created'));
      setCategory(''); setTag(''); reload();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function saveEdit() {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) { toast(tr('msg.required'), 'error'); return; }
    try {
      if (editing.kind === 'category') await api.updateCategory(editing.id, { name });
      else await api.updateTag(editing.id, { name });
      toast(tr('msg.saved'));
      setEditing(null);
      reload();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function remove() {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.kind === 'category') await api.deleteCategory(Number(pending.row.id));
      else await api.deleteTag(Number(pending.row.id));
      toast(tr('msg.deleted'));
      setPending(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHead title={tr('nav.categories')} />
      <div className="grid-2">
        <Card title={tr('data.newCategory')}>
          <div className="toolbar">
            <input className="input grow" value={category} onChange={(event) => setCategory(event.target.value)} />
            <Button kind="primary" onClick={() => add('category')}>{tr('common.add')}</Button>
          </div>
          {(dict?.categories ?? []).map((row: Row) => (
            <div className="kv-row" key={row.id}>
              <span>{row.name} {row.isSystem ? <span className="chip">{tr('data.system')}</span> : null}</span>
              <span className="row-actions">
                <Button size="sm" icon="edit"
                        onClick={() => setEditing({ kind: 'category', id: Number(row.id), name: String(row.name) })} />
                {!row.isSystem && <Button size="sm" kind="danger" icon="trash"
                        onClick={() => setPending({ kind: 'category', row })} />}
              </span>
            </div>
          ))}
        </Card>
        <Card title={tr('data.newTag')}>
          <div className="toolbar">
            <input className="input grow" value={tag} onChange={(event) => setTag(event.target.value)} />
            <Button kind="primary" onClick={() => add('tag')}>{tr('common.add')}</Button>
          </div>
          {(dict?.tags ?? []).map((row: Row) => (
            <div className="kv-row" key={row.id}>
              <span>{row.name}</span>
              <span className="row-actions">
                <Button size="sm" icon="edit"
                        onClick={() => setEditing({ kind: 'tag', id: Number(row.id), name: String(row.name) })} />
                <Button size="sm" kind="danger" icon="trash" onClick={() => setPending({ kind: 'tag', row })} />
              </span>
            </div>
          ))}
        </Card>
      </div>
      {editing && <Modal title={editing.kind === 'category' ? tr('data.editCategory') : tr('data.editTag')}
                         onClose={() => setEditing(null)}
                         footer={<>
                           <Button onClick={() => setEditing(null)}>{tr('common.cancel')}</Button>
                           <Button kind="primary" onClick={saveEdit}>{tr('common.save')}</Button>
                         </>}>
        <Field label={`${tr('common.name')} *`}>
          <input className="input" value={editing.name}
                 onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
        </Field>
      </Modal>}

      {pending && <ConfirmDialog title={tr('confirm.deleteTitle')}
                                confirmLabel={tr('confirm.confirmDelete')} busy={busy}
                                onClose={() => setPending(null)} onConfirm={remove}>
        {pending.kind === 'category' ? tr('confirm.deleteCategoryBody') : tr('confirm.deleteTagBody')}
      </ConfirmDialog>}
    </div>
  );
}

function listText(value: unknown): string {
  if (Array.isArray(value)) return value.join(',');
  try {
    const parsed = JSON.parse(String(value ?? '[]'));
    return Array.isArray(parsed) ? parsed.join(',') : String(value ?? '');
  } catch {
    return String(value ?? '');
  }
}

const emptyRule = { name: '', scope: 'WORKSPACE', nodes: '-60,-30,-7,0',
  targets: 'OWNER,BACKUP,REVIEWER', overdueRepeatDays: '3', channel: 'IN_APP' };

export function ReminderRulesPage() {
  const { tr, toast } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.rules(), []);
  const [show, setShow] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyRule);
  const [confirmDelete, confirmNode] = useConfirmDelete({
    title: tr('confirm.deleteTitle'),
    body: () => tr('confirm.deleteRuleBody')
  });

  function openNew() {
    setEditId(null);
    setForm(emptyRule);
    setShow(true);
  }

  function openEdit(row: Row) {
    setEditId(Number(row.id));
    setForm({
      name: String(row.name ?? ''),
      scope: String(row.scope ?? 'WORKSPACE'),
      nodes: listText(row.reminderNodes),
      targets: listText(row.targets),
      overdueRepeatDays: String(row.overdueRepeatDays ?? 0),
      channel: String(row.channel ?? 'IN_APP')
    });
    setShow(true);
  }

  async function save() {
    if (!form.name.trim()) { toast(tr('msg.required'), 'error'); return; }
    const body = {
      name: form.name.trim(), scope: form.scope,
      nodes: form.nodes.split(',').map((value) => Number(value.trim())).filter((value) => !Number.isNaN(value)),
      targets: form.targets.split(',').map((value) => value.trim()).filter(Boolean),
      overdueRepeatDays: Number(form.overdueRepeatDays) || 0,
      channel: form.channel
    };
    try {
      if (editId) await api.updateRule(editId, body); else await api.createRule(body);
      toast(editId ? tr('msg.saved') : tr('msg.created'));
      setShow(false);
      reload();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function remove(row: Row) {
    try {
      await api.deleteRule(Number(row.id));
      toast(tr('msg.deleted'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
      throw failure;
    }
  }

  return (
    <div>
      <PageHead title={tr('nav.reminderRules')} actions={<Button kind="primary" icon="plus" onClick={openNew}>{tr('data.newRule')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'name', label: tr('data.ruleName'), render: (row) => row.name },
            { key: 'scope', label: tr('data.ruleScope'), render: (row) => row.scope },
            { key: 'reminderNodes', label: tr('data.ruleNodes'), render: (row) => listText(row.reminderNodes) },
            { key: 'targets', label: tr('data.ruleTargets'), render: (row) => listText(row.targets) },
            { key: 'overdueRepeatDays', label: tr('data.overdueRepeat'), render: (row) => num(row.overdueRepeatDays) },
            { key: 'channel', label: tr('data.channel'), render: (row) => (
              <span className="chip">{tr(`data.channel${String(row.channel ?? 'IN_APP')
                .charAt(0) + String(row.channel ?? 'IN_APP').slice(1).toLowerCase()}`)}</span>
            ) },
            { key: 'isDefault', label: tr('common.status'), render: (row) =>
              <Badge value={row.isDefault ? 'COMPLETED' : 'DRAFT'} kind="status" /> },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              <span className="row-actions">
                <Button size="sm" icon="edit" onClick={() => openEdit(row)} />
                {!row.isDefault && <Button size="sm" kind="danger" icon="trash"
                        onClick={() => confirmDelete(row, remove)} />}
              </span>
            ) }
          ]}
          rows={data ?? []}
        />}
      </Card>
      {show && <Modal title={editId ? tr('common.edit') : tr('data.newRule')} onClose={() => setShow(false)}
                      footer={<><Button onClick={() => setShow(false)}>{tr('common.cancel')}</Button>
                        <Button kind="primary" onClick={save}>{tr('common.save')}</Button></>}>
        <Field label={`${tr('data.ruleName')} *`}><input className="input" value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label={tr('data.ruleScope')}><select className="select" value={form.scope}
          onChange={(e) => setForm({ ...form, scope: e.target.value })}>
          <option value="WORKSPACE">{tr('ruleScope.WORKSPACE')}</option>
          <option value="DEPARTMENT">{tr('ruleScope.DEPARTMENT')}</option>
          <option value="ITEM">{tr('ruleScope.ITEM')}</option>
          <option value="TEMPLATE">{tr('ruleScope.TEMPLATE')}</option>
        </select></Field>
        <Field label={tr('data.ruleNodes')}><input className="input" value={form.nodes}
          onChange={(e) => setForm({ ...form, nodes: e.target.value })} /></Field>
        <Field label={tr('data.ruleTargets')}><input className="input" value={form.targets}
          onChange={(e) => setForm({ ...form, targets: e.target.value })} /></Field>
        <Field label={tr('data.overdueRepeat')}><input className="input" type="number" value={form.overdueRepeatDays}
          onChange={(e) => setForm({ ...form, overdueRepeatDays: e.target.value })} /></Field>
        <Field label={tr('data.channel')} hint={tr('data.channelHint')}>
          <select className="select" value={form.channel}
                  onChange={(e) => setForm({ ...form, channel: e.target.value })}>
            <option value="IN_APP">{tr('data.channelInApp')}</option>
            <option value="EMAIL">{tr('data.channelEmail')}</option>
            <option value="BOTH">{tr('data.channelBoth')}</option>
          </select>
        </Field>
      </Modal>}
      {confirmNode}
    </div>
  );
}

export function ReminderPlansPage() {
  const { tr, toast } = useApp();
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useLoad(() => api.plans({ status, size: 100 }), [status]);
  return (
    <div>
      <PageHead title={tr('nav.reminderPlans')} actions={<Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <select className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{tr('common.all')}</option>
            {['PLANNED', 'SENT', 'FAILED', 'RETRIED', 'SKIPPED', 'SUPERSEDED'].map((value) =>
              <option key={value} value={value}>{tr(`planStatus.${value}`)}</option>)}
          </select>
        </div>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'itemTitle', label: tr('common.title'), render: (row) => `${row.itemNo ?? ''} ${row.itemTitle ?? ''}` },
            { key: 'plannedAt', label: tr('item.plans'), render: (row) => dateTime(row.plannedAt) },
            { key: 'status', label: tr('data.planStatus'), render: (row) => <Badge value={row.status} kind="planStatus" /> },
            { key: 'ruleName', label: tr('data.ruleName'), render: (row) => row.ruleName ?? '—' },
            { key: 'actions', label: tr('common.actions'), render: (row) =>
              row.status === 'FAILED' ? <Button size="sm" onClick={async () => { await api.retryPlan(Number(row.id)); reload(); }}>{tr('data.retry')}</Button> : '—' }
          ]}
          rows={data ?? []}
        />}
        {(data?.length ?? 0) >= 100 && <TruncationNote size={100} />}
      </Card>
    </div>
  );
}

export function ReminderLogsPage() {
  const { tr } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.logs({ size: 100 }), []);
  return (
    <div>
      <PageHead title={tr('nav.reminderLogs')} actions={<Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'itemTitle', label: tr('common.title'), render: (row) => `${row.itemNo ?? ''} ${row.itemTitle ?? ''}` },
            { key: 'result', label: tr('common.status'), render: (row) => <Badge value={row.result} kind="status" /> },
            { key: 'errorMsg', label: tr('common.failed'), render: (row) => row.errorMsg ?? '—' },
            { key: 'renderedLocale', label: tr('common.language'), render: (row) => row.renderedLocale },
            { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) }
          ]}
          rows={data ?? []}
        />}
        {(data?.length ?? 0) >= 100 && <TruncationNote size={100} />}
      </Card>
    </div>
  );
}

const emptyLocation = { name: '', country: '', state: '', address: '' };

export function LocationsPage() {
  const { tr, toast } = useApp();
  const { data, reload } = useLoad(() => api.locations(), []);
  const [show, setShow] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyLocation);
  const [confirmDelete, confirmNode] = useConfirmDelete({
    title: tr('confirm.deleteTitle'),
    body: () => tr('confirm.deleteLocationBody')
  });

  function openNew() { setEditId(null); setForm(emptyLocation); setShow(true); }

  function openEdit(row: Row) {
    setEditId(Number(row.id));
    setForm({
      name: String(row.name ?? ''), country: String(row.country ?? ''),
      state: String(row.state ?? ''), address: String(row.address ?? '')
    });
    setShow(true);
  }

  async function save() {
    if (!form.name.trim()) { toast(tr('msg.required'), 'error'); return; }
    try {
      const body = { name: form.name.trim(), country: form.country, state: form.state, address: form.address };
      if (editId) await api.updateLocation(editId, body); else await api.createLocation(body);
      toast(editId ? tr('msg.saved') : tr('msg.created'));
      setShow(false);
      reload();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function remove(row: Row) {
    try {
      await api.deleteLocation(Number(row.id));
      toast(tr('msg.deleted'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
      throw failure;
    }
  }

  return (
    <div>
      <PageHead title={tr('loc.title')} subtitle={tr('loc.subtitle')}
                actions={<Button kind="primary" icon="plus" onClick={openNew}>{tr('loc.new')}</Button>} />
      <Card>
        <DataTable
          columns={[
            { key: 'name', label: tr('loc.name'), render: (row) => row.name },
            { key: 'country', label: tr('loc.country'), render: (row) => row.country ?? '—' },
            { key: 'state', label: tr('loc.state'), render: (row) => row.state ?? '—' },
            { key: 'address', label: tr('loc.address'), render: (row) => row.address ?? '—' },
            { key: 'itemCount', label: tr('loc.itemCount'), render: (row) => num(row.itemCount) },
            { key: 'status', label: tr('common.status'), render: (row) =>
              <Badge value={row.status === 'ARCHIVED' ? 'ARCHIVED' : 'NOT_STARTED'} kind="status" /> },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              <span className="row-actions">
                <Button size="sm" icon="edit" onClick={() => openEdit(row)} />
                <Button size="sm" kind="danger" icon="trash" onClick={() => confirmDelete(row, remove)} />
              </span>
            ) }
          ]}
          rows={data ?? []}
          empty={tr('loc.empty')}
        />
      </Card>
      {show && <Modal title={editId ? tr('common.edit') : tr('loc.new')} onClose={() => setShow(false)}
                      footer={<>
                        <Button onClick={() => setShow(false)}>{tr('common.cancel')}</Button>
                        <Button kind="primary" onClick={save}>{tr('common.save')}</Button>
                      </>}>
        <Field label={`${tr('loc.name')} *`}>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="form-grid">
          <Field label={tr('loc.country')}>
            <input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </Field>
          <Field label={tr('loc.state')}>
            <input className="input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
          </Field>
        </div>
        <Field label={tr('loc.address')}>
          <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </Field>
      </Modal>}
      {confirmNode}
    </div>
  );
}

const emptyContact = { name: '', email: '', phone: '', organization: '' };

export function ContactsPage() {
  const { tr, toast } = useApp();
  const { data, reload } = useLoad(() => api.contacts(), []);
  const [show, setShow] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyContact);
  const [confirmDelete, confirmNode] = useConfirmDelete({
    title: tr('confirm.deleteTitle'),
    body: () => tr('confirm.deleteContactBody')
  });

  function openNew() { setEditId(null); setForm(emptyContact); setShow(true); }

  function openEdit(row: Row) {
    setEditId(Number(row.id));
    setForm({
      name: String(row.name ?? ''), email: String(row.email ?? ''),
      phone: String(row.phone ?? ''), organization: String(row.organization ?? '')
    });
    setShow(true);
  }

  async function save() {
    if (!form.name.trim()) { toast(tr('msg.required'), 'error'); return; }
    try {
      const body = { name: form.name.trim(), email: form.email, phone: form.phone, organization: form.organization };
      if (editId) await api.updateContact(editId, body); else await api.createContact(body);
      toast(editId ? tr('msg.saved') : tr('msg.created'));
      setShow(false);
      reload();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function remove(row: Row) {
    try {
      await api.deleteContact(Number(row.id));
      toast(tr('msg.deleted'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
      throw failure;
    }
  }

  return (
    <div>
      <PageHead title={tr('contact.title')} subtitle={tr('contact.subtitle')}
                actions={<Button kind="primary" icon="plus" onClick={openNew}>{tr('contact.new')}</Button>} />
      <Card>
        <DataTable
          columns={[
            { key: 'name', label: tr('contact.name'), render: (row) => row.name },
            { key: 'email', label: tr('contact.email'), render: (row) => row.email ?? '—' },
            { key: 'phone', label: tr('contact.phone'), render: (row) => row.phone ?? '—' },
            { key: 'organization', label: tr('contact.organization'), render: (row) => row.organization ?? '—' },
            { key: 'itemCount', label: tr('loc.itemCount'), render: (row) => num(row.itemCount) },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              <span className="row-actions">
                <Button size="sm" icon="edit" onClick={() => openEdit(row)} />
                <Button size="sm" kind="danger" icon="trash" onClick={() => confirmDelete(row, remove)} />
              </span>
            ) }
          ]}
          rows={data ?? []}
          empty={tr('contact.empty')}
        />
        <p className="muted small" style={{ marginBottom: 0 }}>{tr('contact.hint')}</p>
      </Card>
      {show && <Modal title={editId ? tr('common.edit') : tr('contact.new')} onClose={() => setShow(false)}
                      footer={<>
                        <Button onClick={() => setShow(false)}>{tr('common.cancel')}</Button>
                        <Button kind="primary" onClick={save}>{tr('common.save')}</Button>
                      </>}>
        <Field label={`${tr('contact.name')} *`}>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="form-grid">
          <Field label={tr('contact.email')}>
            <input className="input" type="email" value={form.email}
                   onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label={tr('contact.phone')}>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
        </div>
        <Field label={tr('contact.organization')}>
          <input className="input" value={form.organization}
                 onChange={(e) => setForm({ ...form, organization: e.target.value })} />
        </Field>
      </Modal>}
      {confirmNode}
    </div>
  );
}

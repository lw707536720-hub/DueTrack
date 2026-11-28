import { Fragment, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { api, type Me, type Row } from '../api';
import {
  Badge, Button, Card, ConfirmDialog, DataTable, ErrorNote, Field, Icon, Loading, Modal, PageHead, Tabs, useLoad
} from '../components/ui';
import { useApp } from '../store';
import { dateOnly, dateTime, errorText, num } from '../utils';

function useDict() {
  return useLoad(() => api.dictionaries(), []);
}

export function DepartmentsPage() {
  const { tr, toast } = useApp();
  const navigate = useNavigate();
  const { data: dict } = useDict();
  const { data, loading, error, reload } = useLoad(() => api.departments(), []);
  const [editing, setEditing] = useState<Row | null>(null);
  const [show, setShow] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Row | null>(null);
  const [form, setForm] = useState({
    name: '', code: '', description: '', managerUserId: '', defaultReviewerUserId: ''
  });

  function open(row?: Row) {
    setEditing(row ?? null);
    setForm(row ? {
      name: row.name ?? '', code: row.code ?? '', description: row.description ?? '',
      managerUserId: row.managerUserId ? String(row.managerUserId) : '',
      defaultReviewerUserId: row.defaultReviewerUserId ? String(row.defaultReviewerUserId) : ''
    } : { name: '', code: '', description: '', managerUserId: '', defaultReviewerUserId: '' });
    setShow(true);
  }

  async function save() {
    if (!form.name.trim()) { toast(tr('msg.required'), 'error'); return; }
    try {
      const body = {
        ...form,
        managerUserId: form.managerUserId || null,
        defaultReviewerUserId: form.defaultReviewerUserId || null,
        code: form.code || form.name
      };
      if (editing) await api.updateDepartment(Number(editing.id), body);
      else await api.createDepartment(body);
      toast(tr('msg.saved')); setShow(false); reload();
    } catch (failure) { toast(errorText(failure, tr), 'error'); }
  }

  async function toggleStatus(row: Row) {
    if (String(row.status) !== 'ARCHIVED') {
      // Archiving hides the department from pickers, so it needs an explicit confirmation.
      setArchiveTarget(row);
      return;
    }
    await applyStatus(row, 'ACTIVE');
  }

  async function applyStatus(row: Row, status: 'ACTIVE' | 'ARCHIVED') {
    try {
      await api.updateDepartment(Number(row.id), {
        name: row.name, code: row.code, status
      });
      toast(tr('msg.saved'));
      setArchiveTarget(null);
      reload();
    } catch (failure) { toast(errorText(failure, tr), 'error'); }
  }

  return (
    <div>
      <PageHead title={tr('nav.departments')} subtitle={tr('org.archiveDeptHint')}
                actions={<Button kind="primary" icon="plus" onClick={() => open()}>{tr('org.newDepartment')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'name', label: tr('org.name'), render: (row) => row.name },
            { key: 'code', label: tr('org.code'), render: (row) => row.code },
            { key: 'managerName', label: tr('org.manager'), render: (row) => row.managerName ?? '—' },
            { key: 'memberCount', label: tr('org.memberCount'), render: (row) => num(row.memberCount) },
            { key: 'itemCount', label: tr('org.itemCount'), render: (row) => num(row.itemCount) },
            { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              <span className="row-actions">
                <Button size="sm" onClick={() => open(row)}>{tr('common.edit')}</Button>
                <Button size="sm" onClick={() => toggleStatus(row)}>
                  {row.status === 'ARCHIVED' ? tr('org.restoreDept') : tr('org.archiveDept')}
                </Button>
              </span>
            ) }
          ]}
          rows={data ?? []}
        />}
      </Card>
      {show && <Modal title={editing ? tr('common.edit') : tr('org.newDepartment')} onClose={() => setShow(false)}
                      footer={<><Button onClick={() => setShow(false)}>{tr('common.cancel')}</Button>
                        <Button kind="primary" onClick={save}>{tr('common.save')}</Button></>}>
        <div className="form-grid">
          <Field label={`${tr('org.name')} *`}><input className="input" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={tr('org.code')}><input className="input" value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
          <div className="span-2"><Field label={tr('common.description')}><textarea className="textarea"
            value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field></div>
          <Field label={tr('org.manager')}><select className="select" value={form.managerUserId}
            onChange={(e) => setForm({ ...form, managerUserId: e.target.value })}>
            <option value="">—</option>
            {(dict?.users ?? []).map((row: Row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
          </select></Field>
          <Field label={tr('org.reviewer')}><select className="select" value={form.defaultReviewerUserId}
            onChange={(e) => setForm({ ...form, defaultReviewerUserId: e.target.value })}>
            <option value="">—</option>
            {(dict?.users ?? []).map((row: Row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
          </select></Field>
          <div className="span-2">
            <p className="muted small">{tr('org.defaultRuleHint')}</p>
            <Button size="sm" onClick={() => navigate('/reminder-rules')}>{tr('nav.reminderRules')}</Button>
          </div>
        </div>
      </Modal>}
      {archiveTarget && <ConfirmDialog title={tr('org.deptArchiveTitle')} confirmLabel={tr('org.archiveDept')}
                                       onClose={() => setArchiveTarget(null)}
                                       onConfirm={() => applyStatus(archiveTarget, 'ARCHIVED')}>
        {tr('org.deptArchiveBody')}
        <div className="muted small" style={{ marginTop: 8 }}>
          {tr('org.memberCount')}: {num(archiveTarget.memberCount)} · {tr('org.itemCount')}: {num(archiveTarget.itemCount)}
        </div>
      </ConfirmDialog>}
    </div>
  );
}

export function MembersPage() {
  const { tr, toast } = useApp();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const { me } = useOutletContext<{ me?: Me }>();
  const { data: dict } = useDict();
  const { data, loading, error, reload } = useLoad(() => api.members(), []);
  const roles = (dict?.roles ?? []) as Row[];
  const departments = (dict?.departments ?? []) as Row[];

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ email: '', displayName: '', roleId: '', departmentId: '' });
  const [secret, setSecret] = useState<{
    email: string; password: string; url?: string; expiresAt?: string;
  } | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [tab, setTab] = useState('member');
  const [editForm, setEditForm] = useState({ roleId: '', departmentId: '', status: 'ACTIVE', displayName: '', email: '' });
  const [removing, setRemoving] = useState<Row | null>(null);
  const [resetFor, setResetFor] = useState<Row | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({
    query: '',
    roleId: search.get('roleId') ?? '',
    departmentId: '',
    status: '',
    includeRemoved: false
  });

  const defaultRoleId = useMemo(() => {
    const memberRole = roles.find((row) => String(row.roleKey) === 'MEMBER');
    return memberRole ? String(memberRole.id) : '';
  }, [roles]);

  const rows = useMemo(() => {
    const needle = filters.query.trim().toLowerCase();
    const showRemoved = filters.includeRemoved || filters.status === 'REMOVED';
    return ((data ?? []) as Row[]).filter((row) => {
      const status = String(row.status ?? '');
      if (status === 'REMOVED' && !showRemoved) return false;
      if (filters.roleId && String(row.roleId ?? '') !== filters.roleId) return false;
      if (filters.departmentId && String(row.departmentId ?? '') !== filters.departmentId) return false;
      if (filters.status && status !== filters.status) return false;
      if (!needle) return true;
      return `${row.displayName ?? ''} ${row.email ?? ''}`.toLowerCase().includes(needle);
    });
  }, [data, filters]);

  function openAdd() {
    setForm({ email: '', displayName: '', roleId: defaultRoleId, departmentId: '' });
    setAddOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setTab('member');
    const status = String(row.status ?? 'ACTIVE');
    setEditForm({
      roleId: row.roleId ? String(row.roleId) : '',
      departmentId: row.departmentId ? String(row.departmentId) : '',
      status: status === 'REMOVED' ? 'ACTIVE' : status,
      displayName: String(row.displayName ?? ''),
      email: String(row.email ?? '')
    });
  }

  async function addMember() {
    const email = form.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast(tr('org.emailInvalid'), 'error'); return; }
    if (!form.roleId) { toast(tr('org.roleRequired'), 'error'); return; }
    setBusy(true);
    try {
      const result = await api.invite({
        email,
        displayName: form.displayName.trim(),
        roleId: form.roleId,
        departmentId: form.departmentId || null
      });
      setAddOpen(false);
      // Preferred hand-over is a one-time link: redeeming it activates the account, so the
      // administrator never has to transfer the initial password.
      let url: string | undefined;
      let expiresAt: string | undefined;
      const userId = Number(result.userId ?? result.id ?? 0);
      if (userId) {
        try {
          const link = await api.inviteLink(userId);
          url = `${window.location.origin}/password/reset?token=${encodeURIComponent(String(link.token))}`;
          expiresAt = String(link.expiresAt ?? '');
        } catch {
          url = undefined;
        }
      }
      setSecret({ email, password: String(result.initialPassword ?? ''), url, expiresAt });
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      toast(tr('org.emailInvalid'), 'error');
      return;
    }
    setBusy(true);
    try {
      await api.updateMember(Number(editing.id), {
        roleId: editForm.roleId || null,
        departmentId: editForm.departmentId || null,
        status: editForm.status
      });
      const accountChanged = editForm.displayName !== String(editing.displayName ?? '')
        || editForm.email !== String(editing.email ?? '');
      if (accountChanged) {
        await api.updateUser(Number(editing.userId), {
          displayName: editForm.displayName.trim(),
          email: editForm.email.trim()
        });
      }
      toast(tr('org.memberSaved'));
      setEditing(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function removeMember() {
    if (!removing) return;
    setBusy(true);
    try {
      await api.removeMember(Number(removing.id));
      toast(tr('org.removeDone'));
      setRemoving(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function restore(row: Row) {
    try {
      await api.updateMember(Number(row.id), {
        roleId: row.roleId ? String(row.roleId) : null,
        departmentId: row.departmentId ? String(row.departmentId) : null,
        status: 'ACTIVE'
      });
      toast(tr('org.restoreDone'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  async function resetPassword() {
    if (!resetFor) return;
    if (newPassword.length < 12) { toast(tr('org.passwordTooShort'), 'error'); return; }
    setBusy(true);
    try {
      await api.resetPassword(Number(resetFor.userId), { password: newPassword });
      toast(tr('org.passwordReset'));
      setResetFor(null);
      setNewPassword('');
      setShowPassword(false);
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  function generatePassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint32Array(14);
    crypto.getRandomValues(bytes);
    let value = '';
    bytes.forEach((byte) => { value += alphabet[byte % alphabet.length]; });
    setNewPassword(`${value}!Aa1`);
    setShowPassword(true);
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(tr('org.copied'));
    } catch {
      toast(tr('org.copyFailed'), 'error');
    }
  }

  const removeCount = Number(removing?.itemCount ?? 0);

  return (
    <div>
      <PageHead title={tr('nav.members')} subtitle={tr('org.pageSubtitle')}
                actions={<Button kind="primary" icon="plus" onClick={openAdd}>{tr('org.addMember')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <input className="input grow" placeholder={tr('org.searchMembers')} value={filters.query}
                 onChange={(event) => setFilters({ ...filters, query: event.target.value })} />
          <select className="select" value={filters.roleId} aria-label={tr('common.role')}
                  onChange={(event) => setFilters({ ...filters, roleId: event.target.value })}>
            <option value="">{tr('org.allRoles')}</option>
            {roles.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <select className="select" value={filters.departmentId} aria-label={tr('common.department')}
                  onChange={(event) => setFilters({ ...filters, departmentId: event.target.value })}>
            <option value="">{tr('org.allDepartments')}</option>
            {departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <select className="select" value={filters.status} aria-label={tr('common.status')}
                  onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
            <option value="">{tr('org.allStatuses')}</option>
            <option value="ACTIVE">{tr('status.ACTIVE')}</option>
            <option value="SUSPENDED">{tr('status.SUSPENDED')}</option>
            <option value="INVITED">{tr('status.INVITED')}</option>
            <option value="REMOVED">{tr('status.REMOVED')}</option>
          </select>
          <label className="checkbox-row">
            <input type="checkbox" checked={filters.includeRemoved}
                   onChange={(event) => setFilters({ ...filters, includeRemoved: event.target.checked })} />
            {tr('org.showRemoved')}
          </label>
          <Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>
        </div>
        {loading && !data ? <Loading /> : <DataTable
          empty={tr('org.filterEmpty')}
          columns={[
            { key: 'displayName', label: tr('org.member'), render: (row) => (
              <div className="member-name">
                <strong>
                  {row.displayName || row.email}
                  {me && Number(row.userId) === me.userId && <span className="self-tag">{tr('org.self')}</span>}
                </strong>
                <span className="muted small">{row.email}</span>
              </div>
            ) },
            { key: 'roleName', label: tr('common.role'), render: (row) => row.roleName },
            { key: 'departmentName', label: tr('common.department'), render: (row) => row.departmentName ?? '—' },
            { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
            { key: 'joinedAt', label: tr('org.joinedAt'), render: (row) => dateTime(row.joinedAt ?? row.createdAt) },
            { key: 'actions', label: tr('common.actions'), render: (row) => (
              String(row.status) === 'REMOVED'
                ? <Button size="sm" onClick={() => restore(row)}>{tr('org.restoreMember')}</Button>
                : <span className="row-actions">
                    <Button size="sm" icon="edit" onClick={() => openEdit(row)}>{tr('common.edit')}</Button>
                    <Button size="sm" onClick={() => navigate(`/handovers?fromUserId=${row.userId}`)}>
                      {tr('org.handoverNow')}</Button>
                    <Button size="sm" onClick={() => { setResetFor(row); setNewPassword(''); setShowPassword(false); }}>
                      {tr('auth.password')}
                    </Button>
                    <Button size="sm" kind="danger" disabled={!!me && Number(row.userId) === me.userId}
                            title={!!me && Number(row.userId) === me.userId ? tr('org.removeSelf') : undefined}
                            onClick={() => setRemoving(row)}>{tr('common.remove')}</Button>
                  </span>
            ) }
          ]}
          rows={rows}
        />}
      </Card>

      {addOpen && <Modal title={tr('org.addMember')} onClose={() => setAddOpen(false)}
                         footer={<><Button onClick={() => setAddOpen(false)} disabled={busy}>{tr('common.cancel')}</Button>
                           <Button kind="primary" onClick={addMember} disabled={busy}>
                             {busy ? tr('common.loading') : tr('org.addMember')}
                           </Button></>}>
        <Field label={`${tr('org.email')} *`}>
          <input className="input" type="email" autoFocus value={form.email}
                 onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </Field>
        <Field label={tr('org.displayName')} hint={tr('org.addedHint')}>
          <input className="input" value={form.displayName}
                 onChange={(event) => setForm({ ...form, displayName: event.target.value })} />
        </Field>
        <div className="form-grid">
          <Field label={`${tr('common.role')} *`}>
            <select className="select" value={form.roleId}
                    onChange={(event) => setForm({ ...form, roleId: event.target.value })}>
              <option value="">—</option>
              {roles.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label={tr('common.department')}>
            <select className="select" value={form.departmentId}
                    onChange={(event) => setForm({ ...form, departmentId: event.target.value })}>
              <option value="">—</option>
              {departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
        </div>
      </Modal>}

      {secret && <Modal title={tr('org.addedTitle')} onClose={() => setSecret(null)}
                        footer={<Button kind="primary" onClick={() => setSecret(null)}>{tr('org.done')}</Button>}>
        <div className="secret-card">
          <div className="notice-row">{tr('org.email')}: {secret.email}</div>
          {secret.url ? (
            <>
              <div className="notice-row">{tr('org.inviteLinkHint')}</div>
              <div className="secret-row">
                <span className="muted small">{tr('org.inviteLinkLabel')}</span>
                <code style={{ wordBreak: 'break-all' }}>{secret.url}</code>
                <Button size="sm" onClick={() => copy(secret.url ?? '')}>{tr('org.copy')}</Button>
              </div>
              {secret.expiresAt && (
                <p className="muted small">{tr('users.resetLinkExpiry')}: {secret.expiresAt}</p>
              )}
              <details>
                <summary className="muted small">{tr('org.initialPasswordFallback')}</summary>
                <div className="secret-row">
                  <span className="muted small">{tr('org.initialPasswordLabel')}</span>
                  <code>{secret.password}</code>
                  <Button size="sm" onClick={() => copy(secret.password)}>{tr('org.copy')}</Button>
                </div>
              </details>
            </>
          ) : (
            <>
              <div className="notice-row">{tr('org.addedHint')}</div>
              <div className="secret-row">
                <span className="muted small">{tr('org.initialPasswordLabel')}</span>
                <code>{secret.password}</code>
                <Button size="sm" onClick={() => copy(secret.password)}>{tr('org.copy')}</Button>
              </div>
              <div className="btn-row">
                <Button size="sm" icon="file"
                        onClick={() => copy(`${tr('org.email')}: ${secret.email}\n${tr('org.initialPasswordLabel')}: ${secret.password}`)}>
                  {tr('org.copyAll')}
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>}

      {editing && <Modal title={editing.displayName || tr('org.member')} onClose={() => setEditing(null)}
                         footer={<><Button onClick={() => setEditing(null)} disabled={busy}>{tr('common.cancel')}</Button>
                           <Button kind="primary" onClick={saveEdit} disabled={busy}>
                             {busy ? tr('common.loading') : tr('common.save')}
                           </Button></>}>
        <Tabs tabs={[{ key: 'member', label: tr('org.tabMember') }, { key: 'account', label: tr('org.tabAccount') }]}
              value={tab} onChange={setTab} />
        {tab === 'member' ? <>
          <Field label={`${tr('common.role')} *`}>
            <select className="select" value={editForm.roleId}
                    onChange={(event) => setEditForm({ ...editForm, roleId: event.target.value })}>
              <option value="">—</option>
              {roles.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label={tr('common.department')}>
            <select className="select" value={editForm.departmentId}
                    onChange={(event) => setEditForm({ ...editForm, departmentId: event.target.value })}>
              <option value="">—</option>
              {departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label={tr('common.status')}>
            <select className="select" value={editForm.status}
                    onChange={(event) => setEditForm({ ...editForm, status: event.target.value })}>
              <option value="ACTIVE">{tr('status.ACTIVE')}</option>
              <option value="DISABLED">{tr('common.disable')}</option>
            </select>
          </Field>
        </> : <>
          <Field label={tr('org.displayName')}>
            <input className="input" value={editForm.displayName}
                   onChange={(event) => setEditForm({ ...editForm, displayName: event.target.value })} />
          </Field>
          <Field label={tr('org.email')}>
            <input className="input" type="email" value={editForm.email}
                   onChange={(event) => setEditForm({ ...editForm, email: event.target.value })} />
          </Field>
          <Field label={tr('auth.password')} hint={tr('org.resetPasswordHint')}>
            <Button onClick={() => { setResetFor(editing); setNewPassword(''); setShowPassword(false); setEditing(null); }}>
              {tr('auth.password')}
            </Button>
          </Field>
        </>}
      </Modal>}

      {resetFor && <Modal title={`${tr('auth.password')} · ${resetFor.displayName || resetFor.email}`}
                          onClose={() => setResetFor(null)}
                          footer={<><Button onClick={() => setResetFor(null)} disabled={busy}>{tr('common.cancel')}</Button>
                            <Button kind="primary" onClick={resetPassword} disabled={busy}>
                              {busy ? tr('common.loading') : tr('common.save')}
                            </Button></>}>
        <Field label={tr('settings.newPassword')} hint={tr('org.resetPasswordHint')}>
          <div className="input-row">
            <input className="input" type={showPassword ? 'text' : 'password'} autoFocus value={newPassword}
                   onChange={(event) => setNewPassword(event.target.value)} />
            <Button size="sm" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? tr('common.hide') : tr('common.show')}
            </Button>
            <Button size="sm" icon="refresh" onClick={generatePassword}>{tr('org.generatePassword')}</Button>
          </div>
        </Field>
      </Modal>}

      {removing && <ConfirmDialog title={tr('org.removeMember')} confirmLabel={tr('common.remove')}
                                  busy={busy} onClose={() => setRemoving(null)} onConfirm={removeMember}>
        {removeCount > 0
          ? tr('org.removeMemberBody', { name: removing.displayName || removing.email, count: removeCount })
          : tr('org.removeMemberBodyZero', { name: removing.displayName || removing.email })}
        {removeCount > 0 && (
          <div style={{ marginTop: 10 }}>
            <p className="muted small">{tr('org.handoverFirst', { n: removeCount })}</p>
            {/* Removing the member leaves those items unowned, so offer the handover first. */}
            <Button size="sm" onClick={() => {
              const fromUserId = removing.userId;
              setRemoving(null);
              navigate(`/handovers?fromUserId=${fromUserId}`);
            }}>{tr('org.handoverNow')}</Button>
          </div>
        )}
      </ConfirmDialog>}
    </div>
  );
}

const OPERATION_ORDER = ['read', 'create', 'update', 'delete', 'approve', 'export'];

/** Business grouping of the 17 permission features, in reading order. */
const PERMISSION_GROUPS: Array<{ key: string; features: string[] }> = [
  { key: 'items', features: ['item', 'attachment', 'recurrence'] },
  { key: 'reminders', features: ['reminder', 'notification'] },
  { key: 'org', features: ['member', 'user', 'department', 'role', 'handover'] },
  { key: 'data', features: ['report', 'import', 'export', 'audit'] },
  { key: 'system', features: ['workspace', 'security', 'account'] }
];

/** Global accounts (FS-01). Membership lives on the members page; this one owns account state. */
export function UsersPage({ me }: { me: Me | null }) {
  const { tr, toast } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.users(), []);
  const { data: dict } = useDict();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [disableTarget, setDisableTarget] = useState<Row | null>(null);
  const [resetTarget, setResetTarget] = useState<Row | null>(null);
  const [password, setPassword] = useState('');
  const [itemsTarget, setItemsTarget] = useState<Row | null>(null);
  const [ownedItems, setOwnedItems] = useState<Row[]>([]);
  const [link, setLink] = useState<{ user: Row; url: string; expiresAt: string } | null>(null);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ((data ?? []) as Row[]).filter((row) => {
      if (status && String(row.status ?? '') !== status) return false;
      if (!needle) return true;
      return `${row.displayName ?? ''} ${row.email ?? ''}`.toLowerCase().includes(needle);
    });
  }, [data, query, status]);

  function generatePassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint32Array(14);
    crypto.getRandomValues(bytes);
    let value = '';
    bytes.forEach((byte) => { value += alphabet[byte % alphabet.length]; });
    setPassword(`${value}!Aa1`);
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(tr('org.copied'));
    } catch {
      toast(tr('org.copyFailed'), 'error');
    }
  }

  async function setAccountStatus(row: Row, next: 'ACTIVE' | 'DISABLED') {
    setBusy(true);
    try {
      await api.updateUser(Number(row.id), { status: next });
      toast(next === 'ACTIVE' ? tr('users.enabled') : tr('users.disabled'));
      setDisableTarget(null);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function unlock(row: Row) {
    try {
      await api.updateUser(Number(row.id), { unlock: true });
      toast(tr('users.unlocked'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  async function resetPassword() {
    if (!resetTarget) return;
    if (password.length < 12) { toast(tr('settings.passwordHint'), 'error'); return; }
    setBusy(true);
    try {
      await api.resetPassword(Number(resetTarget.id), { password });
      toast(tr('org.passwordReset'));
      setResetTarget(null);
      setPassword('');
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function openItems(row: Row) {
    setItemsTarget(row);
    setOwnedItems([]);
    try {
      setOwnedItems(await api.userItems(Number(row.id)));
    } catch {
      toast(tr('msg.loadFailed'), 'error');
    }
  }

  /** Issues a one-time link so the user can set a password without the admin knowing it. */
  async function createResetLink(row: Row) {
    try {
      const result = await api.resetLink(Number(row.id));
      const url = `${window.location.origin}/password/reset?token=${encodeURIComponent(String(result.token))}`;
      setLink({ user: row, url, expiresAt: String(result.expiresAt ?? '') });
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  return (
    <div>
      <PageHead title={tr('nav.users')} subtitle={tr('users.subtitle')}
                actions={<Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <input className="input grow" placeholder={tr('common.search')} value={query}
                 onChange={(event) => setQuery(event.target.value)} />
          <select className="select" value={status} aria-label={tr('common.status')}
                  onChange={(event) => setStatus(event.target.value)}>
            <option value="">{tr('common.all')} · {tr('common.status')}</option>
            <option value="ACTIVE">{tr('status.ACTIVE')}</option>
            <option value="DISABLED">{tr('common.disable')}</option>
            <option value="LOCKED">{tr('status.LOCKED')}</option>
            <option value="INVITED">{tr('status.INVITED')}</option>
          </select>
        </div>
        {loading && !data ? <Loading /> : <DataTable
          empty={tr('common.noData')}
          columns={[
            { key: 'displayName', label: tr('org.member'), render: (row) => (
              <div className="member-name">
                <strong>{row.displayName || row.email}
                  {me && Number(row.id) === me.userId && <span className="self-tag">{tr('org.self')}</span>}
                </strong>
                <span className="muted small">{row.email}</span>
              </div>
            ) },
            { key: 'roleName', label: tr('common.role'), render: (row) => row.roleName ?? '—' },
            { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
            { key: 'itemCount', label: tr('users.itemCount'), render: (row) => num(row.activeItemCount ?? row.itemCount) },
            { key: 'lastLoginAt', label: tr('users.lastLogin'), render: (row) => row.lastLoginAt ? dateTime(row.lastLoginAt) : '—' },
            { key: 'actions', label: tr('common.actions'), render: (row) => {
              const disabled = String(row.status) === 'DISABLED';
              const locked = String(row.status) === 'LOCKED';
              const self = !!me && Number(row.id) === me.userId;
              return (
                <span className="row-actions">
                  {!self && (
                    <Button size="sm" disabled={busy}
                            title={self ? tr('users.selfHint') : undefined}
                            onClick={() => (disabled ? setAccountStatus(row, 'ACTIVE') : setDisableTarget(row))}>
                      {disabled ? tr('common.enable') : tr('common.disable')}
                    </Button>
                  )}
                  {locked && <Button size="sm" onClick={() => unlock(row)}>{tr('common.unlock')}</Button>}
                  <Button size="sm" onClick={() => { setResetTarget(row); setPassword(''); }}>
                    {tr('auth.password')}
                  </Button>
                  <Button size="sm" onClick={() => createResetLink(row)}>{tr('users.resetLink')}</Button>
                  <Button size="sm" onClick={() => openItems(row)}>{tr('org.memberItems')}</Button>
                </span>
              );
            } }
          ]}
          rows={rows}
        />}
      </Card>

      {disableTarget && <ConfirmDialog title={tr('users.disableTitle')} busy={busy}
                                       confirmLabel={tr('common.disable')}
                                       onClose={() => setDisableTarget(null)}
                                       onConfirm={() => setAccountStatus(disableTarget, 'DISABLED')}>
        {tr('users.disableBody')}
      </ConfirmDialog>}

      {resetTarget && <Modal title={tr('auth.password')} onClose={() => setResetTarget(null)}
                             footer={<>
                               <Button onClick={() => setResetTarget(null)} disabled={busy}>{tr('common.cancel')}</Button>
                               <Button kind="primary" onClick={resetPassword} disabled={busy}>
                                 {busy ? tr('common.loading') : tr('common.save')}
                               </Button>
                             </>}>
        <div className="muted small" style={{ marginBottom: 8 }}>
          {resetTarget.displayName} · {resetTarget.email}
        </div>
        <Field label={`${tr('settings.newPassword')} *`} hint={tr('settings.passwordHint')}>
          <input className="input" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <div className="btn-row">
          <Button size="sm" onClick={generatePassword}>{tr('org.generatePassword')}</Button>
          <Button size="sm" disabled={!password} onClick={() => copy(password)}>{tr('org.copy')}</Button>
        </div>
        <p className="muted small">{tr('org.passwordHint')}</p>
      </Modal>}

      {link && <Modal title={tr('users.resetLinkTitle')} onClose={() => setLink(null)}
                      footer={<>
                        <Button onClick={() => copy(link.url)}>{tr('org.copy')}</Button>
                        <Button kind="primary" onClick={() => setLink(null)}>{tr('org.done')}</Button>
                      </>}>
        <p className="muted small">
          {tr('users.resetLinkBody', { name: String(link.user.displayName ?? link.user.email ?? '') })}
        </p>
        <input className="input" readOnly value={link.url}
               onFocus={(event) => event.currentTarget.select()} />
        <p className="muted small">{tr('users.resetLinkExpiry')}: {link.expiresAt}</p>
      </Modal>}

      {itemsTarget && <Modal title={`${tr('org.memberItems')} · ${itemsTarget.displayName ?? itemsTarget.email}`}
                             onClose={() => setItemsTarget(null)}>
        <DataTable columns={[
          { key: 'itemNo', label: tr('item.itemNo') },
          { key: 'title', label: tr('common.title') },
          { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
          { key: 'actionDeadline', label: tr('item.actionDeadline'), render: (row) => dateTime(row.actionDeadline) }
        ]} rows={ownedItems} empty={tr('common.noData')} />
      </Modal>}
    </div>
  );
}

export function RolesPage() {
  const { tr, toast } = useApp();
  const navigate = useNavigate();
  const { data: dict } = useDict();
  const { data, loading, error, reload } = useLoad(() => api.roles(), []);
  const roles = (data ?? []) as Row[];
  const permissions = (dict?.permissions ?? []) as Row[];

  const operations = useMemo(() => {
    const known = new Set(permissions.map((row) => String(row.operation)));
    const ordered = OPERATION_ORDER.filter((operation) => known.has(operation));
    const extra = [...known].filter((operation) => !OPERATION_ORDER.includes(operation)).sort();
    return [...ordered, ...extra];
  }, [permissions]);

  const featureGroups = useMemo(() => {
    const present = new Set(permissions.map((row) => String(row.feature)));
    const grouped = PERMISSION_GROUPS
      .map((group) => ({ ...group, features: group.features.filter((feature) => present.has(feature)) }))
      .filter((group) => group.features.length > 0);
    const known = new Set(PERMISSION_GROUPS.flatMap((group) => group.features));
    const rest = [...present].filter((feature) => !known.has(feature)).sort();
    return rest.length ? [...grouped, { key: 'other', features: rest }] : grouped;
  }, [permissions]);

  const [activeId, setActiveId] = useState<number | null>(null);
  const active = roles.find((role) => Number(role.id) === activeId) ?? roles[0] ?? null;
  const [pendingRole, setPendingRole] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ roleId: number | null; codes: Set<string>; exportAllowed: boolean }>({
    roleId: null, codes: new Set(), exportAllowed: false
  });
  const [query, setQuery] = useState('');
  const [onlyGranted, setOnlyGranted] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const activeKey = active ? Number(active.id) : null;
  useEffect(() => {
    if (!active) return;
    setDraft({
      roleId: Number(active.id),
      codes: new Set((active.permissions ?? []) as string[]),
      exportAllowed: Number(active.exportAllowed) === 1 || active.exportAllowed === true
    });
    setQuery('');
    setOnlyGranted(false);
    setCollapsed([]);
    // Reset the working copy whenever the selected role or the fetched data changes.
  }, [activeKey, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const original = useMemo(() => new Set(((active?.permissions ?? []) as string[])), [active]);
  const originalExport = active ? (Number(active.exportAllowed) === 1 || active.exportAllowed === true) : false;
  const readonly = active ? Number(active.isSystem) === 1 : true;

  const dirtyCount = useMemo(() => {
    if (!active) return 0;
    let count = 0;
    draft.codes.forEach((code) => { if (!original.has(code)) count += 1; });
    original.forEach((code) => { if (!draft.codes.has(code)) count += 1; });
    if (draft.exportAllowed !== originalExport) count += 1;
    return count;
  }, [active, draft, original, originalExport]);

  function toggleCode(code: string) {
    if (readonly) return;
    setDraft((current) => {
      const codes = new Set(current.codes);
      if (codes.has(code)) codes.delete(code); else codes.add(code);
      return { ...current, codes };
    });
  }

  function setFeatures(features: string[], on: boolean) {
    if (readonly) return;
    setDraft((current) => {
      const codes = new Set(current.codes);
      features.forEach((feature) => operations.forEach((operation) => {
        const code = `${feature}:${operation}`;
        if (on) codes.add(code); else codes.delete(code);
      }));
      return { ...current, codes };
    });
  }

  function setOperation(operation: string, on: boolean, features: string[]) {
    if (readonly) return;
    setDraft((current) => {
      const codes = new Set(current.codes);
      features.forEach((feature) => {
        const code = `${feature}:${operation}`;
        if (on) codes.add(code); else codes.delete(code);
      });
      return { ...current, codes };
    });
  }

  async function save() {
    if (!active || readonly) return;
    setSaving(true);
    try {
      const id = Number(active.id);
      await api.saveRolePermissions(id, [...draft.codes].sort());
      if (draft.exportAllowed !== originalExport) {
        await api.saveRoleExport(id, draft.exportAllowed);
      }
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    if (!active) return;
    setDraft({ roleId: Number(active.id), codes: new Set(original), exportAllowed: originalExport });
  }

  function chooseRole(id: number) {
    if (!active || Number(active.id) === id) return;
    if (dirtyCount > 0) { setPendingRole(id); return; }
    setActiveId(id);
  }

  const visibleGroups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return featureGroups.map((group) => ({
      ...group,
      features: group.features.filter((feature) => {
        const label = tr(`permission.feature.${feature}`, {});
        const matches = !needle || label.toLowerCase().includes(needle) || feature.includes(needle);
        if (!matches) return false;
        if (!onlyGranted) return true;
        return operations.some((operation) => draft.codes.has(`${feature}:${operation}`));
      })
    })).filter((group) => group.features.length > 0);
  }, [featureGroups, query, onlyGranted, operations, draft, tr]);

  const visibleFeatures = visibleGroups.flatMap((group) => group.features);

  return (
    <div>
      <PageHead title={tr('nav.roles')} subtitle={tr('org.permissions')} />
      <ErrorNote message={error} />
      {loading && !data ? <Loading /> : !active ? (
        <Card><div className="empty">{tr('org.selectRole')}</div></Card>
      ) : (
        <div className="roles-layout">
          <aside className="role-list" aria-label={tr('org.roleList')}>
            <div className="role-list-head">{tr('org.roleList')} · {roles.length}</div>
            {roles.map((role) => (
              <button key={role.id} type="button"
                      className={`role-item ${Number(role.id) === Number(active.id) ? 'active' : ''}`}
                      onClick={() => chooseRole(Number(role.id))}>
                <span className="role-item-name">
                  {role.name}
                  <span className={`tag ${Number(role.isSystem) === 1 ? 'system' : ''}`}>
                    {Number(role.isSystem) === 1 ? tr('org.systemRole') : tr('org.customRole')}
                  </span>
                </span>
                <span className="role-item-meta">{tr('org.roleMembers', { n: num(role.memberCount) })}</span>
              </button>
            ))}
          </aside>

          <section className="card role-panel">
            <div className="role-head">
              <div>
                <div className="role-title">
                  {active.name}
                  <span className={`tag ${readonly ? 'system' : ''}`}>
                    {readonly ? tr('org.systemRole') : tr('org.customRole')}
                  </span>
                </div>
                <div className="role-meta">
                  <span>{tr('org.roleKey')}: <code className="mono">{active.roleKey}</code></span>
                  <button type="button" className="link-btn"
                          onClick={() => navigate(`/members?roleId=${active.id}`)}>
                    {tr('org.roleMembers', { n: num(active.memberCount) })}
                  </button>
                  {active.dataScope && (
                    <span>{tr('common.dataScope')}: {tr(`org.scope.${active.dataScope}`, {})}</span>
                  )}
                </div>
              </div>
              {readonly ? (
                <span className="muted small role-head-note">{tr('org.systemRoleReadonly')}</span>
              ) : (
                <label className="checkbox-row" title={tr('org.exportHint')}>
                  <input type="checkbox" checked={draft.exportAllowed}
                         onChange={(event) => setDraft((current) =>
                           ({ ...current, exportAllowed: event.target.checked }))} />
                  {tr('org.exportAllowed')}
                </label>
              )}
            </div>

            <div className="perm-toolbar">
              <input className="input" placeholder={tr('org.searchPermission')} value={query}
                     onChange={(event) => setQuery(event.target.value)} />
              <label className="checkbox-row">
                <input type="checkbox" checked={onlyGranted}
                       onChange={(event) => setOnlyGranted(event.target.checked)} />
                {tr('org.onlyGranted')}
              </label>
              <span className="spacer" />
              <span className="muted small mono">{draft.codes.size} / {permissions.length}</span>
            </div>

            <div className={`perm-scroll ${readonly ? 'readonly' : ''}`}>
              <table className="perm-table">
                <thead>
                  <tr>
                    <th>{tr('org.feature')}</th>
                    {operations.map((operation) => {
                      const codes = visibleFeatures.map((feature) => `${feature}:${operation}`);
                      const allOn = codes.length > 0 && codes.every((code) => draft.codes.has(code));
                      const someOn = !allOn && codes.some((code) => draft.codes.has(code));
                      return (
                        <th key={operation}>
                          <div className="perm-th">
                            <span>{tr(`permission.operation.${operation}`, {})}</span>
                            <input type="checkbox" checked={allOn} disabled={readonly}
                                   aria-label={tr(`permission.operation.${operation}`, {})}
                                   ref={(element) => { if (element) element.indeterminate = someOn; }}
                                   onChange={(event) => setOperation(operation, event.target.checked, visibleFeatures)} />
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {visibleGroups.map((group) => (
                    <Fragment key={group.key}>
                      <tr className="perm-group-row">
                        <td colSpan={operations.length + 1}>
                          <div className="perm-group-cell">
                            <button type="button" className="perm-group-toggle"
                                    onClick={() => setCollapsed((current) => current.includes(group.key)
                                      ? current.filter((entry) => entry !== group.key)
                                      : [...current, group.key])}>
                              <span className={collapsed.includes(group.key) ? '' : 'open'}>
                                <Icon name="chevron" size={12} />
                              </span>
                              {tr(`permission.group.${group.key}`, {})}
                            </button>
                            {!readonly && (
                              <button type="button" className="perm-group-clear"
                                      onClick={() => setFeatures(group.features, false)}>
                                {tr('org.clearGroup')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {!collapsed.includes(group.key) && group.features.map((feature) => {
                        const codes = operations.map((operation) => `${feature}:${operation}`);
                        const granted = codes.filter((code) => draft.codes.has(code)).length;
                        const allOn = granted === codes.length && codes.length > 0;
                        const someOn = granted > 0 && !allOn;
                        return (
                          <tr key={feature}>
                            <td>
                              <div className="perm-feature">
                                <input type="checkbox" checked={allOn} disabled={readonly}
                                       aria-label={tr(`permission.feature.${feature}`, {})}
                                       ref={(element) => { if (element) element.indeterminate = someOn; }}
                                       onChange={(event) => setFeatures([feature], event.target.checked)} />
                                <strong>{tr(`permission.feature.${feature}`, {})}</strong>
                                <span className="perm-count">{granted}/{codes.length}</span>
                              </div>
                            </td>
                            {operations.map((operation) => {
                              const code = `${feature}:${operation}`;
                              return (
                                <td className="perm-cell" key={code}>
                                  <label className="perm-hit">
                                    <input type="checkbox" checked={draft.codes.has(code)} disabled={readonly}
                                           onChange={() => toggleCode(code)} aria-label={code} />
                                  </label>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {!readonly && dirtyCount > 0 && (
              <div className="save-bar">
                <span className="muted small">{tr('org.dirtyCount', { n: dirtyCount })}</span>
                <div className="btn-row">
                  <Button onClick={discard} disabled={saving}>{tr('org.discard')}</Button>
                  <Button kind="primary" onClick={save} disabled={saving}>
                    {saving ? tr('common.loading') : tr('common.save')}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {pendingRole !== null && (
        <ConfirmDialog title={tr('org.discardChangesTitle')} confirmLabel={tr('org.discard')}
                       onClose={() => setPendingRole(null)}
                       onConfirm={() => { setActiveId(pendingRole); setPendingRole(null); }}>
          {tr('org.discardChangesBody')}
        </ConfirmDialog>
      )}
    </div>
  );
}

export function HandoversPage() {
  const { tr, toast } = useApp();
  const { data: dict } = useDict();
  const [search] = useSearchParams();
  const presetFrom = search.get('fromUserId') ?? '';
  const { data, loading, error, reload } = useLoad(() => api.handovers(), []);
  const [show, setShow] = useState(Boolean(presetFrom));
  const [form, setForm] = useState({ fromUserId: presetFrom, toUserId: '', reason: '' });
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmHandover, setConfirmHandover] = useState(false);
  const [showItems, setShowItems] = useState(true);
  const [detail, setDetail] = useState<number | null>(null);
  const { data: detailRows } = useLoad(() => detail ? api.handoverItems(detail) : Promise.resolve([]), [detail]);
  const { data: ownedItems, loading: ownedLoading } = useLoad(
    () => form.fromUserId ? api.userItems(Number(form.fromUserId)) : Promise.resolve([] as Row[]),
    [form.fromUserId]);
  const users = (dict?.users ?? []) as Row[];
  const candidates = (ownedItems ?? []) as Row[];

  function requestHandover() {
    if (!form.fromUserId || !form.toUserId || !form.reason.trim() || selectedIds.length === 0) {
      toast(tr('msg.required'), 'error');
      return;
    }
    setConfirmHandover(true);
  }

  async function create() {
    try {
      await api.createHandover({
        fromUserId: form.fromUserId, toUserId: form.toUserId,
        reason: form.reason.trim(), itemIds: selectedIds
      });
      toast(tr('msg.created'));
      setShow(false);
      setSelectedIds([]);
      setConfirmHandover(false);
      reload();
    } catch (failure) { toast(errorText(failure, tr), 'error'); }
  }

  function toggleItem(id: number) {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }

  return (
    <div>
      <PageHead title={tr('nav.handovers')} subtitle={tr('org.handoverHint')}
                actions={<Button kind="primary" icon="plus" onClick={() => setShow(true)}>{tr('common.create')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'fromName', label: tr('org.handoverFrom'), render: (row) => row.fromName ?? row.fromUserId },
            { key: 'toName', label: tr('org.handoverTo'), render: (row) => row.toName ?? row.toUserId },
            { key: 'itemCount', label: tr('org.handoverItems'), render: (row) => num(row.itemCount) },
            { key: 'reason', label: tr('common.reason'), render: (row) => row.reason ?? '—' },
            { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) },
            { key: 'actions', label: tr('common.actions'), render: (row) =>
              <Button size="sm" onClick={() => setDetail(Number(row.id))}>{tr('common.view')}</Button> }
          ]}
          rows={data ?? []}
        />}
      </Card>

      {show && <Modal title={tr('org.handoverCreate')} onClose={() => setShow(false)}
                      footer={<><Button onClick={() => setShow(false)}>{tr('common.cancel')}</Button>
                        <Button kind="primary" onClick={requestHandover}>{tr('common.save')}</Button></>}>
        <Field label={tr('org.handoverFrom')}><select className="select" value={form.fromUserId}
          onChange={(e) => { setForm({ ...form, fromUserId: e.target.value }); setSelectedIds([]); }}>
          <option value="">—</option>{users.map((row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
        </select></Field>
        <Field label={tr('org.handoverTo')}><select className="select" value={form.toUserId}
          onChange={(e) => setForm({ ...form, toUserId: e.target.value })}>
          <option value="">—</option>{users.map((row) => <option key={row.id} value={row.id}>{row.displayName}</option>)}
        </select></Field>
        <Field label={`${tr('org.selectItems')} · ${tr('org.impactCount', { n: selectedIds.length })}`}
               hint={tr('org.impactHint')}>
          <div className="btn-row" style={{ marginBottom: 8 }}>
            <Button size="sm" onClick={() => setShowItems(!showItems)}>
              {showItems ? tr('org.collapseItems') : tr('org.expandItems')}
            </Button>
            {candidates.length > 1 && (
              <Button size="sm" onClick={() => setSelectedIds(selectedIds.length === candidates.length
                ? [] : candidates.map((row) => Number(row.id)))}>
                {selectedIds.length === candidates.length ? tr('common.clearSelection') : tr('common.selectAll')}
              </Button>
            )}
          </div>
          {showItems && <div className="pick-list">
            {ownedLoading && <Loading />}
            {!ownedLoading && candidates.length === 0 && <span className="muted small">{tr('org.noItems')}</span>}
            {candidates.map((row) => (
              <label className="checkbox-row" key={row.id}>
                <input type="checkbox" checked={selectedIds.includes(Number(row.id))}
                       onChange={() => toggleItem(Number(row.id))} />
                <span className="mono">{row.itemNo ?? row.id}</span> {row.title}
                <span className="muted small"> · {tr(`status.${row.status}`)}
                  {row.actionDeadline || row.expiryDate
                    ? ` · ${tr('item.actionDeadline')} ${dateOnly(row.actionDeadline ?? row.expiryDate)}` : ''}
                  {row.daysLeft !== null && row.daysLeft !== undefined
                    ? ` · ${num(row.daysLeft)}d` : ''}
                </span>
              </label>
            ))}
          </div>}
        </Field>
        <Field label={`${tr('common.reason')} *`}><textarea className="textarea" value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
      </Modal>}

      {confirmHandover && <ConfirmDialog title={tr('org.handoverConfirmTitle')}
                                         confirmLabel={tr('common.save')}
                                         onClose={() => setConfirmHandover(false)} onConfirm={create}>
        {tr('org.handoverConfirmBody', {
          n: selectedIds.length,
          from: users.find((row) => String(row.id) === String(form.fromUserId))?.displayName ?? form.fromUserId,
          to: users.find((row) => String(row.id) === String(form.toUserId))?.displayName ?? form.toUserId
        })}
      </ConfirmDialog>}

      {detail !== null && <Modal title={tr('org.handoverItems')} onClose={() => setDetail(null)}>
        <DataTable columns={[
          { key: 'itemNo', label: tr('item.itemNo') },
          { key: 'title', label: tr('common.title') },
          { key: 'beforeOwnerId', label: tr('org.handoverFrom'), render: (row) =>
            users.find((u) => String(u.id) === String(row.beforeOwnerId))?.displayName ?? row.beforeOwnerId ?? '—' },
          { key: 'afterOwnerId', label: tr('org.handoverTo'), render: (row) =>
            users.find((u) => String(u.id) === String(row.afterOwnerId))?.displayName ?? row.afterOwnerId ?? '—' }
        ]} rows={detailRows ?? []} />
      </Modal>}
    </div>
  );
}

export function AuditLogsPage() {
  const { tr } = useApp();
  const { data: dict } = useDict();
  const [filters, setFilters] = useState({ query: '', targetType: '', actorUserId: '', from: '', to: '' });
  const { data, loading, error, reload } = useLoad(
    () => api.auditLogs({
      ...filters,
      from: filters.from ? filters.from.replace('T', ' ') : '',
      to: filters.to ? filters.to.replace('T', ' ') : '',
      size: 100
    }), [JSON.stringify(filters)]);

  function set(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <div>
      <PageHead title={tr('nav.auditLogs')} actions={<Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        <div className="toolbar">
          <input className="input grow" placeholder={tr('common.search')} value={filters.query}
                 onChange={(event) => set('query', event.target.value)} />
          <select className="select" value={filters.actorUserId} onChange={(event) => set('actorUserId', event.target.value)}>
            <option value="">{tr('org.auditActor')}</option>
            {(dict?.users ?? []).map((row: Row) => (
              <option key={row.id} value={row.id}>{row.displayName}</option>
            ))}
          </select>
          <select className="select" value={filters.targetType} onChange={(event) => set('targetType', event.target.value)}>
            <option value="">{tr('org.auditTargetType')}</option>
            {['ITEM', 'USER', 'DEPARTMENT', 'MEMBER', 'ROLE', 'CATEGORY', 'TAG', 'LOCATION', 'CONTACT',
              'EXTENSION', 'HANDOVER', 'IMPORT', 'EXPORT', 'SETTINGS'].map((value) => (
              <option key={value} value={value}>{tr(`auditTarget.${value}`)}</option>
            ))}
          </select>
          <input className="input" type="datetime-local" value={filters.from}
                 onChange={(event) => set('from', event.target.value)} aria-label={tr('org.auditFrom')} />
          <input className="input" type="datetime-local" value={filters.to}
                 onChange={(event) => set('to', event.target.value)} aria-label={tr('org.auditTo')} />
        </div>
        {loading && !data ? <Loading /> : <DataTable
          columns={[
            { key: 'action', label: tr('org.auditAction'), render: (row) => row.action },
            { key: 'actorNameSnapshot', label: tr('org.auditActor'), render: (row) => row.actorNameSnapshot },
            { key: 'targetType', label: tr('common.type'), render: (row) => row.targetType ?? '—' },
            { key: 'targetId', label: tr('org.auditTarget'), render: (row) => row.targetId ?? '—' },
            { key: 'detail', label: tr('org.auditDetail'), render: (row) => {
              const text = row.detailJson ? String(row.detailJson) : '';
              return text ? <span title={text}>{text.length > 120 ? `${text.substring(0, 120)}…` : text}</span> : '—';
            } },
            { key: 'createdAt', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt) }
          ]}
          rows={data ?? []}
        />}
        {(data?.length ?? 0) >= 100 && <div className="calendar-note">{tr('common.listTruncated', { n: 100 })}</div>}
      </Card>
    </div>
  );
}

function completionRate(row: Row): string {
  const completed = Number(row.completed ?? 0);
  const onTime = Number(row.completedOnTime ?? 0);
  if (completed === 0) return '—';
  return `${Math.round((onTime / completed) * 100)}%`;
}

export function ReportsPage() {
  const { tr } = useApp();
  const [period, setPeriod] = useState('MONTH');
  const { data, loading, error, reload } = useLoad(() => api.reportOverview(period), [period]);
  const departments: Row[] = data?.departments ?? [];
  const categories: Row[] = data?.categories ?? [];
  const owners: Row[] = data?.owners ?? [];

  return (
    <div>
      <PageHead title={tr('report.title')} subtitle={tr('nav.reports')}
                actions={<>
                  <select className="select" value={period} onChange={(event) => setPeriod(event.target.value)}>
                    <option value="MONTH">{tr('report.thisMonth')}</option>
                    <option value="QUARTER">{tr('report.thisQuarter')}</option>
                    <option value="YEAR">{tr('report.thisYear')}</option>
                  </select>
                  <Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>
                </>} />
      <ErrorNote message={error} />
      {loading && !data ? <Loading /> : <>
        <Card title={tr('report.byDepartment')}>
          <DataTable
            columns={[
              { key: 'name', label: tr('common.department'), render: (row) => row.name },
              { key: 'total', label: tr('report.total'), render: (row) => num(row.total) },
              { key: 'completed', label: tr('report.completed'), render: (row) => num(row.completed) },
              { key: 'completedOnTime', label: tr('report.completedOnTime'), render: (row) => num(row.completedOnTime) },
              { key: 'completedLate', label: tr('report.completedLate'), render: (row) => num(row.completedLate) },
              { key: 'overdue', label: tr('report.overdue'), render: (row) => num(row.overdue) },
              { key: 'inProgress', label: tr('report.inProgress'), render: (row) => num(row.inProgress) },
              { key: 'unassigned', label: tr('dashboard.unassigned'), render: (row) => num(row.unassigned) },
              { key: 'rate', label: tr('report.completionRate'), render: (row) => completionRate(row) }
            ]}
            rows={departments}
          />
        </Card>
        <div className="grid-2">
          <Card title={tr('report.byCategory')}>
            <DataTable
              columns={[
                { key: 'name', label: tr('item.category'), render: (row) => row.name },
                { key: 'total', label: tr('report.total'), render: (row) => num(row.total) },
                { key: 'completed', label: tr('report.completed'), render: (row) => num(row.completed) },
                { key: 'overdue', label: tr('report.overdue'), render: (row) => num(row.overdue) }
              ]}
              rows={categories}
            />
          </Card>
          <Card title={tr('report.byOwner')}>
            <DataTable
              columns={[
                { key: 'name', label: tr('common.owner'), render: (row) => row.name },
                { key: 'total', label: tr('report.total'), render: (row) => num(row.total) },
                { key: 'completed', label: tr('report.completed'), render: (row) => num(row.completed) },
                { key: 'overdue', label: tr('report.overdue'), render: (row) => num(row.overdue) }
              ]}
              rows={owners}
            />
          </Card>
        </div>
      </>}
    </div>
  );
}

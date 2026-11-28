import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Me, type Row } from '../api';
import { Button, Card, ErrorNote, Field, Loading, PageHead, useLoad } from '../components/ui';
import { useApp } from '../store';
import { errorText } from '../utils';

export function WorkspaceSettingsPage() {
  const { tr, toast } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.workspace(), []);
  const [form, setForm] = useState<Row>({});

  useEffect(() => {
    if (data) setForm({ ...data });
  }, [data]);

  async function save() {
    try {
      await api.updateWorkspace(form);
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  if (loading && !data) return <Loading />;
  return (
    <div>
      <PageHead title={tr('nav.settings')} subtitle={tr('settings.timezone')} />
      <ErrorNote message={error} />
      <Card>
        <div className="form-grid">
          <Field label={tr('settings.name')}><input className="input" value={form.name ?? ''}
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={tr('settings.timezone')}><input className="input" value={form.timezone ?? ''}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })} /></Field>
          <Field label={tr('settings.locale')}><select className="select" value={form.locale ?? 'en'}
            onChange={(e) => setForm({ ...form, locale: e.target.value })}>
            <option value="en">English</option><option value="zh-CN">简体中文</option>
          </select></Field>
          <Field label={tr('settings.dateFormat')}><select className="select" value={form.dateFormat ?? 'YYYY-MM-DD'}
            onChange={(e) => setForm({ ...form, dateFormat: e.target.value })}>
            <option>YYYY-MM-DD</option><option>MM/DD/YYYY</option><option>DD/MM/YYYY</option>
          </select></Field>
          <Field label={tr('settings.weekStart')}><select className="select" value={form.weekStart ?? 'MONDAY'}
            onChange={(e) => setForm({ ...form, weekStart: e.target.value })}>
            <option value="MONDAY">MONDAY</option><option value="SUNDAY">SUNDAY</option>
          </select></Field>
          <Field label={tr('settings.mode')}><select className="select" value={form.mode ?? 'MULTI_DEPT'}
            onChange={(e) => setForm({ ...form, mode: e.target.value })}>
            <option value="MULTI_DEPT">{tr('settings.modeMulti')}</option>
            <option value="SINGLE_DEPT">{tr('settings.modeSingle')}</option>
          </select></Field>
        </div>
        <div className="muted small" style={{ marginBottom: 12 }}>
          {tr('settings.timezoneHint')}
        </div>
        <Button kind="primary" onClick={save}>{tr('common.save')}</Button>
      </Card>
    </div>
  );
}

export function SecuritySettingsPage() {
  const { tr, toast } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.security(), []);
  const [form, setForm] = useState<Row>({});

  useEffect(() => { if (data) setForm({ ...data }); }, [data]);

  async function save() {
    try {
      // CSRF stays on for every workspace; the server rejects a disabled flag too.
      await api.updateSecurity({ ...form, csrfEnabled: true });
      toast(tr('msg.saved'));
      reload();
    } catch (failure) { toast(errorText(failure, tr), 'error'); }
  }

  if (loading && !data) return <Loading />;
  const numeric = ['passwordMinLength', 'sessionIdleMinutes', 'maxFailedLogins', 'lockMinutes', 'rateLimitPerMinute'];
  return (
    <div>
      <PageHead title={tr('nav.security')} subtitle={tr('settings.security')} />
      <ErrorNote message={error} />
      <Card>
        <div className="form-grid">
          {numeric.map((key) => (
            <Field key={key} label={tr(`settings.${key}`) === `settings.${key}` ? key : tr(`settings.${key}`)}>
              <input className="input" type="number" value={form[key] ?? ''}
                     onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} />
            </Field>
          ))}
          <Field label={tr('settings.csrfEnabled')} hint={tr('settings.csrfLocked')}>
            <select className="select" value="true" disabled>
              <option value="true">{tr('common.yes')}</option>
            </select>
          </Field>
          <Field label={tr('settings.swaggerEnabled')}><select className="select" value={String(form.swaggerEnabled ?? false)}
            onChange={(e) => setForm({ ...form, swaggerEnabled: e.target.value === 'true' })}>
            <option value="true">{tr('common.yes')}</option><option value="false">{tr('common.no')}</option>
          </select></Field>
        </div>
        <h4 style={{ margin: '18px 0 10px' }}>{tr('settings.channels')}</h4>
        <div className="form-grid">
          <Field label={tr('settings.smtpEnabled')}>
            <select className="select" value={String(form.smtpEnabled ?? false)}
                    onChange={(e) => setForm({ ...form, smtpEnabled: e.target.value === 'true' })}>
              <option value="true">{tr('common.yes')}</option>
              <option value="false">{tr('common.no')}</option>
            </select>
          </Field>
          <Field label={tr('settings.smtpHost')}>
            <input className="input" value={form.smtpHost ?? ''}
                   onChange={(e) => setForm({ ...form, smtpHost: e.target.value })} />
          </Field>
          <Field label={tr('settings.smtpPort')}>
            <input className="input" type="number" value={form.smtpPort ?? ''}
                   onChange={(e) => setForm({ ...form, smtpPort: Number(e.target.value) })} />
          </Field>
          <Field label={tr('settings.smtpUser')}>
            <input className="input" value={form.smtpUser ?? ''}
                   onChange={(e) => setForm({ ...form, smtpUser: e.target.value })} />
          </Field>
          <Field label={tr('settings.smtpFrom')}>
            <input className="input" value={form.smtpFrom ?? ''}
                   onChange={(e) => setForm({ ...form, smtpFrom: e.target.value })} />
          </Field>
          <Field label={tr('settings.webhookEnabled')}>
            <select className="select" value={String(form.webhookEnabled ?? false)}
                    onChange={(e) => setForm({ ...form, webhookEnabled: e.target.value === 'true' })}>
              <option value="true">{tr('common.yes')}</option>
              <option value="false">{tr('common.no')}</option>
            </select>
          </Field>
          <div className="span-2">
            <Field label={tr('settings.webhookUrl')}>
              <input className="input" value={form.webhookUrl ?? ''}
                     onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })} />
            </Field>
          </div>
        </div>
        <p className="muted small">{tr('settings.channelHint')}</p>
        <Button kind="primary" onClick={save}>{tr('common.save')}</Button>
      </Card>
    </div>
  );
}

export function AccountPage({ me }: { me: Me | null }) {
  const { tr, toast, lang, setLang } = useApp();
  const { data, loading, error, reload } = useLoad(() => api.account(), []);
  const [form, setForm] = useState<Row>({});
  const [passwords, setPasswords] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });

  useEffect(() => { if (data) setForm({ ...data }); }, [data]);

  async function save() {
    try {
      await api.updateAccount({ displayName: form.displayName, locale: form.locale, timezone: form.timezone });
      toast(tr('msg.saved'));
      reload();
    } catch { toast(tr('msg.failed'), 'error'); }
  }

  async function changePassword() {
    if (passwords.newPassword.length < 12) {
      toast(tr('settings.passwordHint'), 'error');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast(tr('settings.passwordMismatch'), 'error');
      return;
    }
    try {
      await api.changePassword({ oldPassword: passwords.oldPassword, newPassword: passwords.newPassword });
      toast(tr('msg.saved'));
      setPasswords({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  if (loading && !data) return <Loading />;
  return (
    <div>
      <PageHead title={tr('nav.myAccount')} subtitle={tr('settings.account')} />
      <ErrorNote message={error} />
      {/* Mobile tab "Me" lands here, so the personal shortcuts live on this page. */}
      <Card title={tr('account.shortcuts')}>
        <div className="btn-row">
          <Link to="/my-work"><Button icon="work">{tr('nav.myWork')}</Button></Link>
          <Link to="/notifications"><Button icon="bell">{tr('nav.notifications')}</Button></Link>
          <Link to="/items/new"><Button icon="plus">{tr('item.new')}</Button></Link>
        </div>
      </Card>
      <div className="grid-2">
        <Card title={tr('settings.account')}>
          <Field label={tr('org.displayName')}><input className="input" value={form.displayName ?? ''}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></Field>
          <Field label={tr('org.email')}><input className="input" value={form.email ?? ''} disabled /></Field>
          <Field label={tr('settings.locale')}><select className="select" value={form.locale ?? lang}
            onChange={(e) => {
              setForm({ ...form, locale: e.target.value });
              setLang(e.target.value as 'en' | 'zh-CN');
            }}>
            <option value="en">English</option><option value="zh-CN">简体中文</option>
          </select></Field>
          <Field label={tr('settings.timezone')}><input className="input" value={form.timezone ?? ''}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })} /></Field>
          <div className="kv-row"><span>{tr('common.role')}</span><span>{me?.roleKey ?? '—'}</span></div>
          <Button kind="primary" onClick={save}>{tr('common.save')}</Button>
        </Card>
        <Card title={tr('settings.changePassword')}>
          <Field label={tr('settings.oldPassword')}><input className="input" type="password"
            autoComplete="current-password"
            value={passwords.oldPassword} onChange={(e) => setPasswords({ ...passwords, oldPassword: e.target.value })} /></Field>
          <Field label={tr('settings.newPassword')} hint={tr('settings.passwordHint')}>
            <input className="input" type="password" autoComplete="new-password"
                   value={passwords.newPassword}
                   onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} /></Field>
          <Field label={tr('settings.confirmPassword')}>
            <input className="input" type="password" autoComplete="new-password"
                   value={passwords.confirmPassword}
                   onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })} /></Field>
          <Button kind="primary" onClick={changePassword}>{tr('settings.changePassword')}</Button>
        </Card>
      </div>
    </div>
  );
}

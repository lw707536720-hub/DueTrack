import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../store';
import { errorText } from '../utils';
import { Button, Icon } from '../components/ui';

/** Shared shell so both recovery pages look like the login screen. */
function RecoveryShell({ title, children }: { title: string; children: React.ReactNode }) {
  const { tr } = useApp();
  return (
    <div className="login-wrap">
      <section className="login-hero">
        <div className="brand" style={{ border: 0, padding: 0 }}>
          <span className="brand-mark">D</span><span className="brand-name">DueTrack</span>
        </div>
        <h1>{tr('app.tagline')}</h1>
        <p className="muted">{tr('auth.subtitle')}</p>
      </section>
      <section className="login-panel">
        <h2>{title}</h2>
        {children}
        <p className="muted small" style={{ marginTop: 14 }}>
          <Link to="/login">{tr('auth.backToSignIn')}</Link>
        </p>
      </section>
    </div>
  );
}

/**
 * Public reset page. The administrator issues the one-time link from user management; the token
 * is single use, expires after 60 minutes and is invalidated as soon as it is redeemed.
 */
export function ResetPasswordPage() {
  const { tr } = useApp();
  const [search] = useSearchParams();
  const [token, setToken] = useState(search.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 12) {
      setError(tr('auth.passwordTooShort'));
      return;
    }
    if (password !== confirm) {
      setError(tr('settings.passwordMismatch'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.publicResetPassword(token.trim(), password);
      setDone(true);
    } catch (failure) {
      setError(errorText(failure, tr));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <RecoveryShell title={tr('auth.resetDone')}>
        <p className="muted">{tr('auth.resetDoneHint')}</p>
        <Button kind="primary" onClick={() => { window.location.href = '/login'; }}>
          {tr('auth.backToSignIn')}
        </Button>
      </RecoveryShell>
    );
  }

  return (
    <RecoveryShell title={tr('auth.resetTitle')}>
      <form className="login-form" onSubmit={submit}>
        <label className="field">
          <span>{tr('auth.resetToken')}</span>
          <input className="input" value={token} onChange={(event) => setToken(event.target.value)}
                 autoComplete="one-time-code" required />
        </label>
        <label className="field">
          <span>{tr('auth.newPassword')}</span>
          <input className="input" type="password" value={password}
                 onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required />
        </label>
        <label className="field">
          <span>{tr('settings.confirmPassword')}</span>
          <input className="input" type="password" value={confirm}
                 onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" required />
        </label>
        {error && <div className="error">{error}</div>}
        <Button type="submit" kind="primary" disabled={busy} icon="shield">
          {busy ? tr('common.loading') : tr('auth.resetSubmit')}
        </Button>
      </form>
      <p className="muted small">{tr('settings.passwordHint')}</p>
    </RecoveryShell>
  );
}

/** Explains how to obtain a reset link; there is no mail delivery in the current build. */
export function ForgotPasswordPage() {
  const { tr } = useApp();
  return (
    <RecoveryShell title={tr('auth.forgotTitle')}>
      <ol className="recovery-steps">
        <li><Icon name="users" size={14} />{tr('auth.forgotStep1')}</li>
        <li><Icon name="shield" size={14} />{tr('auth.forgotStep2')}</li>
        <li><Icon name="logout" size={14} />{tr('auth.forgotStep3')}</li>
      </ol>
      <p className="muted small">{tr('auth.forgotHint')}</p>
      <Link to="/password/reset">
        <Button kind="primary" icon="shield">{tr('auth.haveToken')}</Button>
      </Link>
    </RecoveryShell>
  );
}

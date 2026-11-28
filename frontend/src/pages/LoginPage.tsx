import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { login, type Me } from '../api';
import { errorText } from '../utils';
import { useApp } from '../store';
import { Button, Icon } from '../components/ui';
import type { Theme } from '../i18n';

const themeOrder: Theme[] = ['light', 'dark', 'system'];

/**
 * The sign-in form is pre-filled with the bootstrap administrator so a fresh install can be
 * opened without reading the docs. VITE_DEFAULT_LOGIN_EMAIL / VITE_DEFAULT_LOGIN_PASSWORD
 * override the values per deployment; production should keep them empty.
 */
const env = ((import.meta as unknown as { env?: Record<string, string> }).env) ?? {};
const DEFAULT_EMAIL = env.VITE_DEFAULT_LOGIN_EMAIL ?? 'admin@duetrack.local';
const DEFAULT_PASSWORD = env.VITE_DEFAULT_LOGIN_PASSWORD ?? 'Admin@12345';

export default function LoginPage({ onLogin }: { onLogin: (me: Me) => void }) {
  const { lang, theme, setLang, setTheme, tr } = useApp();
  const [email, setEmail] = useState(DEFAULT_EMAIL);
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await login(email.trim(), password));
    } catch (failure) {
      setError(errorText(failure, tr));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <section className="login-hero">
        <div className="brand" style={{ border: 0, padding: 0 }}>
          <span className="brand-mark">D</span><span className="brand-name">DueTrack</span>
        </div>
        <h1>{tr('app.tagline')}</h1>
        <p className="muted">{tr('auth.subtitle')}</p>
        <ul>
          <li><Icon name="check" />{tr('auth.point1')}</li>
          <li><Icon name="bell" />{tr('auth.point2')}</li>
          <li><Icon name="shield" />{tr('auth.point3')}</li>
        </ul>
      </section>

      <section className="login-panel">
        <div className="login-header">
          <div className="login-brand mobile-only">
            <span className="brand-mark">D</span><span className="brand-name">DueTrack</span>
          </div>
          <div className="login-top">
            <button className="lang-btn" onClick={() => setLang(lang === 'en' ? 'zh-CN' : 'en')}
                    aria-label={tr('common.language')} title={tr('common.language')}>
              {lang === 'en' ? 'EN' : '中'}
            </button>
            <button className="icon-btn"
                    onClick={() => setTheme(themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length])}
                    aria-label={`${tr('common.theme')}: ${tr(`common.${theme}`)}`}
                    title={`${tr('common.theme')}: ${tr(`common.${theme}`)}`}>
              <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'monitor'} />
            </button>
          </div>
        </div>

        <h2>{tr('auth.signIn')}</h2>
        <form className="login-form" onSubmit={submit}>
          <label className="field">
            <span>{tr('auth.email')}</span>
            <input className="input" type="email" autoComplete="username" value={email}
                   onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="field">
            <span>{tr('auth.password')}</span>
            <input className="input" type="password" autoComplete="current-password" value={password}
                   onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <div className="error">{error}</div>}
          <Button type="submit" kind="primary" disabled={busy} icon="logout">
            {busy ? tr('common.loading') : tr('auth.signIn')}
          </Button>
          <p className="muted small" style={{ marginTop: 10 }}>
            <Link to="/password/forgot">{tr('auth.forgotLink')}</Link>
          </p>
        </form>
      </section>
    </div>
  );
}

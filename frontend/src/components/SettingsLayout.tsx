import { NavLink, Outlet, useOutletContext } from 'react-router-dom';
import type { Me } from '../api';
import type { Lang } from '../i18n';
import { useApp } from '../store';
import { can } from '../utils';
import { Icon } from './ui';

type SettingsItem = { to: string; key: string; icon: string; perm?: string };

const items: SettingsItem[] = [
  { to: '/account', key: 'nav.account', icon: 'account' },
  { to: '/settings', key: 'nav.settings', icon: 'settings', perm: 'workspace:read' },
  { to: '/security', key: 'nav.security', icon: 'shield', perm: 'security:read' },
  { to: '/mail-settings', key: 'nav.mailSettings', icon: 'globe', perm: 'security:read' },
  { to: '/mail-templates', key: 'nav.mailTemplates', icon: 'file', perm: 'security:read' }
];

/** Quiet rail that keeps every configuration screen in one familiar place. */
export default function SettingsLayout() {
  const { tr } = useApp();
  const context = useOutletContext<{ me: Me; lang: Lang }>();
  const visible = items.filter((item) => !item.perm || can(context.me, item.perm));

  return (
    <div className="settings-shell">
      <aside className="settings-rail" aria-label={tr('nav.settingsGroup')}>
        <div className="settings-rail-title">{tr('nav.settingsGroup')}</div>
        <nav className="settings-rail-list">
          {visible.map((item) => (
            <NavLink key={item.to} to={item.to} end
                     className={({ isActive }) => `settings-rail-item ${isActive ? 'active' : ''}`}>
              <span className="icon"><Icon name={item.icon} size={15} /></span>
              <span>{tr(item.key)}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="settings-pane"><Outlet context={context} /></div>
    </div>
  );
}

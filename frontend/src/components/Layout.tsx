import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, type Me, type Row } from '../api';
import { useApp } from '../store';
import type { Theme } from '../i18n';
import { bottomNav as bottom, navTree as tree } from '../navigation';
import { Icon } from './ui';
import CommandPalette from './CommandPalette';
import { can, dateTime, errorText, notificationText } from '../utils';

/** A group owns a page when the path matches a leaf outright or as a nested route. */
function ownsPath(leafPath: string, pathname: string): boolean {
  if (pathname === leafPath) return true;
  return leafPath !== '/' && pathname.startsWith(leafPath + '/');
}

const themeOrder: Theme[] = ['light', 'dark', 'system'];

export default function Layout({ me, onLogout, onWorkspaceSwitched }: {
  me: Me;
  onLogout: () => void;
  onWorkspaceSwitched: (next: Me) => void;
}) {
  const { lang, theme, setLang, setTheme, tr, toasts, toast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Row[]>([]);
  const [switching, setSwitching] = useState(false);
  const [routing, setRouting] = useState(false);
  // A short top bar makes navigation feel instant even when the next page loads slowly.
  useEffect(() => {
    setRouting(true);
    const timer = window.setTimeout(() => setRouting(false), 450);
    return () => window.clearTimeout(timer);
  }, [location.key]);

  useEffect(() => {
    let active = true;
    api.workspaces()
      .then((rows) => { if (active) setWorkspaces(rows ?? []); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [me.workspaceId]);

  async function switchWorkspace(id: number) {
    if (!id || id === Number(me.workspaceId)) return;
    setSwitching(true);
    try {
      const next = await api.switchWorkspace(id);
      onWorkspaceSwitched(next);
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    } finally {
      setSwitching(false);
    }
  }

  /** Only pages this role can actually open are rendered. */
  const visibleTree = useMemo(() => tree
    .map((group) => ({ ...group, children: group.children.filter((leaf) => !leaf.perm || can(me, leaf.perm)) }))
    .filter((group) => group.children.length > 0), [me]);
  // Accordion mode: the group owning the current page is the only one expanded.
  const activeGroup = useMemo(() => {
    const current = visibleTree.find((group) => group.children.some((leaf) => ownsPath(leaf.to, location.pathname)));
    return current ? 'g:' + current.key : null;
  }, [visibleTree, location.pathname]);
  const [openKeys, setOpenKeys] = useState<string[]>(() => (activeGroup ? [activeGroup] : []));
  const crumbs = useMemo(() => {
    const group = visibleTree.find((entry) => entry.children.some((leaf) => leaf.to === location.pathname));
    const leaf = group?.children.find((entry) => entry.to === location.pathname);
    return { group: group ? tr(group.key) : '', leaf: leaf ? tr(leaf.key) : '' };
  }, [visibleTree, location.pathname, tr]);
  const [drawer, setDrawer] = useState(false);
  const [unread, setUnread] = useState(0);
  const [panel, setPanel] = useState<'user' | 'bell' | null>(null);
  const [feed, setFeed] = useState<Record<string, any>[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const firstRender = useRef(true);

  const initials = (me.displayName?.trim() || me.email?.trim() || '?').charAt(0).toUpperCase();
  const isMac = useMemo(() => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent), []);

  useEffect(() => {
    setDrawer(false);
    setPanel(null);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Switching pages collapses every other group so one menu section stays readable.
    setOpenKeys(activeGroup ? [activeGroup] : []);
  }, [location.pathname]);

  useEffect(() => {
    if (!panel) return;
    const onPointerDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) setPanel(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPanel(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [panel]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    const load = () => api.notifications({ size: 1 }).then((data) => {
      if (active) setUnread(Number(data.unread ?? 0));
    }).catch(() => undefined);
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [location.pathname]);

  useEffect(() => {
    if (panel !== 'bell') return;
    let active = true;
    setFeedLoading(true);
    api.notifications({ size: 5 })
      .then((data) => {
        if (!active) return;
        setFeed(Array.isArray(data.rows) ? data.rows : []);
        setUnread(Number(data.unread ?? 0));
      })
      .catch(() => undefined)
      .finally(() => { if (active) setFeedLoading(false); });
    return () => { active = false; };
  }, [panel]);

  async function markAllRead() {
    try {
      await api.readAll();
      const now = new Date().toISOString();
      setUnread(0);
      setFeed((current) => current.map((row) => ((row.readAt ?? row.read_at) ? row : { ...row, readAt: now })));
    } catch {
      /* the notifications page surfaces failures; keep this panel quiet */
    }
  }

  const navTree = (
    <div className="sidebar-tree">
      <div className="tree-tools">
        <button onClick={() => setOpenKeys([])} disabled={!openKeys.length}>{tr('common.collapseAll')}</button>
      </div>
      {visibleTree.map((group) => {
        const groupKey = 'g:' + group.key;
        const expanded = openKeys.includes(groupKey);
        return (
          <div className={`tree-group ${expanded ? 'expanded' : ''}`} key={groupKey}>
            <button className={`tree-parent ${expanded ? 'open' : ''}`} aria-expanded={expanded}
                    onClick={() => setOpenKeys((previous) => (
                      previous.includes(groupKey) ? [] : [groupKey]
                    ))}>
              <span className="icon"><Icon name={group.icon} size={15} /></span>
              <span className="tree-parent-label">{tr(group.key)}</span>
              {group.key === 'nav.reminderGroup' && unread > 0 && (
                <span className="tree-count">{unread > 99 ? '99+' : unread}</span>
              )}
              <span className="caret"><Icon name="chevron" size={12} /></span>
            </button>
            {expanded && (
              <div className="tree-children">
                {group.children.map((leaf) => (
                  <NavLink key={leaf.to + leaf.key} to={leaf.to} end={leaf.to === '/'}
                           onClick={() => setDrawer(false)}
                           className={({ isActive }) => `tree-leaf ${isActive ? 'active' : ''}`}>
                    <span className="icon"><Icon name={leaf.icon} size={14} /></span>
                    <span>{tr(leaf.key)}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="app-shell">
      <div className={`route-progress ${routing ? 'active' : ''}`} aria-hidden="true" />
      {drawer && <div className="drawer-scrim" onClick={() => setDrawer(false)} />}
      <aside className={`sidebar ${drawer ? 'open' : ''}`}>
        <div className="brand"><span className="brand-mark">D</span><span className="brand-name">DueTrack</span></div>
        {navTree}
        <div className="sidebar-foot">{me.workspaceTimezone} · {me.roleKey}</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setDrawer(true)} aria-label="Open navigation">
            <Icon name="items" />
          </button>
          {workspaces.length > 1 ? (
            <div className="workspace-pill desktop-only">
              <Icon name="departments" size={13} />
              <select className="workspace-select" aria-label={tr('org.switchWorkspace')}
                      value={String(me.workspaceId ?? '')} disabled={switching}
                      onChange={(event) => switchWorkspace(Number(event.target.value))}>
                {workspaces.map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </select>
              <span>· {me.workspaceTimezone}</span>
            </div>
          ) : (
            <div className="workspace-pill desktop-only">
              <Icon name="departments" size={13} />
              <strong>{me.workspaceName}</strong><span>· {me.workspaceTimezone}</span>
            </div>
          )}
          {crumbs.group && (
            <nav className="crumbs desktop-only" aria-label={tr('common.home')}>
              <span>{crumbs.group}</span>
              <span className="crumb-sep">/</span>
              <span className="crumb-current">{crumbs.leaf}</span>
            </nav>
          )}
          <div className="spacer" />
          <button className="search-trigger desktop-only" onClick={() => setPaletteOpen(true)}>
            <Icon name="search" size={14} />
            <span>{tr('common.search')}</span>
            <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button className="lang-btn desktop-only" onClick={() => setLang(lang === 'en' ? 'zh-CN' : 'en')}
                  aria-label={tr('common.language')} title={tr('common.language')}>
            {lang === 'en' ? 'EN' : '中'}
          </button>
          <button className="icon-btn desktop-only"
                  onClick={() => setTheme(themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length])}
                  aria-label={`${tr('common.theme')}: ${tr(`common.${theme}`)}`}
                  title={`${tr('common.theme')}: ${tr(`common.${theme}`)}`}>
            <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'monitor'} />
          </button>

          <div className="topbar-actions" ref={panelRef}>
            <div className="bell-wrap">
              <button className={`icon-btn ${panel === 'bell' ? 'active' : ''}`} aria-expanded={panel === 'bell'}
                      aria-label={tr('notification.title')}
                      onClick={() => setPanel(panel === 'bell' ? null : 'bell')}>
                <Icon name="bell" />
              </button>
              {unread > 0 && <span className="badge-count">{unread > 99 ? '99+' : unread}</span>}
              {panel === 'bell' && (
                <div className="topbar-panel bell-panel">
                  <div className="panel-head">
                    <strong>{tr('notification.title')}</strong>
                    <button className="link-btn" onClick={markAllRead} disabled={unread === 0}>
                      {tr('notification.markAllRead')}
                    </button>
                  </div>
                  <div className="panel-list">
                    {feedLoading && feed.length === 0 && (
                      <div className="panel-empty muted small">{tr('common.loading')}</div>
                    )}
                    {!feedLoading && feed.length === 0 && (
                      <div className="panel-empty">
                        <Icon name="bell" size={20} />
                        <span className="muted small">{tr('notification.empty')}</span>
                      </div>
                    )}
                    {feed.map((row) => {
                      const read = !!(row.readAt ?? row.read_at);
                      const messageKey = row.i18nKey ?? row.i18n_key;
                      const text = messageKey
                        ? notificationText(String(messageKey), row.payloadJson ?? row.payload_json, tr)
                        : String(row.type ?? '');
                      return (
                        <button key={row.id} className={`panel-row ${read ? '' : 'unread'}`}
                                onClick={() => { setPanel(null); navigate('/notifications'); }}>
                          <span className="panel-dot" />
                          <span className="panel-row-main">
                            <span className="panel-row-text">{text}</span>
                            <span className="panel-row-time muted small">{dateTime(row.createdAt ?? row.created_at)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button className="panel-foot" onClick={() => { setPanel(null); navigate('/notifications'); }}>
                    {tr('notification.viewAll')}
                  </button>
                </div>
              )}
            </div>

            <div className="user-wrap">
              <button className={`avatar-btn ${panel === 'user' ? 'active' : ''}`} aria-expanded={panel === 'user'}
                      aria-label={tr('account.profile')}
                      onClick={() => setPanel(panel === 'user' ? null : 'user')}>
                <span className="avatar">{initials}</span>
                <span className="avatar-name desktop-only">{me.displayName || me.email}</span>
                <span className="avatar-caret desktop-only"><Icon name="chevron" size={12} /></span>
              </button>
              {panel === 'user' && (
                <div className="topbar-panel user-panel">
                  <div className="user-head">
                    <span className="avatar avatar-lg">{initials}</span>
                    <div className="user-head-text">
                      <strong>{me.displayName || me.email}</strong>
                      <span className="muted small">{me.email}</span>
                      <span className="muted small">{me.roleKey}</span>
                    </div>
                  </div>
                  <button className="panel-item" onClick={() => { setPanel(null); navigate('/account'); }}>
                    <Icon name="account" size={15} /><span>{tr('account.profile')}</span>
                  </button>
                  <button className="panel-item" onClick={() => setLang(lang === 'en' ? 'zh-CN' : 'en')}>
                    <Icon name="globe" size={15} />
                    <span>{tr('common.language')}: {lang === 'en' ? 'EN' : '中文'}</span>
                  </button>
                  <button className="panel-item"
                          onClick={() => setTheme(themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length])}>
                    <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'monitor'} size={15} />
                    <span>{tr('common.theme')}: {tr(`common.${theme}`)}</span>
                  </button>
                  <button className="panel-item danger" onClick={() => { setPanel(null); onLogout(); }}>
                    <Icon name="logout" size={15} /><span>{tr('common.signOut')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="content"><Outlet context={{ me, lang }} /></main>

        <nav className="bottom-nav">
          {bottom.filter((item) => !item.perm || can(me, item.perm)).map((item) => (
            <button key={item.to} className={location.pathname === item.to ? 'active' : ''}
                    onClick={() => navigate(item.to)}>
              <Icon name={item.icon} size={17} />
              <span>{tr(item.key)}</span>
            </button>
          ))}
          <button onClick={() => setDrawer(true)}>
            <Icon name="items" size={17} />
            <span>{tr('common.more')}</span>
          </button>
        </nav>
      </div>

      <div className="toast-stack">
        {toasts.map((entry) => (
          <div key={entry.id} className={`toast ${entry.kind}`}>
            <span>{entry.message}</span>
            {entry.action && (
              <button className="toast-action" onClick={entry.action}>{entry.actionLabel}</button>
            )}
          </div>
        ))}
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} me={me} />
    </div>
  );
}

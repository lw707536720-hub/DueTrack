import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, invalidateDictionaries, logout, me, type Me } from './api';
import Layout from './components/Layout';
import SettingsLayout from './components/SettingsLayout';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordPages';
import AboutPage from './pages/AboutPage';
import ItemsPage from './pages/ItemsPage';
import ItemDetailPage from './pages/ItemDetailPage';
import MyWorkPage from './pages/MyWorkPage';
import NotificationsPage from './pages/NotificationsPage';
import RecurringPage from './pages/RecurringPage';
import CalendarPage from './pages/CalendarPage';
import ExtensionsPage from './pages/ExtensionsPage';
import FilesPage from './pages/FilesPage';
import { MailSettingsPage, MailTemplatesPage } from './pages/MailPages';
import {
  AuditLogsPage, DepartmentsPage, HandoversPage, MembersPage, ReportsPage, RolesPage, UsersPage
} from './pages/OrgPages';
import { CategoriesPage, ContactsPage, ExportPage, ImportPage, LocationsPage, ReminderLogsPage, ReminderPlansPage, ReminderRulesPage } from './pages/DataPages';
import { AccountPage, SecuritySettingsPage, WorkspaceSettingsPage } from './pages/SettingsPages';
import { can, setDateFormat, setWorkspaceTimezone } from './utils';

/** Server-side permissions still decide; this only keeps unreachable pages out of the UI. */
function Guard({ me, perm, children }: { me: Me | null; perm?: string; children: ReactNode }) {
  if (perm && !can(me, perm)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  const [current, setCurrent] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    me()
      .then(async (value) => {
        if (!value) {
          if (active) setCurrent(null);
          return null;
        }
        // Load the date format before revealing the UI so the first render is correct.
        try {
          const row = await api.workspace();
          if (active) {
            setDateFormat(row.dateFormat ?? row.date_format);
            setWorkspaceTimezone(row.timezone);
          }
        } catch {
          // Keep the default YYYY-MM-DD when the workspace call fails.
        }
        try {
          const snapshot = await api.myPermissions();
          const permissions = Array.isArray(snapshot?.permissions)
            ? (snapshot.permissions as string[])
            : value.permissions;
          if (active) setCurrent({ ...value, permissions });
        } catch {
          if (active) setCurrent(value);
        }
        return value;
      })
      .catch(() => { if (active) setCurrent(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="center">
        <div className="boot" aria-label="DueTrack"><span className="brand-mark">D</span></div>
      </div>
    );
  }

  async function signOut() {
    try {
      await logout();
    } finally {
      setCurrent(null);
      navigate('/login', { replace: true });
    }
  }

  /** Refresh session-derived state: date format, permission snapshot and dictionaries. */
  async function refreshSession(next: Me) {
    try {
      const row = await api.workspace();
      setDateFormat(row.dateFormat ?? row.date_format);
      setWorkspaceTimezone(row.timezone);
    } catch {
      // Keep the default YYYY-MM-DD when the workspace call fails.
    }
    try {
      const snapshot = await api.myPermissions();
      const permissions = Array.isArray(snapshot?.permissions)
        ? (snapshot.permissions as string[])
        : next.permissions;
      setCurrent({ ...next, permissions });
    } catch {
      setCurrent(next);
    }
  }

  /** Login is handled outside this effect, so bootstrap the session state here too. */
  function handleLogin(next: Me) {
    void refreshSession(next);
  }

  /** Switching workspace changes permissions and dictionaries, so both are reloaded. */
  function afterWorkspaceSwitch(next: Me) {
    invalidateDictionaries();
    void refreshSession(next);
    navigate('/', { replace: true });
  }

  return (
    <Routes>
      <Route path="/login" element={current ? <Navigate to="/" replace /> : <LoginPage onLogin={handleLogin} />} />
      <Route path="/password/forgot" element={<ForgotPasswordPage />} />
      <Route path="/password/reset" element={<ResetPasswordPage />} />
      <Route element={current
        ? <Layout me={current} onLogout={signOut} onWorkspaceSwitched={afterWorkspaceSwitch} />
        : <Navigate to="/login" replace />}>
        <Route index element={<DashboardPage me={current} />} />
        <Route path="my-work" element={<MyWorkPage />} />
        <Route path="items" element={<Guard me={current} perm="item:read"><ItemsPage me={current} /></Guard>} />
        <Route path="items/new" element={<Guard me={current} perm="item:create"><ItemsPage me={current} initialNew /></Guard>} />
        <Route path="items/:id" element={<Guard me={current} perm="item:read"><ItemDetailPage me={current} /></Guard>} />
        <Route path="archive" element={<Guard me={current} perm="item:read"><ItemsPage me={current} archived /></Guard>} />
        <Route path="categories" element={<Guard me={current} perm="item:read"><CategoriesPage /></Guard>} />
        <Route path="calendar" element={<Guard me={current} perm="item:read"><CalendarPage me={current} /></Guard>} />
        <Route path="reminder-rules" element={<Guard me={current} perm="reminder:read"><ReminderRulesPage /></Guard>} />
        <Route path="reminder-plans" element={<Guard me={current} perm="reminder:read"><ReminderPlansPage /></Guard>} />
        <Route path="reminder-logs" element={<Guard me={current} perm="reminder:read"><ReminderLogsPage /></Guard>} />
        <Route path="recurring" element={<Guard me={current} perm="recurrence:read"><RecurringPage /></Guard>} />
        <Route path="reports" element={<Guard me={current} perm="report:read"><ReportsPage /></Guard>} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="users" element={<Guard me={current} perm="user:read"><UsersPage me={current} /></Guard>} />
        <Route path="departments" element={<Guard me={current} perm="department:read"><DepartmentsPage /></Guard>} />
        <Route path="members" element={<Guard me={current} perm="member:read"><MembersPage /></Guard>} />
        <Route path="roles" element={<Guard me={current} perm="role:read"><RolesPage /></Guard>} />
        <Route path="handovers" element={<Guard me={current} perm="handover:read"><HandoversPage /></Guard>} />
        <Route path="import" element={<Guard me={current} perm="import:create"><ImportPage /></Guard>} />
        <Route path="export" element={<Guard me={current} perm="export:read"><ExportPage me={current} /></Guard>} />
        <Route path="audit-logs" element={<Guard me={current} perm="audit:read"><AuditLogsPage /></Guard>} />
        <Route path="files" element={<Guard me={current} perm="attachment:read"><FilesPage me={current} /></Guard>} />
        <Route element={<SettingsLayout />}>
          <Route path="account" element={<AccountPage me={current} />} />
          <Route path="settings" element={<Guard me={current} perm="workspace:read"><WorkspaceSettingsPage /></Guard>} />
          <Route path="security" element={<Guard me={current} perm="security:read"><SecuritySettingsPage /></Guard>} />
          <Route path="mail-settings" element={<Guard me={current} perm="security:read"><MailSettingsPage /></Guard>} />
          <Route path="mail-templates" element={<Guard me={current} perm="security:read"><MailTemplatesPage /></Guard>} />
        </Route>
        <Route path="locations" element={<Guard me={current} perm="location:read"><LocationsPage /></Guard>} />
        <Route path="contacts" element={<Guard me={current} perm="contact:read"><ContactsPage /></Guard>} />
        <Route path="extensions" element={<Guard me={current} perm="extension:read"><ExtensionsPage me={current} /></Guard>} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

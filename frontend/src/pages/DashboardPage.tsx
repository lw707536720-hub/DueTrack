import { useNavigate } from 'react-router-dom';
import type { Me } from '../api';
import { api } from '../api';
import { Badge, Button, Card, DataTable, DueDate, Loading, PageHead, StatCard, useLoad, ErrorNote } from '../components/ui';
import { useApp } from '../store';
import { dateOnly, notificationText, num } from '../utils';

export default function DashboardPage({ me }: { me: Me | null }) {
  const { tr } = useApp();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useLoad(() => api.dashboard(), []);
  const stats = data?.stats ?? {};
  const overdue = num(stats.overdue);
  const dueSoon = num(stats.dueSoon);
  const summaryTone = overdue > 0 ? 'danger' : dueSoon > 0 ? 'warn' : 'ok';
  const summaryText = overdue > 0
    ? tr('dashboard.summaryOverdue', { n: overdue })
    : dueSoon > 0
      ? tr('dashboard.summaryDueSoon', { n: dueSoon })
      : tr('dashboard.summaryClear');

  return (
    <div>
      <PageHead title={`${tr('dashboard.welcome')}, ${me?.displayName ?? ''}`}
                subtitle={`${me?.workspaceName ?? ''} · ${me?.workspaceTimezone ?? ''} · ${me?.roleKey ?? ''}`}
                actions={<Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>} />
      <ErrorNote message={error} />
      {loading && !data ? <Loading /> : (
        <>
          {data && (
            <div className={`summary-line ${summaryTone}`}>
              <span className="summary-dot" />
              <span>{summaryText}</span>
            </div>
          )}
          <div className="stat-grid">
            <StatCard label={tr('dashboard.total')} value={num(stats.total)} icon="items" />
            <StatCard label={tr('dashboard.overdue')} value={num(stats.overdue)} tone="danger" icon="alert" />
            <StatCard label={tr('dashboard.dueSoon')} value={num(stats.dueSoon)} tone="warn" icon="clock" />
            <StatCard label={tr('dashboard.awaitingMe')} value={num(stats.awaitingMe)} tone="info" icon="work" />
            <StatCard label={tr('dashboard.pendingReview')} value={num(stats.pendingReview)} tone="warn" icon="list" />
            <StatCard label={tr('dashboard.completedMonth')} value={num(stats.completedMonth)} tone="ok" icon="check" />
          </div>

          <div className="grid-2">
            <Card title={tr('dashboard.todos')}
                  actions={<button className="link-btn" onClick={() => navigate('/items')}>{tr('common.viewAll')}</button>}>
              <DataTable
                columns={[
                  { key: 'title', label: tr('common.title'), render: (row) => (
                    <span><strong>{row.itemNo}</strong> · {row.title}</span>
                  ) },
                  { key: 'risk', label: tr('item.risk'), render: (row) => <Badge value={row.risk} kind="risk" /> },
                  { key: 'action_deadline', label: tr('item.actionDeadline'), render: (row) => <DueDate value={row.actionDeadline ?? row.action_deadline ?? row.expiryDate} daysLeft={row.daysLeft} /> },
                  { key: 'owner_name', label: tr('common.owner'), render: (row) => row.ownerName ?? row.owner_name ?? '—' }
                ]}
                rows={data?.todos ?? []}
                onRow={(row) => navigate(`/items/${row.id}`)}
              />
            </Card>

            <div>
              <Card title={tr('dashboard.distribution')}>
                {(data?.distribution ?? []).map((row: any) => {
                  const total = num(row.total);
                  const completed = num(row.completed);
                  const ratio = total ? Math.round((completed / total) * 100) : 0;
                  return (
                    <div key={row.id} style={{ marginBottom: 12 }}>
                      <div className="kv-row" style={{ border: 0, padding: '2px 0' }}>
                        <span>{row.name}</span>
                        <span>{completed} / {total} · {ratio}%</span>
                      </div>
                      <div className="bar"><span style={{ width: `${ratio}%` }} /></div>
                    </div>
                  );
                })}
                {!(data?.distribution ?? []).length && <div className="empty">{tr('common.noData')}</div>}
              </Card>
              <Card title={tr('dashboard.breakdown')}>
                <div className="chip-row">
                  {(data?.statuses ?? []).map((row: any) => (
                    <span className="chip" key={row.status}>
                      {tr(`status.${row.status}`)} · {num(row.total)}
                    </span>
                  ))}
                </div>
              </Card>
            </div>
          </div>

          <Card title={tr('dashboard.recent')}
                actions={<button className="link-btn" onClick={() => navigate('/notifications')}>
                  {tr('common.viewAll')} ({num(data?.unread)})
                </button>}>
            <DataTable
              columns={[
                { key: 'type', label: tr('common.type'), render: (row) => <Badge value={row.type} kind="notification" /> },
                { key: 'text', label: tr('common.description'), render: (row) =>
                  notificationText(row.i18nKey ?? row.i18n_key, row.payloadJson ?? row.payload_json, tr) },
                { key: 'created_at', label: tr('common.createdAt'), render: (row) => dateOnly(row.createdAt ?? row.created_at) },
                { key: 'read', label: tr('notification.unread'), render: (row) =>
                  (row.readAt ?? row.read_at)
                    ? <span className="muted small">{tr('notification.readAt')}</span>
                    : <span className="badge warn"><span className="dot" />{tr('notification.unread')}</span> }
              ]}
              rows={data?.notifications ?? []}
            />
          </Card>
        </>
      )}
    </div>
  );
}

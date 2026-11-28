import { useState } from 'react';
import { api } from '../api';
import { Badge, Button, Card, DataTable, ErrorNote, Loading, PageHead, Tabs, TruncationNote, useLoad } from '../components/ui';
import { useApp } from '../store';
import { dateTime, errorText, notificationText, parseJson } from '../utils';

export default function NotificationsPage() {
  const { tr, toast } = useApp();
  const [tab, setTab] = useState('all');
  const { data, loading, error, reload } = useLoad(
    () => api.notifications({ size: 100, unread: tab === 'unread' ? '1' : '' }), [tab]);

  async function markAll() {
    try {
      await api.readAll();
      toast(tr('msg.saved'));
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  async function markOne(id: number) {
    try {
      await api.readNotification(id);
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  /** Failed reminders must explain themselves, not just show a red badge. */
  function failureReason(row: Record<string, any>): string {
    const payload = parseJson(row.payloadJson ?? row.payload_json);
    const code = row.errorCode ?? row.error_code ?? payload.errorCode;
    if (!code) return '';
    const key = `error.${String(code)}`;
    const translated = tr(key);
    return translated === key ? String(code) : translated;
  }

  return (
    <div>
      <PageHead title={tr('notification.title')} subtitle={`${tr('notification.unread')}: ${data?.unread ?? 0}`}
                actions={<Button icon="check" onClick={markAll}>{tr('notification.markAllRead')}</Button>} />
      <ErrorNote message={error} />
      <Card>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: 'all', label: tr('notification.all') },
          { key: 'unread', label: tr('notification.unread') }
        ]} />
        {loading && !data ? <Loading /> : (
          <DataTable
            empty={tr('notification.empty')}
            columns={[
              { key: 'type', label: tr('common.type'), render: (row) => <Badge value={row.type} kind="notification" /> },
              { key: 'text', label: tr('common.description'), render: (row) =>
                notificationText(row.i18nKey ?? row.i18n_key, row.payloadJson ?? row.payload_json, tr) },
              { key: 'reason', label: tr('notification.failedReason'), render: (row) => failureReason(row) || '—' },
              { key: 'created_at', label: tr('common.createdAt'), render: (row) => dateTime(row.createdAt ?? row.created_at) },
              { key: 'actions', label: tr('common.actions'), render: (row) =>
                (row.readAt ?? row.read_at)
                  ? <span className="muted small">{tr('notification.readAt')}</span>
                  : <Button size="sm" onClick={() => markOne(Number(row.id))}>{tr('common.markRead')}</Button> }
            ]}
            rows={data?.rows ?? []}
          />
        )}
        {(data?.total ?? 0) > 100 && <TruncationNote size={100} />}
      </Card>
    </div>
  );
}

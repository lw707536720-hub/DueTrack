import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Badge, Card, DataTable, DueDate, ErrorNote, Loading, PageHead, Tabs, TruncationNote, useLoad } from '../components/ui';
import { useApp } from '../store';

export default function MyWorkPage() {
  const { tr } = useApp();
  const navigate = useNavigate();
  const [relation, setRelation] = useState('owner');
  const { data, loading, error, reload } = useLoad(() => api.myWork({ relation, size: 100 }), [relation]);

  return (
    <div>
      <PageHead title={tr('myWork.title')} subtitle={tr('app.tagline')} />
      <ErrorNote message={error} />
      <Card>
        <Tabs value={relation} onChange={setRelation} tabs={[
          { key: 'owner', label: tr('myWork.owner') },
          { key: 'reviewer', label: tr('myWork.reviewer') },
          { key: 'watcher', label: tr('myWork.watcher') },
          { key: 'pending', label: tr('myWork.pending') }
        ]} />
        {loading && !data ? <Loading /> : (
          <DataTable
            columns={[
              { key: 'title', label: tr('common.title'), render: (row) => (
                <span><strong>{row.itemNo ?? '—'}</strong> · {row.title}</span>
              ) },
              { key: 'status', label: tr('common.status'), render: (row) => <Badge value={row.status} kind="status" /> },
              { key: 'risk', label: tr('item.risk'), render: (row) => <Badge value={row.risk} kind="risk" /> },
              { key: 'deadline', label: tr('item.actionDeadline'), render: (row) => <DueDate value={row.actionDeadline ?? row.expiryDate} daysLeft={row.daysLeft} /> },
              { key: 'owner', label: tr('common.owner'), render: (row) => row.ownerName ?? '—' }
            ]}
            rows={data?.rows ?? []}
            onRow={(row) => navigate(`/items/${row.id}`)}
          />
        )}
        {(data?.total ?? 0) > 100 && <TruncationNote size={100} />}
      </Card>
      <div className="btn-row"><button className="btn sm" onClick={reload}>{tr('common.refresh')}</button></div>
    </div>
  );
}

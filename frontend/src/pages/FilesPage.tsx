import { useEffect, useRef, useState } from 'react';
import { api, type Me, type Row } from '../api';
import {
  Button, Card, DataTable, ErrorNote, Field, Loading, Modal, PageHead, Pager, useConfirmDelete, useLoad
} from '../components/ui';
import { useApp } from '../store';
import { can, dateTime, errorText, fileKind, formatBytes, num } from '../utils';

function AttachmentPreview({ row, onClose }: { row: Row; onClose: () => void }) {
  const { tr } = useApp();
  const url = api.previewAttachment(Number(row.id));
  const kind = fileKind(row.mime);
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (kind !== 'text') return;
    let cancelled = false;
    fetch(url, { credentials: 'include' })
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error('load failed'))))
      .then((value) => { if (!cancelled) setText(value.slice(0, 20000)); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [url, kind]);

  return (
    <Modal title={String(row.fileName)} wide onClose={onClose}
           footer={<>
             <Button onClick={onClose}>{tr('common.close')}</Button>
             <Button icon="export" onClick={() => window.open(api.downloadAttachment(Number(row.id)), '_blank')}>
               {tr('common.download')}
             </Button>
           </>}>
      <div className="preview-meta muted small">
        <span>{String(row.mime)}</span>
        <span>{formatBytes(row.sizeBytes)}</span>
        <span>{tr('attach.uploadedBy')}: {row.uploadedByName ?? '—'}</span>
        <span>{dateTime(row.uploadedAt)}</span>
      </div>
      <div className="preview-body">
        {kind === 'image' && <img className="preview-image" src={url} alt={String(row.fileName)} />}
        {kind === 'pdf' && <iframe className="preview-frame" src={url} title={String(row.fileName)} />}
        {kind === 'text' && (failed
          ? <div className="empty">{tr('attach.previewFailed')}</div>
          : <pre className="preview-text">{text || tr('common.loading')}</pre>)}
        {kind === 'other' && (
          <div className="empty">
            {tr('attach.noPreview')}
            <div style={{ marginTop: 12 }}>
              <Button icon="export" onClick={() => window.open(api.downloadAttachment(Number(row.id)), '_blank')}>
                {tr('common.download')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function FilesPage({ me }: { me: Me | null }) {
  const { tr, toast } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<Row | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadItem, setUploadItem] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const { data, loading, error, reload } = useLoad(
    () => api.attachmentRegister({ query, category, page, size: 20 }), [query, category, page]);
  const { data: items } = useLoad(() => api.items({ size: 200 }), []);

  const stats: Row = data?.stats ?? {};
  const rows: Row[] = data?.rows ?? [];
  const byMime: Row[] = data?.byMime ?? [];
  const [confirmDelete, confirmNode] = useConfirmDelete({
    title: tr('confirm.deleteTitle'),
    body: () => tr('confirm.deleteFileBody')
  });

  function remove(row: Row): Promise<void> {
    return api.deleteAttachment(Number(row.id))
      .then(() => { toast(tr('msg.deleted')); reload(); })
      .catch((failure: unknown) => {
        toast(errorText(failure, tr), 'error');
        throw failure;
      });
  }

  async function upload(file: File | null) {
    if (!file) return;
    if (!uploadItem) {
      toast(tr('attach.pickItem'), 'error');
      return;
    }
    try {
      await api.uploadAttachment(Number(uploadItem), file);
      toast(tr('msg.saved'));
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
      reload();
    } catch (failure) {
      toast(errorText(failure, tr), 'error');
    }
  }

  return (
    <div>
      <PageHead title={tr('files.title')} subtitle={tr('files.subtitle')}
                actions={<>
                  <Button icon="refresh" onClick={reload}>{tr('common.refresh')}</Button>
                  <Button kind="primary" icon="plus" disabled={!can(me, 'attachment:create')}
                          onClick={() => setUploading(true)}>{tr('common.upload')}</Button>
                </>} />
      <ErrorNote message={error} />
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat">
          <div className="stat-top"><span className="label">{tr('attach.count')}</span></div>
          <div className="value">{num(stats.total)}</div>
        </div>
        <div className="stat">
          <div className="stat-top"><span className="label">{tr('attach.totalSize')}</span></div>
          <div className="value">{formatBytes(stats.bytes)}</div>
        </div>
        <div className="stat">
          <div className="stat-top"><span className="label">{tr('files.types')}</span></div>
          <div className="chip-row" style={{ marginTop: 6 }}>
            {byMime.length === 0 && <span className="muted small">—</span>}
            {byMime.slice(0, 5).map((row) => (
              <span className="chip" key={String(row.mime)}>
                {String(row.mime).split('/')[0]} · {num(row.total)}
              </span>
            ))}
            {byMime.length > 5 && <span className="chip" title={byMime.slice(5).map((row) => String(row.mime)).join(', ')}>
              +{byMime.length - 5}
            </span>}
          </div>
        </div>
      </div>
      <Card>
        <div className="toolbar">
          <input className="input grow" placeholder={tr('common.search')} value={query}
                 onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          <select className="select" value={category}
                  onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
            <option value="">{tr('common.all')} · {tr('files.category')}</option>
            <option value="EVIDENCE">{tr('fileCategory.EVIDENCE')}</option>
            <option value="CERTIFICATE">{tr('fileCategory.CERTIFICATE')}</option>
            <option value="ATTACHMENT">{tr('fileCategory.ATTACHMENT')}</option>
          </select>
        </div>
        {loading && !data ? <Loading /> : <>
          <DataTable
            columns={[
              { key: 'fileName', label: tr('attach.file'), render: (row) => (
                <button className="link-btn" onClick={() => setPreview(row)}>{row.fileName}</button>
              ) },
              { key: 'item', label: tr('attach.item'), render: (row) => `${row.itemNo ?? ''} ${row.itemTitle ?? ''}` },
              { key: 'mime', label: tr('common.type'), render: (row) => (
                <span className="chip">{String(row.mime).split('/')[0]}</span>
              ) },
              { key: 'sizeBytes', label: tr('common.size'), render: (row) => formatBytes(row.sizeBytes) },
              { key: 'category', label: tr('files.category'), render: (row) => row.category ?? '—' },
              { key: 'uploadedByName', label: tr('attach.uploadedBy'), render: (row) => row.uploadedByName ?? '—' },
              { key: 'uploadedAt', label: tr('attach.uploadedAt'), render: (row) => dateTime(row.uploadedAt) },
              { key: 'actions', label: tr('common.actions'), render: (row) => (
                <span className="row-actions">
                  <Button size="sm" onClick={() => setPreview(row)}>{tr('files.preview')}</Button>
                  <Button size="sm" icon="export"
                          onClick={() => window.open(api.downloadAttachment(Number(row.id)), '_blank')} />
                  <Button size="sm" kind="danger" icon="trash" disabled={!can(me, 'attachment:delete')}
                          onClick={() => confirmDelete(row, remove)} />
                </span>
              ) }
            ]}
            rows={rows}
            empty={tr('files.empty')}
          />
          <Pager page={page} size={20} total={num(data?.total ?? stats.total)} onChange={setPage} />
        </>}
      </Card>

      {preview && <AttachmentPreview row={preview} onClose={() => setPreview(null)} />}

      {uploading && <Modal title={tr('common.upload')} onClose={() => setUploading(false)}
                           footer={<>
                             <Button onClick={() => setUploading(false)}>{tr('common.cancel')}</Button>
                             <Button kind="primary" onClick={() => upload(fileRef.current?.files?.[0] ?? null)}>
                               {tr('common.upload')}
                             </Button>
                           </>}>
        <Field label={`${tr('attach.item')} *`}>
          <select className="select" value={uploadItem}
                  onChange={(event) => setUploadItem(event.target.value)}>
            <option value="">—</option>
            {(items?.rows ?? []).map((row: Row) => (
              <option key={row.id} value={row.id}>{row.itemNo} {row.title}</option>
            ))}
          </select>
        </Field>
        <Field label={tr('attach.file')}>
          <input ref={fileRef} className="input" type="file" />
        </Field>
        <p className="muted small" style={{ marginBottom: 0 }}>{tr('files.uploadHint')}</p>
      </Modal>}
      {confirmNode}
    </div>
  );
}

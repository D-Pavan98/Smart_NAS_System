import { useState, useEffect, useCallback } from 'react';
import Layout from '../../components/Layout';

// ─── Types ───────────────────────────────────────────────────────────
interface FileItem {
  id: number;
  name: string;
  type: 'file' | 'folder';
  size: number | string;
  modified: string;
  owner: string;
  mime_type?: string;
  permission?: string;
}

interface BreadcrumbSegment {
  id: number | null;
  name: string;
}

interface SharePermission {
  id: number;
  granted_to: number;
  username: string;
  email: string;
  permission: string;
}

interface UploadState {
  file: File | null;
  uploading: boolean;
  progress: number;
  currentChunk: number;
  totalChunks: number;
  speed: string;
  status: 'idle' | 'uploading' | 'success' | 'error';
  error: string;
}

// ─── Constants ───────────────────────────────────────────────────────
const CHUNK_SIZE = 2 * 1024 * 1024;
const SMALL_FILE_LIMIT = 10 * 1024 * 1024;
const API = typeof window !== 'undefined' ? 'http://' + window.location.hostname + ':3001' : 'http://localhost:3001';
const TEXT_EXTENSIONS = ['txt','md','js','ts','jsx','tsx','py','java','go','c','cpp','h','css','html','json','xml','yaml','yml','sh','env','ini','config'];

const FILE_ICONS: Record<string, string> = {
  pdf: '📄', xlsx: '📊', xls: '📊', doc: '📝', docx: '📝',
  png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', svg: '🖼️',
  mp4: '🎬', mov: '🎬', avi: '🎬', mp3: '🎵',
  zip: '🗜️', rar: '🗜️', tar: '🗜️', gz: '🗜️',
  js: '💻', ts: '💻', py: '💻', java: '💻', go: '💻',
  txt: '📃', md: '📃', folder: '📁',
};

function getIcon(name: string, type: string) {
  if (type === 'folder') return '📁';
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return FILE_ICONS[ext] || '📄';
}

function formatSize(bytes: number | string): string {
  const n = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;
  if (!n || isNaN(n)) return '—';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
  return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ─── Styles ──────────────────────────────────────────────────────────
const s = {
  page: { padding: '28px 32px', minHeight: '100vh', background: '#0F1117' } as React.CSSProperties,
  card: { background: '#1A1D27', border: '1px solid #E2E8F0', borderRadius: 14, overflow: 'hidden' } as React.CSSProperties,
  btn: (color = '#3B82F6', text = '#1A1D27'): React.CSSProperties => ({
    background: color, color: text, border: 'none',
    borderRadius: 8, padding: '8px 16px', fontSize: 13,
    fontWeight: 600, cursor: 'pointer', display: 'inline-flex',
    alignItems: 'center', gap: 6, transition: 'opacity .15s',
  }),
  btnSm: (color = '#3B82F6', text = '#1A1D27'): React.CSSProperties => ({
    background: color, color: text, border: 'none',
    borderRadius: 6, padding: '5px 11px', fontSize: 12,
    fontWeight: 600, cursor: 'pointer', transition: 'opacity .15s',
  }),
  input: {
    width: '100%', padding: '9px 12px', border: '1px solid #CBD5E1',
    borderRadius: 8, fontSize: 14, color: '#F1F5F9', outline: 'none',
    boxSizing: 'border-box' as const,
  },
  select: {
    padding: '8px 10px', border: '1px solid #CBD5E1',
    borderRadius: 8, fontSize: 13, color: '#64748B',
    background: '#1A1D27', cursor: 'pointer', outline: 'none',
  },
  overlay: {
    position: 'fixed' as const, inset: 0, background: 'rgba(0,0,0,.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
  },
  modal: {
    background: '#1A1D27', borderRadius: 16, padding: 32,
    width: 500, maxWidth: '95vw', boxShadow: '0 24px 64px rgba(0,0,0,.18)',
    maxHeight: '90vh', overflowY: 'auto' as const,
  },
  tableHead: {
    display: 'grid', gridTemplateColumns: '40px 2.5fr 1fr 1fr 1fr 200px',
    padding: '11px 20px', background: '#0F1117',
    borderBottom: '1px solid #E2E8F0',
  },
  tableRow: (selected: boolean, hovering: boolean): React.CSSProperties => ({
    display: 'grid', gridTemplateColumns: '40px 2.5fr 1fr 1fr 1fr 200px',
    padding: '13px 20px', alignItems: 'center',
    background: selected ? '#3B82F620' : hovering ? '#22263A' : 'transparent',
    cursor: 'default', transition: 'background .1s',
  }),
  tab: (active: boolean): React.CSSProperties => ({
    padding: '8px 18px', borderRadius: 8, fontSize: 14,
    fontWeight: active ? 700 : 500, cursor: 'pointer',
    background: active ? '#3B82F6' : 'transparent',
    color: active ? '#1A1D27' : '#64748B',
    border: active ? 'none' : '1px solid transparent',
    transition: 'all .15s',
  }),
  crumb: (clickable: boolean): React.CSSProperties => ({
    fontSize: 14, color: clickable ? '#3B82F6' : '#F1F5F9',
    fontWeight: clickable ? 500 : 700, cursor: clickable ? 'pointer' : 'default',
    background: 'none', border: 'none', padding: 0,
  }),
  sep: { fontSize: 14, color: '#64748B', margin: '0 6px' },
  badge: (color: string): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center',
    background: color, borderRadius: 999,
    padding: '2px 10px', fontSize: 11, fontWeight: 600,
  }),
};

// ─── Component ────────────────────────────────────────────────────────
export default function FilesPage() {
  /* ── State ── */
  const [tab, setTab] = useState<'mine' | 'shared'>('mine');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [sharedFiles, setSharedFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [hovered, setHovered] = useState<number | null>(null);

  // Breadcrumb / folder state
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbSegment[]>([{ id: null, name: 'Home' }]);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);

  // Modals
  const [showUpload, setShowUpload] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderCreating, setFolderCreating] = useState(false);

  // Share modal
  const [shareTarget, setShareTarget] = useState<FileItem | null>(null);
  const [shareInput, setShareInput] = useState('');
  const [sharePerm, setSharePerm] = useState<'read' | 'write'>('read');
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState('');
  const [permissions, setPermissions] = useState<SharePermission[]>([]);
  const [permsLoading, setPermsLoading] = useState(false);

  // Editor modal
  const [editorTarget, setEditorTarget] = useState<FileItem | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [editorPermission, setEditorPermission] = useState<'read' | 'write'>('read');
  const [editorLoading, setEditorLoading] = useState(false);
  const [editorSaving, setEditorSaving] = useState(false);
  const [editorError, setEditorError] = useState('');

  // Upload
  const [upload, setUpload] = useState<UploadState>({
    file: null, uploading: false, progress: 0,
    currentChunk: 0, totalChunks: 0, speed: '0 KB/s',
    status: 'idle', error: '',
  });
  const [dragOver, setDragOver] = useState(false);

  /* ── Data fetching ── */
  const fetchFiles = useCallback(async (folderId: number | null = currentFolderId) => {
    setLoading(true);
    setFiles([]);
    try {
      const folderParam = folderId === null ? 'root' : folderId;
      const res = await fetch(`${API}/api/files/folders/${folderParam}`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        const items: FileItem[] = data.items || [...(data.folders || []), ...(data.files || [])];
        setFiles(items);
      } else {
        const r2 = await fetch(`${API}/api/files${folderId ? `?folderId=${folderId}` : ''}`, {
          headers: authHeaders(),
        });
        if (r2.ok) {
          const d2 = await r2.json();
          setFiles(Array.isArray(d2) ? d2 : d2.files || []);
        }
      }
    } catch {
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, [currentFolderId]);

  const fetchSharedWithMe = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/files/shared-with-me`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        console.log('shared-with-me response:', data);
        setSharedFiles(data.files || data || []);
      }
    } catch {
      setSharedFiles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'mine') {
      fetchFiles(currentFolderId);
    } else {
      fetchSharedWithMe();
    }
  }, [tab, currentFolderId, fetchFiles, fetchSharedWithMe]);

  /* ── Folder navigation ── */
  const enterFolder = async (folder: FileItem) => {
    if (folder.type !== 'folder') return;
    const fid = folder.id;
    setCurrentFolderId(fid);

    try {
      const res = await fetch(`${API}/api/files/folders/${fid}/path`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setBreadcrumbs(data.path || [{ id: null, name: 'Home' }, { id: fid, name: folder.name }]);
        return;
      }
    } catch {}
    setBreadcrumbs(prev => [...prev, { id: fid, name: folder.name }]);
  };

  const navigateToCrumb = (crumb: BreadcrumbSegment) => {
    setCurrentFolderId(crumb.id);
    const idx = breadcrumbs.findIndex(c => c.id === crumb.id);
    setBreadcrumbs(prev => prev.slice(0, idx + 1));
  };

  /* ── Create folder ── */
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    setFolderCreating(true);
    try {
      const res = await fetch(`${API}/api/files/folders`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newFolderName.trim(), parentId: currentFolderId }),
      });
      if (res.ok) {
        setShowNewFolder(false);
        setNewFolderName('');
        fetchFiles(currentFolderId);
      }
    } catch {}
    setFolderCreating(false);
  };

  /* ── Upload ── */
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) setUpload(u => ({ ...u, file, status: 'idle', progress: 0, error: '' }));
  }, []);

  const startUpload = async () => {
    if (!upload.file) return;
    const hdrs = authHeaders();
    setUpload(u => ({ ...u, uploading: true, status: 'uploading', progress: 0, error: '' }));
    try {
      if (upload.file.size <= SMALL_FILE_LIMIT) {
        const fd = new FormData();
        fd.append('file', upload.file);
        if (currentFolderId) fd.append('folderId', String(currentFolderId));
        const res = await fetch(`${API}/api/files/upload`, { method: 'POST', headers: hdrs, body: fd });
        if (!res.ok) throw new Error('Upload failed');
        setUpload(u => ({ ...u, progress: 100, status: 'success', uploading: false }));
      } else {
        const totalChunks = Math.ceil(upload.file.size / CHUNK_SIZE);
        setUpload(u => ({ ...u, totalChunks }));
        const initRes = await fetch(`${API}/api/chunks/init`, {
          method: 'POST',
          headers: { ...hdrs, 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: upload.file.name, filesize: upload.file.size, totalChunks, mimeType: upload.file.type }),
        });
        if (!initRes.ok) throw new Error('Failed to init upload');
        const { uploadId } = await initRes.json();
        let startTime = Date.now(), bytesUploaded = 0;
        for (let i = 0; i < totalChunks; i++) {
          const start = i * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, upload.file.size);
          const chunk = upload.file.slice(start, end);
          const cf = new FormData();
          cf.append('chunk', chunk, `chunk_${i}`);
          cf.append('uploadId', uploadId);
          cf.append('chunkIndex', String(i));
          const cr = await fetch(`${API}/api/chunks/upload`, { method: 'POST', headers: hdrs, body: cf });
          if (!cr.ok) throw new Error(`Chunk ${i} failed`);
          bytesUploaded += (end - start);
          const elapsed = (Date.now() - startTime) / 1000;
          const speedKB = Math.round(bytesUploaded / elapsed / 1024);
          setUpload(u => ({ ...u, progress: Math.round(((i + 1) / totalChunks) * 100), currentChunk: i + 1, speed: `${speedKB} KB/s` }));
        }
        const fr = await fetch(`${API}/api/chunks/finalize`, {
          method: 'POST', headers: { ...hdrs, 'Content-Type': 'application/json' },
          body: JSON.stringify({ uploadId }),
        });
        if (!fr.ok) throw new Error('Finalize failed');
        setUpload(u => ({ ...u, progress: 100, status: 'success', uploading: false }));
      }
      setTimeout(() => { fetchFiles(currentFolderId); setTimeout(() => { setShowUpload(false); resetUpload(); }, 1000); }, 1500);
    } catch (err: any) {
      setUpload(u => ({ ...u, uploading: false, status: 'error', error: err.message || 'Upload failed' }));
    }
  };

  const resetUpload = () => setUpload({ file: null, uploading: false, progress: 0, currentChunk: 0, totalChunks: 0, speed: '0 KB/s', status: 'idle', error: '' });

  /* ── File actions ── */
  const handleDelete = async (id: number) => {
    if (!confirm('Delete this file?')) return;
    try {
      await fetch(`${API}/api/files/${id}`, { method: 'DELETE', headers: authHeaders() });
      setFiles(f => f.filter(x => x.id !== id));
    } catch { alert('Failed to delete'); }
  };

  const handleDownload = (id: number, name: string) => {
    const token = localStorage.getItem('accessToken');
    const a = document.createElement('a');
    a.href = `${API}/api/files/${id}/download${token ? `?token=${token}` : ''}`;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  /* ── Editor modal ── */
  const openEditor = async (file: FileItem) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!TEXT_EXTENSIONS.includes(ext)) {
      alert('This file type cannot be viewed or edited here. Please download it.');
      return;
    }
    setEditorTarget(file);
    setEditorLoading(true);
    setEditorError('');
    try {
      const res = await fetch(`${API}/api/files/${file.id}/content`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load file');
      setEditorContent(data.content);
      setEditorPermission(data.permission);
    } catch (err: any) {
      setEditorError(err.message || 'Failed to load file');
    } finally {
      setEditorLoading(false);
    }
  };

  const saveEditor = async () => {
    if (!editorTarget) return;
    setEditorSaving(true);
    setEditorError('');
    try {
      const res = await fetch(`${API}/api/files/${editorTarget.id}/content`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editorContent }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setEditorTarget(null);
    } catch (err: any) {
      setEditorError(err.message || 'Save failed');
    } finally {
      setEditorSaving(false);
    }
  };

  /* ── Share modal ── */
  const openShareModal = async (file: FileItem) => {
    setShareTarget(file);
    setShareInput('');
    setSharePerm('read');
    setShareError('');
    setPermsLoading(true);
    try {
      const res = await fetch(`${API}/api/files/${file.id}/permissions`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setPermissions(data.permissions || []);
      } else {
        setPermissions([]);
      }
    } catch {
      setPermissions([]);
    } finally {
      setPermsLoading(false);
    }
  };

  const handleShare = async () => {
    if (!shareTarget || !shareInput.trim()) return;
    setShareLoading(true);
    setShareError('');
    try {
      const isEmail = shareInput.includes('@');
      const body: any = { permission: sharePerm };
      if (isEmail) body.email = shareInput.trim();
      else body.username = shareInput.trim();

      const res = await fetch(`${API}/api/files/${shareTarget.id}/share`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Share failed');

      const r2 = await fetch(`${API}/api/files/${shareTarget.id}/permissions`, { headers: authHeaders() });
      if (r2.ok) { const d2 = await r2.json(); setPermissions(d2.permissions || []); }
      setShareInput('');
    } catch (err: any) {
      setShareError(err.message || 'Failed to share');
    } finally {
      setShareLoading(false);
    }
  };

  const handleRevoke = async (fileId: number, userId: number) => {
    try {
      await fetch(`${API}/api/files/${fileId}/share/${userId}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      setPermissions(p => p.filter(x => x.granted_to !== userId));
    } catch { alert('Failed to revoke access'); }
  };

  /* ── Helpers ── */
  const toggleSelect = (id: number) =>
    setSelected(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

  const displayList = tab === 'mine'
    ? files.filter(f => f.name.toLowerCase().includes(search.toLowerCase()))
    : sharedFiles.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));

  const foldersFirst = [
    ...displayList.filter(f => f.type === 'folder'),
    ...displayList.filter(f => f.type !== 'folder'),
  ];

  /* ── Render ── */
  return (
    <Layout>
      <div style={s.page}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#F1F5F9', margin: 0 }}>File Manager</h1>
            <p style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>{displayList.length} item{displayList.length !== 1 ? 's' : ''}</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setShowNewFolder(true)} style={s.btn('#F1F5F9', '#64748B')}>
              📁 New Folder
            </button>
            <button onClick={() => setShowUpload(true)} style={s.btn()}>
              ⬆ Upload File
            </button>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          <button style={s.tab(tab === 'mine')} onClick={() => setTab('mine')}>My Files</button>
          <button style={s.tab(tab === 'shared')} onClick={() => setTab('shared')}>Shared with Me</button>
        </div>

        {/* ── Breadcrumbs (only for My Files) ── */}
        {tab === 'mine' && (
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 2 }}>
            {breadcrumbs.map((crumb, i) => {
              const isLast = i === breadcrumbs.length - 1;
              return (
                <span key={i} style={{ display: 'flex', alignItems: 'center' }}>
                  <button
                    style={s.crumb(!isLast)}
                    onClick={() => !isLast && navigateToCrumb(crumb)}
                  >
                    {crumb.name}
                  </button>
                  {!isLast && <span style={s.sep}>›</span>}
                </span>
              );
            })}
          </div>
        )}

        {/* ── Search ── */}
        <input
          type="text" placeholder="Search files and folders..."
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ ...s.input, marginBottom: 18 }}
        />

        {/* ── Selection bar ── */}
        {selected.length > 0 && (
          <div style={{
            background: '#3B82F620', border: '1px solid #BFDBFE',
            borderRadius: 8, padding: '9px 16px', marginBottom: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 13, color: '#1D4ED8', fontWeight: 600 }}>
              {selected.length} item{selected.length > 1 ? 's' : ''} selected
            </span>
            <button style={s.btnSm('#FEE2E2', '#DC2626')} onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
        )}

        {/* ── File table ── */}
        <div style={s.card}>
          <div style={s.tableHead}>
            {['', 'Name', 'Size', 'Modified', 'Owner', 'Actions'].map((h, i) => (
              <span key={i} style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {h}
              </span>
            ))}
          </div>

          {loading ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#64748B' }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>
              Loading…
            </div>
          ) : foldersFirst.length === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#64748B' }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>📂</div>
              {tab === 'shared' ? 'No files have been shared with you yet.' : 'This folder is empty.'}
            </div>
          ) : foldersFirst.map((file, idx) => (
            <div
              key={file.id}
              style={{
                ...s.tableRow(selected.includes(file.id), hovered === file.id),
                borderBottom: idx < foldersFirst.length - 1 ? '1px solid #2E3347' : 'none',
              }}
              onMouseEnter={() => setHovered(file.id)}
              onMouseLeave={() => setHovered(null)}
              onDoubleClick={() => file.type === 'folder' && tab === 'mine' && enterFolder(file)}
            >
              {/* Checkbox */}
              <input
                type="checkbox"
                checked={selected.includes(file.id)}
                onChange={() => toggleSelect(file.id)}
                onClick={e => e.stopPropagation()}
                style={{ cursor: 'pointer', accentColor: '#3B82F6' }}
              />

              {/* Name */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>{getIcon(file.name, file.type)}</span>
                <div>
                  <div
                    style={{
                      fontSize: 14, fontWeight: 600, color: '#F1F5F9',
                      cursor: file.type === 'folder' ? 'pointer' : 'default',
                    }}
                    onClick={() => file.type === 'folder' && tab === 'mine' && enterFolder(file)}
                  >
                    {file.name}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748B', marginTop: 1 }}>
                    {file.type === 'folder' ? 'Folder' : (file.mime_type || 'File')}
                  </div>
                </div>
              </div>

              {/* Size */}
              <span style={{ fontSize: 13, color: '#64748B' }}>
                {file.type === 'folder' ? '—' : formatSize(file.size)}
              </span>

              {/* Modified */}
              <span style={{ fontSize: 13, color: '#64748B' }}>
                {file.modified ? new Date(file.modified).toLocaleDateString() : '—'}
              </span>

              {/* Owner */}
              <span style={{ fontSize: 13, color: '#64748B' }}>
                {file.owner || '—'}
                {file.permission && (
                  <span style={{ ...s.badge('#DBEAFE'), color: '#1D4ED8', marginLeft: 6 }}>
                    {file.permission}
                  </span>
                )}
              </span>

              {/* Actions */}
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {file.type === 'file' && (
                  <>
                    <button
                      title="Download"
                      onClick={() => handleDownload(file.id, file.name)}
                      style={s.btnSm('#F1F5F9', '#64748B')}
                    >⬇</button>
                    <button
                      title="View / Edit"
                      onClick={() => openEditor(file)}
                      style={s.btnSm('#F0FDF4', '#16A34A')}
                    >
                      {file.permission === 'write' || tab === 'mine' ? '✏️ Edit' : '👁 View'}
                    </button>
                    {tab === 'mine' && (
                      <>
                        <button
                          title="Share"
                          onClick={() => openShareModal(file)}
                          style={s.btnSm('#3B82F620', '#3B82F6')}
                        >🔗 Share</button>
                        <button
                          title="Delete"
                          onClick={() => handleDelete(file.id)}
                          style={s.btnSm('#FEF2F2', '#DC2626')}
                        >✕</button>
                      </>
                    )}
                  </>
                )}
                {file.type === 'folder' && tab === 'mine' && (
                  <button
                    onClick={() => enterFolder(file)}
                    style={s.btnSm('#F1F5F9', '#64748B')}
                  >Open →</button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* ════════ EDITOR MODAL ════════ */}
        {editorTarget && (
          <div style={s.overlay} onClick={() => !editorSaving && setEditorTarget(null)}>
            <div style={{ ...s.modal, width: 700, maxWidth: '95vw' }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 800, color: '#F1F5F9', margin: 0 }}>
                    {editorPermission === 'write' || tab === 'mine' ? '✏️ ' : '👁 '}{editorTarget.name}
                  </h2>
                  <span style={{ fontSize: 12, color: '#64748B' }}>
                    {editorPermission === 'read' && tab !== 'mine' ? 'View only' : 'Editable'}
                  </span>
                </div>
                <button onClick={() => setEditorTarget(null)}
                  style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748B' }}>✕</button>
              </div>

              {editorError && (
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '10px 14px', marginBottom: 12, fontSize: 13, color: '#DC2626' }}>
                  {editorError}
                </div>
              )}

              {editorLoading ? (
                <div style={{ textAlign: 'center', padding: 48, color: '#64748B' }}>⏳ Loading file…</div>
              ) : (
                <textarea
                  value={editorContent}
                  onChange={e => setEditorContent(e.target.value)}
                  readOnly={editorPermission === 'read' && tab !== 'mine'}
                  style={{
                    width: '100%', height: 400, fontFamily: 'monospace', fontSize: 13,
                    padding: 14, border: '1px solid #CBD5E1', borderRadius: 8,
                    resize: 'vertical', outline: 'none', boxSizing: 'border-box',
                    background: editorPermission === 'read' && tab !== 'mine' ? '#0F1117' : '#1A1D27',
                    color: '#F1F5F9', lineHeight: 1.6,
                  }}
                />
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                <button onClick={() => setEditorTarget(null)} style={s.btn('#F1F5F9', '#64748B')}>
                  Close
                </button>
                {(editorPermission === 'write' || tab === 'mine') && (
                  <button
                    onClick={saveEditor}
                    disabled={editorSaving || editorLoading}
                    style={{ ...s.btn(), opacity: editorSaving ? 0.5 : 1 }}
                  >
                    {editorSaving ? 'Saving…' : '💾 Save'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ════════ SHARE MODAL ════════ */}
        {shareTarget && (
          <div style={s.overlay} onClick={() => setShareTarget(null)}>
            <div style={s.modal} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: '#F1F5F9', margin: 0 }}>
                  Share "{shareTarget.name}"
                </h2>
                <button onClick={() => setShareTarget(null)}
                  style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748B' }}>✕</button>
              </div>

              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <input
                  type="text"
                  placeholder="Enter username or email…"
                  value={shareInput}
                  onChange={e => setShareInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleShare()}
                  style={{ ...s.input, flex: 1 }}
                />
                <select
                  value={sharePerm}
                  onChange={e => setSharePerm(e.target.value as 'read' | 'write')}
                  style={s.select}
                >
                  <option value="read">Can view</option>
                  <option value="write">Can edit</option>
                </select>
                <button
                  onClick={handleShare}
                  disabled={shareLoading || !shareInput.trim()}
                  style={{ ...s.btn(), opacity: shareLoading || !shareInput.trim() ? 0.5 : 1 }}
                >
                  {shareLoading ? '…' : 'Share'}
                </button>
              </div>

              {shareError && (
                <div style={{
                  background: '#FEF2F2', border: '1px solid #FECACA',
                  borderRadius: 8, padding: '10px 14px', marginBottom: 14,
                  fontSize: 13, color: '#DC2626',
                }}>
                  {shareError}
                </div>
              )}

              <div style={{ marginTop: 20 }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  People with access
                </h3>
                {permsLoading ? (
                  <p style={{ fontSize: 13, color: '#64748B' }}>Loading…</p>
                ) : permissions.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#64748B' }}>Not shared with anyone yet.</p>
                ) : permissions.map(perm => (
                  <div key={perm.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 0', borderBottom: '1px solid #2E3347',
                  }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#F1F5F9' }}>{perm.username}</div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>{perm.email}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ ...s.badge(perm.permission === 'write' ? '#D1FAE5' : '#DBEAFE'), color: perm.permission === 'write' ? '#065F46' : '#1D4ED8' }}>
                        {perm.permission === 'write' ? 'Can edit' : 'Can view'}
                      </span>
                      <button
                        onClick={() => handleRevoke(shareTarget.id, perm.granted_to)}
                        style={s.btnSm('#FEF2F2', '#DC2626')}
                      >Revoke</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ════════ NEW FOLDER MODAL ════════ */}
        {showNewFolder && (
          <div style={s.overlay} onClick={() => { setShowNewFolder(false); setNewFolderName(''); }}>
            <div style={{ ...s.modal, width: 380 }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: '#F1F5F9', margin: 0 }}>New Folder</h2>
                <button onClick={() => { setShowNewFolder(false); setNewFolderName(''); }}
                  style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748B' }}>✕</button>
              </div>
              <input
                autoFocus
                type="text"
                placeholder="Folder name…"
                value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
                style={{ ...s.input, marginBottom: 16 }}
              />
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  onClick={() => { setShowNewFolder(false); setNewFolderName(''); }}
                  style={s.btn('#F1F5F9', '#64748B')}
                >Cancel</button>
                <button
                  onClick={handleCreateFolder}
                  disabled={!newFolderName.trim() || folderCreating}
                  style={{ ...s.btn(), opacity: !newFolderName.trim() || folderCreating ? 0.5 : 1 }}
                >
                  {folderCreating ? 'Creating…' : 'Create Folder'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ════════ UPLOAD MODAL ════════ */}
        {showUpload && (
          <div style={s.overlay} onClick={() => { if (!upload.uploading) { setShowUpload(false); resetUpload(); } }}>
            <div style={{ ...s.modal, width: 480 }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: '#F1F5F9', margin: 0 }}>Upload File</h2>
                <button onClick={() => { if (!upload.uploading) { setShowUpload(false); resetUpload(); } }}
                  style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748B' }}>✕</button>
              </div>

              {upload.status !== 'uploading' && upload.status !== 'success' && (
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('file-input')?.click()}
                  style={{
                    border: `2px dashed ${dragOver ? '#3B82F6' : upload.file ? '#10B981' : '#2E3347'}`,
                    borderRadius: 12, padding: '32px 20px', textAlign: 'center',
                    background: dragOver ? '#3B82F620' : upload.file ? '#F0FDF4' : '#0F1117',
                    marginBottom: 20, cursor: 'pointer', transition: 'all .2s',
                  }}
                >
                  <div style={{ fontSize: 36, marginBottom: 8 }}>{upload.file ? '✅' : '📁'}</div>
                  {upload.file ? (
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#F1F5F9' }}>{upload.file.name}</div>
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                        {formatSize(upload.file.size)}
                        {upload.file.size > SMALL_FILE_LIMIT && (
                          <span style={{ color: '#3B82F6', marginLeft: 8 }}>
                            (Chunked — {Math.ceil(upload.file.size / CHUNK_SIZE)} chunks)
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#64748B' }}>Drop file here or click to browse</div>
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>Files over 10 MB use chunked transfer</div>
                    </div>
                  )}
                  <input id="file-input" type="file" style={{ display: 'none' }}
                    onChange={e => { const f = e.target.files?.[0]; if (f) setUpload(u => ({ ...u, file: f, status: 'idle', progress: 0, error: '' })); }} />
                </div>
              )}

              {(upload.status === 'uploading' || upload.status === 'success') && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 600, color: '#F1F5F9' }}>
                      {upload.status === 'success' ? '✅ Upload complete!' : `Uploading… ${upload.progress}%`}
                    </span>
                    {upload.totalChunks > 0 && upload.status === 'uploading' && (
                      <span style={{ fontSize: 12, color: '#64748B' }}>
                        Chunk {upload.currentChunk}/{upload.totalChunks} · {upload.speed}
                      </span>
                    )}
                  </div>
                  <div style={{ background: '#F1F5F9', borderRadius: 999, height: 10, overflow: 'hidden' }}>
                    <div style={{
                      width: `${upload.progress}%`, height: '100%',
                      background: upload.status === 'success' ? '#10B981' : '#3B82F6',
                      borderRadius: 999, transition: 'width .3s',
                    }} />
                  </div>
                </div>
              )}

              {upload.status === 'error' && (
                <div style={{
                  background: '#FEF2F2', border: '1px solid #FECACA',
                  borderRadius: 8, padding: '12px 16px', marginBottom: 16,
                }}>
                  <div style={{ fontSize: 14, color: '#DC2626', fontWeight: 600 }}>Upload failed</div>
                  <div style={{ fontSize: 13, color: '#EF4444', marginTop: 2 }}>{upload.error}</div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                {upload.status === 'error' && (
                  <button onClick={startUpload} style={s.btn()}>Retry</button>
                )}
                {upload.status === 'idle' && upload.file && (
                  <button onClick={startUpload} style={s.btn()}>Start Upload</button>
                )}
                {!upload.uploading && upload.status !== 'success' && (
                  <button onClick={() => { setShowUpload(false); resetUpload(); }} style={s.btn('#F1F5F9', '#64748B')}>
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </Layout>
  );
}

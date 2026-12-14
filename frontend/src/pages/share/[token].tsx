import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

const API = typeof window !== 'undefined' ? 'http://' + window.location.hostname + ':3001' : 'http://localhost:3001';

export default function ShareAccessPage() {
  const router = useRouter();
  const { token } = router.query;
  const [status, setStatus] = useState<'loading' | 'ready' | 'expired' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    setStatus('ready');
  }, [token]);

  const handleDownload = () => {
    if (!token) return;
    window.location.href = `${API}/api/share/public/${token}`;
  };

  return (
    <div style={{
      minHeight: '100vh', background: '#F9FAFB',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, padding: '48px 40px',
        width: 400, textAlign: 'center',
        border: '1px solid #E5E7EB',
        boxShadow: '0 4px 24px rgba(0,0,0,0.06)'
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>Ã°Å¸â€œÂ</div>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111827', margin: '0 0 8px 0' }}>
          Shared File
        </h1>
        <p style={{ fontSize: 14, color: '#6B7280', margin: '0 0 32px 0' }}>
          Someone shared a file with you via Smart NAS
        </p>

        {status === 'loading' && (
          <div style={{ color: '#6B7280', fontSize: 14 }}>Loading...</div>
        )}

        {status === 'ready' && (
          <button onClick={handleDownload} style={{
            width: '100%', padding: '12px 24px',
            background: '#3B82F6', color: '#fff',
            border: 'none', borderRadius: 8, fontSize: 15,
            fontWeight: 600, cursor: 'pointer'
          }}>
            Ã¢Â¬â€¡ Download File
          </button>
        )}

        {status === 'expired' && (
          <div style={{
            background: '#FEF2F2', border: '1px solid #FECACA',
            borderRadius: 8, padding: '12px 16px', color: '#DC2626',
            fontSize: 14, fontWeight: 500
          }}>
            This share link has expired or reached its download limit.
          </div>
        )}

        <p style={{ fontSize: 12, color: '#9CA3AF', marginTop: 24 }}>
          Powered by Smart NAS System
        </p>
      </div>
    </div>
  );
}

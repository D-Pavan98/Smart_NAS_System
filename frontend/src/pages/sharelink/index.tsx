import { useState, useEffect } from 'react';
import Layout from '../../components/Layout';

const API = typeof window !== 'undefined' ? 'http://' + window.location.hostname + ':3001' : 'http://localhost:3001';

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function ShareLinkPage() {
  const [data, setData] = useState<{
    ip: string;
    frontendUrl: string;
    backendUrl: string;
    frontendPort: number;
    backendPort: number | string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState<'frontend' | 'backend' | null>(null);

  useEffect(() => {
    const fetchLink = async () => {
      try {
        const res = await fetch(`${API}/api/network/share-link`, { headers: authHeaders() });
        if (!res.ok) throw new Error('Failed to fetch network info');
        const json = await res.json();
        setData(json);
      } catch (err: any) {
        setError(err.message || 'Failed to detect IP');
      } finally {
        setLoading(false);
      }
    };
    fetchLink();
  }, []);

  const copyToClipboard = (text: string, type: 'frontend' | 'backend') => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <Layout>
      <div style={{ padding: '28px 32px', minHeight: '100vh', background: '#0F1117' }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: '#F1F5F9', margin: 0 }}>
            🔗 Share Your NAS
          </h1>
          <p style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>
            Share these links with anyone on the same WiFi network to access your NAS system
          </p>
        </div>

        {loading && (
          <div style={{ background: '#1A1D27', border: '1px solid #E2E8F0', borderRadius: 14, padding: 48, textAlign: 'center', color: '#64748B' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
            Detecting your network IP...
          </div>
        )}

        {error && (
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 14, padding: 24, color: '#DC2626', fontSize: 14 }}>
            ❌ {error}
          </div>
        )}

        {data && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* IP Info Card */}
            <div style={{ background: '#1A1D27', border: '1px solid #E2E8F0', borderRadius: 14, padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <div style={{ background: '#3B82F620', borderRadius: 10, padding: 10 }}>
                  <span style={{ fontSize: 22 }}>🖥️</span>
                </div>
                <div>
                  <div style={{ fontSize: 13, color: '#64748B', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Your Local IP Address</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#F1F5F9', fontFamily: 'monospace' }}>{data.ip}</div>
                </div>
              </div>
              <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
                Anyone connected to the same WiFi can use the links below to access your NAS
              </p>
            </div>

            {/* Frontend Link Card */}
            <div style={{ background: '#1A1D27', border: '2px solid #3B82F6', borderRadius: 14, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ background: '#3B82F6', color: '#1A1D27', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>PRIMARY</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#F1F5F9' }}>Frontend (Website)</span>
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', margin: 0 }}>Share this link — users open this in their browser</p>
                </div>
                <span style={{ fontSize: 24 }}>🌐</span>
              </div>

              <div style={{ background: '#0F1117', border: '1px solid #E2E8F0', borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, color: '#1D4ED8' }}>{data.frontendUrl}</span>
                <button
                  onClick={() => copyToClipboard(data.frontendUrl, 'frontend')}
                  style={{
                    background: copied === 'frontend' ? '#10B981' : '#3B82F6',
                    color: '#1A1D27', border: 'none', borderRadius: 8,
                    padding: '8px 16px', fontSize: 13, fontWeight: 600,
                    cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background .2s'
                  }}
                >
                  {copied === 'frontend' ? '✅ Copied!' : '📋 Copy Link'}
                </button>
              </div>

              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <a
                  href={data.frontendUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 13, color: '#3B82F6', textDecoration: 'none', fontWeight: 600 }}
                >
                  → Open in new tab
                </a>
              </div>
            </div>

            {/* Backend Link Card */}
            <div style={{ background: '#1A1D27', border: '1px solid #E2E8F0', borderRadius: 14, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ background: '#8B5CF6', color: '#1A1D27', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>API</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#F1F5F9' }}>Backend (API Server)</span>
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', margin: 0 }}>Update this in your frontend pages if needed</p>
                </div>
                <span style={{ fontSize: 24 }}>⚙️</span>
              </div>

              <div style={{ background: '#0F1117', border: '1px solid #E2E8F0', borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, color: '#7C3AED' }}>{data.backendUrl}</span>
                <button
                  onClick={() => copyToClipboard(data.backendUrl, 'backend')}
                  style={{
                    background: copied === 'backend' ? '#10B981' : '#8B5CF6',
                    color: '#1A1D27', border: 'none', borderRadius: 8,
                    padding: '8px 16px', fontSize: 13, fontWeight: 600,
                    cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background .2s'
                  }}
                >
                  {copied === 'backend' ? '✅ Copied!' : '📋 Copy Link'}
                </button>
              </div>
            </div>

            {/* Instructions Card */}
            <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 14, padding: 24 }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: '#15803D', margin: '0 0 12px 0' }}>📋 How to share with others on the same WiFi</h3>
              <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  'Make sure both devices are connected to the same WiFi network',
                  `Copy the Frontend link: ${data.frontendUrl}`,
                  'Send it via WhatsApp, email, or any messaging app',
                  'The other person opens it in their browser — done!',
                ].map((step, i) => (
                  <li key={i} style={{ fontSize: 13, color: '#166534' }}>{step}</li>
                ))}
              </ol>
            </div>

          </div>
        )}
      </div>
    </Layout>
  );
}

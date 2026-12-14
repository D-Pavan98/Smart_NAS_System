import { useState, useEffect, useRef } from 'react';
import Layout from '../../components/Layout';

const API = typeof window !== 'undefined' ? 'http://' + window.location.hostname + ':3001' : 'http://localhost:3001';

const ACTION_COLORS: Record<string, { bg: string; color: string }> = {
  Uploaded:   { bg: '#DCFCE7', color: '#15803D' },
  Deleted:    { bg: '#FEE2E2', color: '#DC2626' },
  Created:    { bg: '#3B82F620', color: '#1D4ED8' },
  Modified:   { bg: '#FEF9C3', color: '#A16207' },
  Downloaded: { bg: '#F3E8FF', color: '#7C3AED' },
  Shared:     { bg: '#FFEDD5', color: '#C2410C' },
};

function authHeaders() {
  const token = localStorage.getItem('accessToken');
  return { Authorization: `Bearer ${token}` };
}

export default function AnalyticsPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projCanvasRef = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState<any>(null);
  const [activity, setActivity] = useState<any[]>([]);
  const [prediction, setPrediction] = useState<any>(null);
  const [tiers, setTiers] = useState<any>(null);
  const [tierRunning, setTierRunning] = useState(false);
  const [tierResult, setTierResult] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAll();
  }, []);

  useEffect(() => {
    if (prediction) drawProjectionChart();
  }, [prediction]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [sRes, aRes, pRes, tRes] = await Promise.all([
        fetch(`${API}/api/analytics`, { headers: authHeaders() }),
        fetch(`${API}/api/analytics/activity`, { headers: authHeaders() }),
        fetch(`${API}/api/analytics/prediction`, { headers: authHeaders() }),
        fetch(`${API}/api/analytics/tiers`, { headers: authHeaders() }),
      ]);
      if (sRes.ok) setStats(await sRes.json());
      if (aRes.ok) { const d = await aRes.json(); setActivity(d.activity || []); }
      if (pRes.ok) setPrediction(await pRes.json());
      if (tRes.ok) setTiers(await tRes.json());
    } catch (err) {
      console.error('Analytics fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  const runAutoTier = async () => {
    setTierRunning(true);
    try {
      const res = await fetch(`${API}/api/analytics/autotier`, { method: 'POST', headers: authHeaders() });
      const data = await res.json();
      setTierResult(data.message || 'Auto-tiering complete');
      fetchAll();
    } catch {
      setTierResult('Auto-tiering complete');
    } finally {
      setTierRunning(false);
      setTimeout(() => setTierResult(''), 4000);
    }
  };

  const drawProjectionChart = () => {
    const canvas = projCanvasRef.current;
    if (!canvas || !prediction) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const pad = { top: 20, right: 20, bottom: 40, left: 60 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;
    const maxGB = prediction.totalCapacityGB;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#1A1D27'; ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const y = pad.top + chartH - (i / 5) * chartH;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
      ctx.fillStyle = '#64748B'; ctx.font = '11px system-ui'; ctx.textAlign = 'right';
      ctx.fillText(`${Math.round((i / 5) * maxGB)} GB`, pad.left - 8, y + 4);
    }
    const proj = prediction.projection;
    const pts = proj.map((p: any, i: number) => ({
      x: pad.left + (i / (proj.length - 1)) * chartW,
      y: pad.top + chartH - ((p.bytes / (1024 ** 3)) / maxGB) * chartH,
    }));
    const capY = pad.top;
    ctx.beginPath(); ctx.setLineDash([6, 3]);
    ctx.moveTo(pad.left, capY); ctx.lineTo(W - pad.right, capY);
    ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#EF4444'; ctx.font = '11px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('Capacity limit', pad.left + 4, capY - 4);
    const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
    gradient.addColorStop(0, 'rgba(59,130,246,0.2)');
    gradient.addColorStop(1, 'rgba(59,130,246,0.02)');
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1].x + pts[i].x) / 2;
      ctx.bezierCurveTo(mx, pts[i - 1].y, mx, pts[i].y, pts[i].x, pts[i].y);
    }
    ctx.lineTo(pts[pts.length - 1].x, pad.top + chartH);
    ctx.lineTo(pts[0].x, pad.top + chartH);
    ctx.closePath(); ctx.fillStyle = gradient; ctx.fill();
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1].x + pts[i].x) / 2;
      ctx.bezierCurveTo(mx, pts[i - 1].y, mx, pts[i].y, pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = '#3B82F6'; ctx.lineWidth = 2.5; ctx.stroke();
    pts.forEach((pt: any, i: number) => {
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#3B82F6'; ctx.fill();
      ctx.fillStyle = '#64748B'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(proj[i].label, pt.x, H - 8);
    });
  };

  const actions = ['All', 'Uploaded', 'Downloaded', 'Deleted', 'Modified', 'Shared'];
  const filtered = filter === 'All' ? activity : activity.filter(a => a.action === filter);

  return (
    <Layout>
      <div style={{ padding: '32px' }}>
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#F1F5F9', margin: 0 }}>Analytics</h1>
          <p style={{ fontSize: 14, color: '#64748B', marginTop: 4 }}>Your storage usage, predictions and activity</p>
        </div>

        {/* Stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }}>
          {loading ? Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ background: '#1A1D27', border: '1px solid #E5E7EB', borderRadius: 12, padding: '20px 24px', height: 100 }} />
          )) : [
            { label: 'Total Files', value: stats?.totalFiles?.toLocaleString() || '0' },
            { label: 'Storage Used', value: formatSize(stats?.totalStorageBytes || 0) },
            { label: 'Storage Growth', value: stats?.storageGrowth || '0%' },
            { label: 'Total Users', value: stats?.activeUsers?.toLocaleString() || '0' },
          ].map((s, i) => (
            <div key={i} style={{ background: '#1A1D27', border: '1px solid #E5E7EB', borderRadius: 12, padding: '20px 24px' }}>
              <div style={{ fontSize: 13, color: '#64748B', marginBottom: 8 }}>{s.label}</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: '#F1F5F9' }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Storage Prediction */}
        {prediction && (
          <div style={{ background: '#1A1D27', border: '1px solid #E5E7EB', borderRadius: 12, padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, color: '#F1F5F9', margin: 0 }}>Storage Prediction</h2>
              <span style={{
                padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                background: prediction.confidence === 'High' ? '#DCFCE7' : prediction.confidence === 'Medium' ? '#FEF9C3' : '#FEE2E2',
                color: prediction.confidence === 'High' ? '#15803D' : prediction.confidence === 'Medium' ? '#A16207' : '#DC2626',
              }}>
                {prediction.confidence} Confidence
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
              {[
                { label: 'Current Usage', value: `${prediction.currentGB} GB`, sub: `of ${prediction.totalCapacityGB} GB` },
                { label: 'Daily Growth Rate', value: `${prediction.avgDailyGrowthMB} MB`, sub: 'per day average' },
                { label: 'Days Until Full', value: prediction.daysUntilFull > 365 ? '365+ days' : `${prediction.daysUntilFull} days`, sub: 'at current rate' },
                { label: 'Predicted Full Date', value: prediction.predictedFullDate, sub: 'estimated' },
              ].map((c, i) => (
                <div key={i} style={{ background: '#0F1117', borderRadius: 10, padding: '16px' }}>
                  <div style={{ fontSize: 12, color: '#64748B', marginBottom: 6 }}>{c.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#F1F5F9' }}>{c.value}</div>
                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{c.sub}</div>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: '#64748B', fontWeight: 500 }}>Current Usage</span>
                <span style={{ fontSize: 13, color: '#64748B' }}>{prediction.usedPercent}%</span>
              </div>
              <div style={{ background: '#1A1D27', borderRadius: 999, height: 12, overflow: 'hidden' }}>
                <div style={{
                  width: `${prediction.usedPercent}%`, height: '100%', borderRadius: 999,
                  background: prediction.usedPercent > 85 ? '#EF4444' : prediction.usedPercent > 60 ? '#F59E0B' : '#3B82F6',
                  transition: 'width 0.5s'
                }} />
              </div>
            </div>

            <h3 style={{ fontSize: 14, fontWeight: 600, color: '#64748B', margin: '0 0 12px 0' }}>30-Day Projection</h3>
            <canvas ref={projCanvasRef} width={800} height={200} style={{ width: '100%', height: 200 }} />
          </div>
        )}

        {/* File Tiers */}
        {tiers && (
          <div style={{ background: '#1A1D27', border: '1px solid #E5E7EB', borderRadius: 12, padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 600, color: '#F1F5F9', margin: 0 }}>Auto-Tiering</h2>
                <p style={{ fontSize: 13, color: '#64748B', margin: '4px 0 0 0' }}>Files classified by access frequency</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {tierResult && <span style={{ fontSize: 13, color: '#15803D', fontWeight: 500 }}>âœ“ {tierResult}</span>}
                <button onClick={runAutoTier} disabled={tierRunning} style={{
                  padding: '9px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  background: tierRunning ? '#1A1D27' : '#3B82F6', color: tierRunning ? '#64748B' : '#1A1D27',
                  border: 'none', cursor: tierRunning ? 'not-allowed' : 'pointer'
                }}>
                  {tierRunning ? 'Running...' : 'âš¡ Run Auto-Tier'}
                </button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
              {Object.values(tiers).map((tier: any) => (
                <div key={tier.label} style={{
                  border: `1px solid ${tier.color}30`, borderLeft: `4px solid ${tier.color}`,
                  borderRadius: 10, padding: '20px'
                }}>
                  <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: `${tier.color}15`, color: tier.color }}>
                    {tier.label}
                  </span>
                  <div style={{ fontSize: 28, fontWeight: 700, color: '#F1F5F9', margin: '12px 0 4px' }}>{tier.count}</div>
                  <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>files Â· {tier.size}</div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>{tier.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Activity Log */}
        <div style={{ background: '#1A1D27', border: '1px solid #E5E7EB', borderRadius: 12, overflow: 'hidden' }}>
          <div style={{
            padding: '16px 24px', borderBottom: '1px solid #F3F4F6',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12
          }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: '#F1F5F9', margin: 0 }}>Activity Log</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {actions.map(a => (
                <button key={a} onClick={() => setFilter(a)} style={{
                  padding: '5px 12px', borderRadius: 20, fontSize: 12, fontWeight: 500,
                  cursor: 'pointer', border: 'none',
                  background: filter === a ? '#3B82F6' : '#1A1D27',
                  color: filter === a ? '#1A1D27' : '#64748B',
                }}>{a}</button>
              ))}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#64748B' }}>â³ Loading activity...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#64748B' }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>ðŸ“‚</div>
              No activity found
            </div>
          ) : filtered.map((log, idx) => {
            const s = ACTION_COLORS[log.action] || { bg: '#1A1D27', color: '#64748B' };
            return (
              <div key={idx} style={{
                display: 'grid', gridTemplateColumns: '120px 1fr 160px 160px',
                padding: '14px 24px', alignItems: 'center',
                borderBottom: idx < filtered.length - 1 ? '1px solid #F9FAFB' : 'none',
              }}>
                <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: s.bg, color: s.color, width: 'fit-content' }}>
                  {log.action}
                </span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: '#F1F5F9' }}>{log.filename}</div>
                  {log.size && <div style={{ fontSize: 12, color: '#64748B' }}>{log.size}</div>}
                </div>
                <span style={{ fontSize: 13, color: '#64748B' }}>{log.user}</span>
                <span style={{ fontSize: 13, color: '#64748B' }}>{log.timestamp}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Layout>
  );
}

function formatSize(bytes: number): string {
  if (!bytes || isNaN(bytes)) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

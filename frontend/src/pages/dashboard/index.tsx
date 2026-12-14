import Head from 'next/head';
import Layout from '../../components/Layout';
import { useState, useEffect } from 'react';

const API = typeof window !== 'undefined' ? 'http://' + window.location.hostname + ':3001' : 'http://localhost:3001';

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatSize(bytes: number): string {
  if (!bytes || isNaN(bytes)) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [activity, setActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, actRes] = await Promise.all([
          fetch(`${API}/api/analytics`, { headers: authHeaders() }),
          fetch(`${API}/api/analytics/activity`, { headers: authHeaders() }),
        ]);
        if (statsRes.ok) setStats(await statsRes.json());
        if (actRes.ok) {
          const d = await actRes.json();
          setActivity(d.activity || []);
        }
      } catch (err) {
        console.error('Dashboard fetch error', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const statCards = stats ? [
    { name: 'Total Files', stat: stats.totalFiles?.toLocaleString() || '0', icon: 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z' },
    { name: 'Storage Used', stat: formatSize(stats.totalStorageBytes || 0), icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4' },
    { name: 'Storage Growth', stat: stats.storageGrowth || '0%', icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6' },
    { name: 'Total Users', stat: stats.activeUsers?.toLocaleString() || '0', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0' },
  ] : [];

  return (
    <Layout>
      <Head>
        <title>Dashboard - Smart Adaptive NAS</title>
      </Head>

      <div className="py-6 sm:px-6 lg:px-8">
        <div className="px-4 pb-6 sm:px-0">
          <h1 className="text-2xl font-bold text-slate-100">Dashboard Overview</h1>
          <p className="text-sm text-slate-400 mt-1">Your personal NAS stats</p>
        </div>

        <div className="px-4 sm:px-0">
          {/* Stats */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-[#1A1D27] border border-[#2E3347] rounded-xl p-5 animate-pulse">
                  <div className="h-4 bg-[#2E3347] rounded w-2/3 mb-4"></div>
                  <div className="h-8 bg-[#2E3347] rounded w-1/2"></div>
                </div>
              ))
            ) : statCards.map((item) => (
              <div key={item.name} className="bg-[#1A1D27] border border-[#2E3347] rounded-xl p-5 flex flex-col justify-between">
                <div className="flex items-center">
                  <div className="h-12 w-12 rounded-xl bg-[#3B82F6]/10 text-blue-600 flex items-center justify-center border border-blue-100 flex-shrink-0">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                    </svg>
                  </div>
                  <div className="ml-4">
                    <dt className="text-sm font-medium text-slate-400">{item.name}</dt>
                    <dd className="text-2xl font-bold text-slate-100">{item.stat}</dd>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Recent Activity */}
          <div className="mt-4">
            <h2 className="text-lg font-semibold text-slate-100 mb-4">Recent Activity</h2>
            <div className="bg-[#1A1D27] shadow-sm rounded-xl border border-[#2E3347] overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-slate-500">â³ Loading activity...</div>
              ) : activity.length === 0 ? (
                <div className="p-8 text-center text-slate-500">
                  <div className="text-3xl mb-2">ðŸ“‚</div>
                  No activity yet â€” upload your first file!
                </div>
              ) : (
                <ul role="list" className="divide-y divide-[#2E3347]">
                  {activity.map((item, idx) => (
                    <li key={idx} className="hover:bg-[#0F1117] transition duration-150">
                      <div className="px-4 py-4 sm:px-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="h-2 w-2 rounded-full bg-[#3B82F6]/100 mr-3"></div>
                            <p className="text-sm font-medium text-blue-600 truncate">
                              {item.action}{' '}
                              <span className="text-slate-100 font-normal">"{item.filename}"</span>
                            </p>
                          </div>
                          <div className="ml-2 flex-shrink-0">
                            <p className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-[#22263A] text-slate-300">
                              {item.user}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 ml-5 flex items-center gap-4 text-sm text-slate-400">
                          <span className="flex items-center gap-1">
                            <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            {item.timestamp}
                          </span>
                          {item.size && <span>{item.size}</span>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

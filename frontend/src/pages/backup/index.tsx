import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Layout from '../../components/Layout';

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

function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleString();
  } catch {
    return dateStr;
  }
}

interface BackupRecord {
  id: string;
  name: string;
  status: string;
  fileSize?: number;
  file_size?: number;
  createdAt?: string;
  created_at?: string;
  completedAt?: string;
  completed_at?: string;
}

interface ScheduledRecord {
  id: string;
  name: string;
  schedule: string;
  enabled?: boolean;
  is_enabled?: boolean;
  nextRun?: string;
  next_run?: string;
}

export default function Backup() {
  const [activeTab, setActiveTab] = useState<'history' | 'scheduled'>('history');
  const [history, setHistory] = useState<BackupRecord[]>([]);
  const [scheduled, setScheduled] = useState<ScheduledRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState('');
  const [stats, setStats] = useState({ total: 0, completed: 0, failed: 0, scheduledCount: 0, totalSize: 0 });

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [backupsRes, scheduledRes] = await Promise.all([
        fetch(`${API}/api/backup`, { headers: authHeaders() }),
        fetch(`${API}/api/backup/scheduled`, { headers: authHeaders() }),
      ]);

      if (backupsRes.ok) {
        const data = await backupsRes.json();
        const backups: BackupRecord[] = data.data?.backups || data.data || data.backups || [];
        setHistory(backups);

        // Calculate stats
        const completed = backups.filter((b: BackupRecord) => b.status === 'completed').length;
        const failed = backups.filter((b: BackupRecord) => b.status === 'failed').length;
        const totalSize = backups.reduce((sum: number, b: BackupRecord) => sum + (b.total_size || b.fileSize || b.file_size || 0), 0);
        setStats(s => ({ ...s, total: backups.length, completed, failed, totalSize }));
      }

      if (scheduledRes.ok) {
        const data = await scheduledRes.json();
        const sched: ScheduledRecord[] = data.data || data.scheduled || [];
        setScheduled(sched);
        setStats(s => ({ ...s, scheduledCount: sched.filter((x: ScheduledRecord) => x.enabled || x.is_enabled).length }));
      }
    } catch (err) {
      console.error('Backup fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreating(true);
    setCreateMsg('');
    try {
      const res = await fetch(`${API}/api/backup/create`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `Manual Backup ${new Date().toLocaleString()}`, compression: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Backup failed');
      setCreateMsg('✅ Backup started successfully!');
      setTimeout(() => { fetchAll(); setCreateMsg(''); }, 3000);
    } catch (err: any) {
      setCreateMsg(`❌ ${err.message || 'Backup failed'}`);
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (id: string) => {
    if (!confirm('Restore this backup?')) return;
    try {
      const res = await fetch(`${API}/api/backup/restore/${id}`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) alert('Restore started successfully');
      else alert('Restore failed');
    } catch {
      alert('Restore failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this backup?')) return;
    try {
      await fetch(`${API}/api/backup/${id}`, { method: 'DELETE', headers: authHeaders() });
      setHistory(h => h.filter(b => b.id !== id));
    } catch {
      alert('Delete failed');
    }
  };

  const toggleSchedule = async (id: string, current: boolean) => {
    try {
      await fetch(`${API}/api/backup/scheduled/${id}`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !current }),
      });
      setScheduled(s => s.map(x => x.id === id ? { ...x, enabled: !current, is_enabled: !current } : x));
    } catch {
      alert('Failed to toggle schedule');
    }
  };

  const getStatusStyle = (status: string) => {
    if (status === 'completed') return { bg: 'bg-[#10B981]/20', text: 'text-green-800', label: 'Completed' };
    if (status === 'failed') return { bg: 'bg-[#EF4444]/20', text: 'text-red-800', label: 'Failed' };
    if (status === 'in_progress') return { bg: 'bg-[#F59E0B]/20', text: 'text-yellow-800', label: 'In Progress' };
    return { bg: 'bg-[#22263A]', text: 'text-slate-100', label: status };
  };

  return (
    <Layout>
      <Head>
        <title>Backup Manager - Smart Adaptive NAS</title>
      </Head>

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-100">Backup Manager</h1>
          <div className="flex items-center gap-3">
            {createMsg && (
              <span className="text-sm font-medium" style={{ color: createMsg.startsWith('✅') ? '#15803D' : '#DC2626' }}>
                {createMsg}
              </span>
            )}
            <button
              onClick={handleCreateBackup}
              disabled={creating}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {creating ? '⏳ Creating...' : '+ Create Backup'}
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
          {[
            { label: 'Total Backups', count: stats.total, color: 'text-blue-600' },
            { label: 'Completed', count: stats.completed, color: 'text-green-600' },
            { label: 'Failed', count: stats.failed, color: 'text-red-600' },
            { label: 'Active Schedules', count: stats.scheduledCount, color: 'text-purple-600' },
          ].map((stat, i) => (
            <div key={i} className="bg-[#1A1D27] rounded-xl border border-[#2E3347] p-5 shadow-sm text-center">
              <p className="text-sm font-medium text-slate-400">{stat.label}</p>
              <p className={`mt-2 text-3xl font-bold ${stat.color}`}>{stat.count}</p>
            </div>
          ))}
        </div>

        {/* Storage Usage Bar */}
        {stats.totalSize > 0 && (
          <div className="bg-[#1A1D27] rounded-xl border border-[#2E3347] p-6 mb-8 shadow-sm">
            <div className="flex justify-between items-end mb-2">
              <div>
                <h3 className="text-lg font-medium text-slate-100">Backup Storage Usage</h3>
                <p className="text-sm text-slate-400">{formatSize(stats.totalSize)} used</p>
              </div>
            </div>
            <div className="w-full bg-[#2E3347] rounded-full h-3">
              <div className="bg-[#3B82F6]/100 h-3 rounded-full" style={{ width: `${Math.min((stats.totalSize / (500 * 1024 * 1024 * 1024)) * 100, 100).toFixed(1)}%` }}></div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="border-b border-[#2E3347] mb-6 flex space-x-8">
          <button
            className={`pb-4 text-sm font-medium border-b-2 transition-colors duration-200 ${activeTab === 'history' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            onClick={() => setActiveTab('history')}
          >
            Backup History
          </button>
          <button
            className={`pb-4 text-sm font-medium border-b-2 transition-colors duration-200 ${activeTab === 'scheduled' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            onClick={() => setActiveTab('scheduled')}
          >
            Scheduled Backups
          </button>
        </div>

        {/* Tab Content */}
        <div className="bg-[#1A1D27] rounded-xl border border-[#2E3347] shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-slate-500">⏳ Loading backups...</div>
          ) : activeTab === 'history' ? (
            history.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <div className="text-4xl mb-3">💾</div>
                <p className="font-medium">No backups yet</p>
                <p className="text-sm mt-1">Click "Create Backup" to back up your files</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#2E3347]">
                  <thead className="bg-[#0F1117]">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Size</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-[#1A1D27] divide-y divide-[#2E3347]">
                    {history.map((record) => {
                      const st = getStatusStyle(record.status);
                      return (
                        <tr key={record.id} className="hover:bg-[#0F1117]">
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-100">{record.name}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">
                            {formatDate(record.createdAt || record.created_at || '')}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">
                            {formatSize(record.total_size || record.fileSize || record.file_size || 0)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${st.bg} ${st.text}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium flex justify-end gap-2">
                            {record.status === 'completed' && (
                              <button
                                onClick={() => handleRestore(record.id)}
                                className="text-slate-300 bg-[#22263A] hover:bg-[#2E3347] px-3 py-1.5 rounded-md transition-colors border border-[#2E3347]"
                              >
                                Restore
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(record.id)}
                              className="text-red-600 bg-[#EF4444]/10 hover:bg-[#EF4444]/20 px-3 py-1.5 rounded-md transition-colors"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            scheduled.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <div className="text-4xl mb-3">🗓️</div>
                <p className="font-medium">No scheduled backups</p>
                <p className="text-sm mt-1">Scheduled backups will appear here</p>
              </div>
            ) : (
              <div className="divide-y divide-[#2E3347]">
                {scheduled.map((schedule) => {
                  const isEnabled = schedule.enabled ?? schedule.is_enabled ?? false;
                  return (
                    <div key={schedule.id} className="p-6 flex items-center justify-between hover:bg-[#0F1117]">
                      <div>
                        <h4 className="text-sm font-medium text-slate-100">{schedule.name}</h4>
                        <p className="text-sm text-slate-400 mt-1">Schedule: {schedule.schedule}</p>
                        {(schedule.nextRun || schedule.next_run) && (
                          <p className="text-xs text-slate-500 mt-1">
                            Next Run: {formatDate(schedule.nextRun || schedule.next_run || '')}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => toggleSchedule(schedule.id, isEnabled)}
                        className={`relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 ${isEnabled ? 'bg-blue-600' : 'bg-[#2E3347]'}`}
                      >
                        <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-[#1A1D27] shadow transform ring-0 transition ease-in-out duration-200 ${isEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>
    </Layout>
  );
}

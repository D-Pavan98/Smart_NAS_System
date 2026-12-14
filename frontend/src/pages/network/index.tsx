import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Layout from '../../components/Layout';

interface NetworkStats {
  uploadSpeed: number;
  downloadSpeed: number;
  totalTransferred: number;
  activeConnections: number;
  latency: number;
  history: Array<{ time: number; upload: number; download: number }>;
}

interface Device {
  ip: string;
  lastSeen: string;
  bytesTransferred: number;
  status: 'Active' | 'Idle';
}

const formatSpeed = (bps: number) => {
  if (bps >= 1024 * 1024) return (bps / (1024 * 1024)).toFixed(1) + ' MB/s';
  return (bps / 1024).toFixed(1) + ' KB/s';
};

const formatBytes = (bytes: number) => {
  if (bytes >= 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / 1024).toFixed(1) + ' KB';
};

export default function NetworkMonitor() {
  const [stats, setStats] = useState<NetworkStats | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    const fetchNetworkData = async () => {
      try {
        const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
        const headers = { 'Authorization': `Bearer ${token}` };

        const [statsRes, devRes] = await Promise.all([
          fetch('http://' + (typeof window !== 'undefined' ? window.location.hostname : 'localhost') + ':3001/api/network/stats', { headers }),
          fetch('http://' + (typeof window !== 'undefined' ? window.location.hostname : 'localhost') + ':3001/api/network/devices', { headers })
        ]);

        if (statsRes.ok && devRes.ok) {
          const s = await statsRes.json();
          const d = await devRes.json();
          setStats(s);
          setDevices(d);
        }
      } catch (error) {
        console.warn('Network monitor poll failed', error);
      }
    };

    fetchNetworkData();
    interval = setInterval(fetchNetworkData, 2000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (stats?.history && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvasRef.current.getBoundingClientRect();
      const width = rect.width * dpr;
      const height = rect.height * dpr;

      if (canvasRef.current.width !== width || canvasRef.current.height !== height) {
         canvasRef.current.width = width;
         canvasRef.current.height = height;
         ctx.scale(dpr, dpr);
      } else {
         ctx.clearRect(0, 0, rect.width, rect.height);
      }

      const drawW = rect.width;
      const drawH = rect.height;

      // Draw Grid
      ctx.strokeStyle = '#F3F4F6';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = drawH - (drawH * (i / 4));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(drawW, y);
        ctx.stroke();
      }

      const maxSpeed = Math.max(...stats.history.map(h => Math.max(h.upload, h.download)), 1024 * 1024); // Baseline 1MB/s
      
      const stepX = drawW / (stats.history.length - 1);

      // Draw Download (Green)
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      stats.history.forEach((h, i) => {
        const x = i * stepX;
        const y = drawH - (drawH * (h.download / maxSpeed));
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Draw Upload (Blue)
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      stats.history.forEach((h, i) => {
        const x = i * stepX;
        const y = drawH - (drawH * (h.upload / maxSpeed));
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }, [stats]);

  return (
    <Layout>
      <Head>
        <title>Network Monitor - Smart Adaptive NAS</title>
      </Head>

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-6">
           <h1 className="text-2xl font-bold text-slate-100">Network & Bandwidth Monitor</h1>
           {stats && (
             <div className="flex items-center text-sm text-slate-400 bg-[#1A1D27] px-3 py-1 rounded-full shadow-sm border border-[#2E3347]">
               <span className="w-2 h-2 rounded-full bg-[#10B981]/100 mr-2 animate-pulse"></span>
               {stats.latency}ms latency
             </div>
           )}
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          {[
            { label: 'Current Upload', value: formatSpeed(stats?.uploadSpeed || 0), icon: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12', color: 'text-blue-600', bg: 'bg-[#3B82F6]/10' },
            { label: 'Current Download', value: formatSpeed(stats?.downloadSpeed || 0), icon: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4', color: 'text-green-600', bg: 'bg-[#10B981]/10' },
            { label: 'Total Transferred Today', value: formatBytes(stats?.totalTransferred || 0), icon: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4', color: 'text-purple-600', bg: 'bg-[#8B5CF6]/10' },
            { label: 'Active Connections', value: stats?.activeConnections || 0 + '', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1', color: 'text-yellow-600', bg: 'bg-[#F59E0B]/10' },
          ].map((item, i) => (
            <div key={i} className="bg-[#1A1D27] rounded-xl border border-[#2E3347] p-5 flex flex-col shadow-soft">
              <div className="flex items-center mb-2">
                 <div className={`p-2 rounded-lg ${item.bg} mr-3`}>
                   <svg className={`h-5 w-5 ${item.color}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                   </svg>
                 </div>
                 <p className="text-sm font-medium text-slate-400">{item.label}</p>
              </div>
              <p className="text-2xl font-bold text-slate-100 mt-1">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Real-time Bandwidth Graph */}
        <div className="bg-[#1A1D27] rounded-xl border border-[#2E3347] p-6 mb-8 shadow-sm">
          <div className="flex justify-between items-center mb-4">
             <h2 className="text-lg font-semibold text-slate-100">Real-Time Bandwidth Traffic</h2>
             <div className="flex space-x-4 text-sm font-medium">
               <span className="flex items-center text-blue-600"><div className="w-3 h-3 bg-blue-600 rounded-full mr-1.5"></div>Upload</span>
               <span className="flex items-center text-green-500"><div className="w-3 h-3 bg-[#10B981]/100 rounded-full mr-1.5"></div>Download</span>
             </div>
          </div>
          <div className="relative w-full h-64 border-b border-l border-[#2E3347] p-2">
             <canvas ref={canvasRef} className="w-full h-full" style={{ width: '100%', height: '100%' }} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          
          {/* Protocol Breakdown */}
          <div className="lg:col-span-1 bg-[#1A1D27] rounded-xl border border-[#2E3347] p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-100 mb-6">Protocol Breakdown</h2>
            <div className="space-y-5">
               <div>
                  <div className="flex justify-between text-sm font-medium mb-1">
                    <span className="text-slate-300">HTTP/HTTPS (API)</span>
                    <span className="text-blue-600">82%</span>
                  </div>
                  <div className="w-full bg-[#2E3347] rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '82%' }}></div>
                  </div>
               </div>
               <div>
                  <div className="flex justify-between text-sm font-medium mb-1">
                    <span className="text-slate-300">SMB (Windows Share)</span>
                    <span className="text-purple-600">14%</span>
                  </div>
                  <div className="w-full bg-[#2E3347] rounded-full h-2">
                    <div className="bg-purple-600 h-2 rounded-full" style={{ width: '14%' }}></div>
                  </div>
               </div>
               <div>
                  <div className="flex justify-between text-sm font-medium mb-1">
                    <span className="text-slate-300">FTP (Legacy)</span>
                    <span className="text-yellow-500">4%</span>
                  </div>
                  <div className="w-full bg-[#2E3347] rounded-full h-2">
                    <div className="bg-yellow-400 h-2 rounded-full" style={{ width: '4%' }}></div>
                  </div>
               </div>
            </div>
          </div>

          {/* Connected Devices Table */}
          <div className="lg:col-span-2 bg-[#1A1D27] rounded-xl border border-[#2E3347] shadow-sm overflow-hidden flex flex-col">
            <div className="p-5 border-b border-[#2E3347]">
               <h2 className="text-lg font-semibold text-slate-100">Recent Connected Devices</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              <table className="min-w-full divide-y divide-[#2E3347]">
                <thead className="bg-[#0F1117] sticky top-0">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">IP Address</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Last Seen</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Data Transferred</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-[#1A1D27] divide-y divide-[#2E3347]">
                  {devices.map((dev, i) => (
                    <tr key={i} className="hover:bg-[#0F1117] font-mono text-sm">
                      <td className="px-6 py-4 whitespace-nowrap text-slate-100">{dev.ip}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-slate-400">{new Date(dev.lastSeen).toLocaleTimeString()}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-slate-400">{formatBytes(dev.bytesTransferred)}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${dev.status === 'Active' ? 'bg-[#10B981]/20 text-green-800' : 'bg-[#22263A] text-slate-400'}`}>
                          {dev.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {devices.length === 0 && (
                     <tr><td colSpan={4} className="px-6 py-4 text-center text-slate-500">No active devices monitored...</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </Layout>
  );
}

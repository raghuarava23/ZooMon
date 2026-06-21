import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, Legend
} from 'recharts';
import { CheckCircle2, AlertTriangle, ShieldAlert, FileDown, RefreshCw } from 'lucide-react';
import api from '../lib/api';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface-card border border-surface-border rounded-lg px-3 py-2 shadow-xl text-xs">
      <p className="text-slate-600 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.color }} className="font-semibold">
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}
        </p>
      ))}
    </div>
  );
};

export default function AWIMSAnalyticsPage() {
  const queryClient = useQueryClient();
  const [selectedAnimal, setSelectedAnimal] = useState('');

  // Fetch animals for dropdown
  const { data: animals = [] } = useQuery({
    queryKey: ['analytics_animals'],
    queryFn: async () => {
      const { data } = await api.get('/animals?limit=100');
      // API returns { data: [...], meta: {...} }
      const list = Array.isArray(data) ? data : (data?.data || []);
      if (list.length > 0 && !selectedAnimal) {
        setSelectedAnimal(list[0].animal_id);
      }
      return list;
    },
  });

  // Fetch active alerts
  const { data: alerts = [], isLoading: alertsLoading } = useQuery({
    queryKey: ['awims_alerts_active'],
    queryFn: async () => {
      const { data } = await api.get('/alerts?status=active&limit=50');
      return data?.data || [];
    },
    refetchInterval: 8000,
  });

  // Fetch telemetry data for selected animal
  const { data: chartData = [], isLoading: telLoading, refetch: refetchTelemetry } = useQuery({
    queryKey: ['telemetry_chart', selectedAnimal],
    queryFn: async () => {
      if (!selectedAnimal) return [];
      const { data } = await api.get(`/telemetry/animal/${selectedAnimal}?limit=80`);
      const readings = data?.readings || [];

      // Group readings by time bucket (every 10 seconds to reduce clutter)
      const buckets = {};
      readings.forEach(r => {
        const d = new Date(r.recorded_at);
        const key = `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${Math.floor(d.getSeconds()/10)*10}`;
        if (!buckets[key]) buckets[key] = { time: key };
        buckets[key][r.sensor?.type || 'Unknown'] = r.value;
      });

      return Object.values(buckets).sort((a, b) => a.time.localeCompare(b.time));
    },
    enabled: !!selectedAnimal,
    refetchInterval: 6000,
  });

  // Resolve alert mutation
  const resolveMutation = useMutation({
    mutationFn: (alertId) => api.post(`/alerts/${alertId}/resolve`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['awims_alerts_active'] }),
  });

  // Export CSV
  const exportCSV = () => {
    if (!chartData.length) return;
    const keys = [...new Set(chartData.flatMap(d => Object.keys(d).filter(k => k !== 'time')))];
    const header = ['Time', ...keys].join(',');
    const rows = chartData.map(d => [d.time, ...keys.map(k => d[k] !== undefined ? Number(d[k]).toFixed(2) : '')].join(','));
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `telemetry_${selectedAnimal}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedAnimalName = animals.find(a => a.animal_id === selectedAnimal)?.name || '';

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Research & Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">Historical telemetry analysis and AWIMS alert management.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* ── Alert Panel (left) ── */}
        <div className="xl:col-span-1 flex flex-col bg-surface-card border border-surface-border rounded-xl overflow-hidden" style={{ maxHeight: '70vh' }}>
          <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-400" />
              <h2 className="font-bold text-slate-800 text-sm">Active Alerts</h2>
            </div>
            {alerts.length > 0 && (
              <span className="bg-red-500/20 text-red-400 text-[10px] font-bold px-2 py-0.5 rounded-full">
                {alerts.length}
              </span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {alertsLoading ? (
              <div className="h-full flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : alerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-2 py-10">
                <CheckCircle2 className="w-10 h-10 opacity-40" />
                <p className="text-sm font-medium">All clear</p>
                <p className="text-xs">No active alerts detected</p>
              </div>
            ) : (
              alerts.map(alert => (
                <div
                  key={alert.alert_id}
                  className={`p-3 rounded-lg border ${
                    alert.severity === 'Critical'
                      ? 'bg-red-500/10 border-red-500/30'
                      : 'bg-orange-500/10 border-orange-500/30'
                  }`}
                >
                  <div className="flex gap-2">
                    <AlertTriangle className={`w-4 h-4 flex-shrink-0 mt-0.5 ${alert.severity === 'Critical' ? 'text-red-400' : 'text-orange-400'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 leading-snug">{alert.message}</p>
                      {alert.animal && (
                        <p className="text-[10px] text-slate-500 mt-1">
                          {alert.animal.name} · {alert.animal.species?.common_name}
                        </p>
                      )}
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        {new Date(alert.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => resolveMutation.mutate(alert.alert_id)}
                    disabled={resolveMutation.isPending}
                    className="mt-2 w-full py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-surface hover:bg-surface-border rounded transition-colors disabled:opacity-50"
                  >
                    Mark Resolved
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ── Charts Panel (right) ── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Controls */}
          <div className="bg-surface-card border border-surface-border rounded-xl p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
              <div>
                <h2 className="font-bold text-slate-800">Telemetry History</h2>
                {selectedAnimalName && <p className="text-xs text-slate-500 mt-0.5">{selectedAnimalName}</p>}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  className="bg-surface border border-surface-border text-slate-700 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-brand-500"
                  value={selectedAnimal}
                  onChange={e => setSelectedAnimal(e.target.value)}
                >
                  {animals.map(a => (
                    <option key={a.animal_id} value={a.animal_id}>
                      {a.name} ({a.species?.common_name})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => refetchTelemetry()}
                  className="p-2 bg-surface border border-surface-border rounded-lg text-slate-600 hover:text-slate-900 hover:bg-surface-border transition-colors"
                  title="Refresh"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${telLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={exportCSV}
                  disabled={!chartData.length}
                  className="flex items-center gap-1.5 px-3 py-2 bg-brand-600/20 border border-brand-500/30 text-brand-300 text-xs rounded-lg hover:bg-brand-600/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <FileDown className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            </div>

            {/* Heart Rate chart */}
            <div className="mb-6">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Heart Rate (BPM)</p>
              {chartData.length === 0 && !telLoading ? (
                <div className="h-36 flex items-center justify-center text-slate-600 text-xs">
                  No telemetry data yet — readings populate every 5 seconds
                </div>
              ) : (
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="time" stroke="#475569" fontSize={9} tickMargin={8} minTickGap={40} />
                      <YAxis stroke="#475569" fontSize={9} domain={['auto', 'auto']} />
                      <Tooltip content={<CustomTooltip />} />
                      <Line type="monotone" dataKey="HeartRate" name="Heart Rate" stroke="#f87171" strokeWidth={2} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Activity chart */}
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Activity Level (%)</p>
              {chartData.length === 0 && !telLoading ? (
                <div className="h-36 flex items-center justify-center text-slate-600 text-xs">
                  No telemetry data yet — readings populate every 5 seconds
                </div>
              ) : (
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4ade80" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#4ade80" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="time" stroke="#475569" fontSize={9} tickMargin={8} minTickGap={40} />
                      <YAxis stroke="#475569" fontSize={9} domain={[0, 100]} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="Activity" name="Activity" stroke="#4ade80" strokeWidth={2} fill="url(#actGrad)" dot={false} isAnimationActive={false} connectNulls />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

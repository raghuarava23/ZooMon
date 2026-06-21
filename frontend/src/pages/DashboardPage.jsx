import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import {
  PawPrint, Home, AlertTriangle, Activity, Package, Wrench,
  Users, Heart, TrendingUp, Calendar, ShieldAlert
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

// ── Helpers ──────────────────────────────────────────────────────────────────
const HEALTH_COLORS = {
  Healthy: '#22c55e',
  'Under Treatment': '#f59e0b',
  Critical: '#ef4444',
  Deceased: '#64748b',
};

const StatCard = ({ label, value, icon: Icon, color = 'brand', sub }) => {
  const colorMap = {
    brand:  'bg-brand-600/10 text-brand-400 border-brand-600/20',
    yellow: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    red:    'bg-red-500/10 text-red-400 border-red-500/20',
    blue:   'bg-blue-500/10 text-blue-400 border-blue-500/20',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  };
  return (
    <div className="stat-card animate-slide-in">
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-label">{label}</p>
          <p className="stat-value mt-1">{value ?? '—'}</p>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
        <div className={`p-2.5 rounded-xl border ${colorMap[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface-card border border-surface-border rounded-lg p-3 text-xs">
      <p className="font-semibold text-slate-800 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="font-bold">{p.value}</span>
        </p>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/reports/dashboard').then(r => r.data),
    refetchInterval: 30_000,
  });

  const { data: animalReport } = useQuery({
    queryKey: ['report-animals'],
    queryFn: () => api.get('/reports/animals').then(r => r.data),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-400 text-sm">Failed to load dashboard data.</p>
      </div>
    );
  }

  const d = data;

  // Build health pie data
  const healthPieData = d?.animals?.by_health_status
    ? Object.entries(d.animals.by_health_status).map(([key, value]) => ({
        name: key === 'under_treatment' ? 'Under Treatment'
            : key === 'healthy' ? 'Healthy'
            : key === 'critical' ? 'Critical'
            : 'Deceased',
        value,
      }))
    : [];

  // Species bar data (top 6)
  const speciesData = (animalReport?.by_species || []).slice(0, 6).map(s => ({
    name: s.common_name.length > 12 ? s.common_name.slice(0, 12) + '…' : s.common_name,
    count: s.animal_count,
  }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="page-title">Operations Dashboard</h1>
        <p className="page-sub">
          Live KPIs · auto-refreshes every 30s ·{' '}
          <span className="text-brand-400">{new Date(d.generated_at).toLocaleTimeString()}</span>
        </p>
      </div>

      {/* ── Stat cards row 1 ─────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Animals"      value={d.animals.total}                          icon={PawPrint}     color="brand" />
        <StatCard label="Healthy Animals"    value={d.animals.by_health_status.healthy}       icon={Heart}        color="brand"
                  sub={`${Math.round(d.animals.by_health_status.healthy / d.animals.total * 100)}% of population`} />
        <StatCard label="Critical Animals"   value={d.animals.by_health_status.critical}      icon={ShieldAlert}  color="red" />
        <StatCard label="New Arrivals (30d)" value={d.animals.new_arrivals_last_30d}          icon={TrendingUp}   color="blue" />
      </div>

      {/* ── Stat cards row 2 ─────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Open Incidents"     value={d.incidents.open_count}
                  icon={AlertTriangle}  color={d.incidents.open_count > 0 ? 'yellow' : 'brand'}
                  sub={`${d.incidents.critical_open} critical open`} />
        <StatCard label="Enclosure Occupancy" value={`${d.enclosures.occupancy_rate_pct}%`}
                  icon={Home}           color="blue"
                  sub={`${d.enclosures.total_occupied} / ${d.enclosures.total_capacity} capacity`} />
        <StatCard label="Feeding Compliance" value={d.feeding.compliance_rate_pct !== null ? `${d.feeding.compliance_rate_pct}%` : 'N/A'}
                  icon={Activity}       color="brand"
                  sub="Last 7 days" />
        <StatCard label="Low Stock Items"    value={d.inventory.items_below_reorder_level}
                  icon={Package}        color={d.inventory.items_below_reorder_level > 0 ? 'red' : 'brand'} />
      </div>

      {/* ── Charts row ────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Health status pie */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Animal Health Status</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={healthPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} paddingAngle={3}>
                {healthPieData.map(entry => (
                  <Cell key={entry.name} fill={HEALTH_COLORS[entry.name] ?? '#64748b'} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend
                formatter={(value) => <span style={{ color: '#94a3b8', fontSize: 12 }}>{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Species bar chart */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Animals by Species (Top 6)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={speciesData} barSize={28}>
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Alert panels ──────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Upcoming checkups */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="w-4 h-4 text-brand-400" />
            <h3 className="text-sm font-semibold text-slate-800">Health Checkups (7d)</h3>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Due soon</span>
              <span className="font-semibold text-brand-300">{d.health.checkups_due_next_7d}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Overdue</span>
              <span className={`font-semibold ${d.health.overdue_checkups > 0 ? 'text-red-400' : 'text-slate-600'}`}>
                {d.health.overdue_checkups}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Vaccinations due</span>
              <span className="font-semibold text-yellow-400">{d.health.vaccinations_due_next_7d}</span>
            </div>
          </div>
        </div>

        {/* Maintenance */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Wrench className="w-4 h-4 text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-800">Asset Maintenance</h3>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Under maintenance</span>
              <span className="font-semibold text-yellow-400">{d.assets.under_maintenance}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Due next 7d</span>
              <span className="font-semibold text-blue-400">{d.assets.maintenance_due_next_7d}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Enclosures in maint.</span>
              <span className="font-semibold text-slate-700">{d.enclosures.under_maintenance}</span>
            </div>
          </div>
        </div>

        {/* Staff */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-semibold text-slate-800">Staff</h3>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Active employees</span>
              <span className="font-semibold text-brand-300">{d.staff.active}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Total employees</span>
              <span className="font-semibold text-slate-700">{d.staff.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Incidents (30d)</span>
              <span className="font-semibold text-slate-700">{d.incidents.total_last_30d}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Low stock alert */}
      {d.inventory.critical_items.length > 0 && (
        <div className="card border-yellow-600/40 bg-yellow-900/10">
          <div className="flex items-center gap-2 mb-3">
            <Package className="w-4 h-4 text-yellow-400" />
            <h3 className="text-sm font-semibold text-yellow-300">Low Stock Alert</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {d.inventory.critical_items.map(item => (
              <div key={item.item_id} className="bg-surface rounded-lg px-3 py-2 text-xs">
                <p className="font-semibold text-slate-800 truncate">{item.name}</p>
                <p className="text-yellow-400 mt-0.5">{item.current_stock} / {item.reorder_level} min</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { BarChart3, TrendingUp, AlertTriangle, Package, Wrench, Users } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, AreaChart, Area,
} from 'recharts';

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

const INCIDENT_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#22c55e', '#64748b'];

export default function ReportsPage() {
  const { data: incReport } = useQuery({
    queryKey: ['report-incidents'],
    queryFn: () => api.get('/reports/incidents').then(r => r.data),
  });
  const { data: feedReport } = useQuery({
    queryKey: ['report-feeding'],
    queryFn: () => api.get('/reports/feeding').then(r => r.data),
  });
  const { data: invReport } = useQuery({
    queryKey: ['report-inventory'],
    queryFn: () => api.get('/reports/inventory').then(r => r.data),
  });
  const { data: staffReport } = useQuery({
    queryKey: ['report-staff'],
    queryFn: () => api.get('/reports/staff').then(r => r.data),
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title">Reports & Analytics</h1>
        <p className="page-sub">Last 30 days · All modules</p>
      </div>

      {/* Summary KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <AlertTriangle className="w-5 h-5 text-yellow-400 mb-1" />
          <p className="stat-value">{incReport?.total_incidents ?? '—'}</p>
          <p className="stat-label">Incidents (30d)</p>
        </div>
        <div className="stat-card">
          <TrendingUp className="w-5 h-5 text-brand-400 mb-1" />
          <p className="stat-value">{feedReport?.summary?.compliance_rate_pct != null ? `${feedReport.summary.compliance_rate_pct}%` : '—'}</p>
          <p className="stat-label">Feeding Compliance</p>
        </div>
        <div className="stat-card">
          <Package className="w-5 h-5 text-red-400 mb-1" />
          <p className="stat-value">{invReport?.summary?.low_stock_items ?? '—'}</p>
          <p className="stat-label">Low Stock Items</p>
        </div>
        <div className="stat-card">
          <Users className="w-5 h-5 text-purple-400 mb-1" />
          <p className="stat-value">
            {staffReport?.attendance?.overall_present != null && staffReport?.attendance?.total_records != null
              ? `${Math.round(staffReport.attendance.overall_present / staffReport.attendance.total_records * 100)}%`
              : '—'}
          </p>
          <p className="stat-label">Attendance Rate</p>
        </div>
      </div>

      {/* Incidents charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-400" /> Incidents by Type
          </h2>
          {incReport?.by_type?.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={incReport.by_type} dataKey="count" nameKey="type" cx="50%" cy="50%" outerRadius={80} paddingAngle={3}>
                  {incReport.by_type.map((_, i) => <Cell key={i} fill={INCIDENT_COLORS[i % INCIDENT_COLORS.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={v => <span style={{ color: '#94a3b8', fontSize: 11 }}>{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-500 text-sm text-center py-10">No incident data</p>}
        </div>

        {/* Feeding daily trend */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-400" /> Daily Feeding Consumption (kg)
          </h2>
          {feedReport?.daily_trend?.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={feedReport.daily_trend}>
                <defs>
                  <linearGradient id="cgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false}
                  tickFormatter={d => d.slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="consumed_kg" name="Consumed (kg)" stroke="#22c55e" fill="url(#cgGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="waste_kg" name="Wasted (kg)" stroke="#ef4444" fill="transparent" strokeWidth={1.5} strokeDasharray="4 2" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-500 text-sm text-center py-10">No feeding data</p>}
        </div>
      </div>

      {/* Inventory stock levels */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <Package className="w-4 h-4 text-blue-400" /> Current Stock Levels
        </h2>
        {invReport?.full_stock_report?.length ? (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={invReport.full_stock_report.slice(0, 12)} barSize={22} layout="vertical">
              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="current_stock" name="Stock" radius={[0, 4, 4, 0]}
                fill="#3b82f6"
                label={false}
              />
              <Bar dataKey="reorder_level" name="Reorder Level" radius={[0, 4, 4, 0]}
                fill="#ef444460"
              />
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="text-slate-500 text-sm text-center py-10">No inventory data</p>}
      </div>

      {/* Staff attendance by dept */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <Users className="w-4 h-4 text-purple-400" /> Attendance by Department
        </h2>
        {staffReport?.attendance?.by_department?.length ? (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={staffReport.attendance.by_department} barSize={28}>
              <XAxis dataKey="department" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="present" name="Present" fill="#22c55e" radius={[4, 4, 0, 0]} stackId="a" />
              <Bar dataKey="late" name="Late" fill="#f59e0b" radius={[0, 0, 0, 0]} stackId="a" />
              <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[0, 0, 0, 0]} stackId="a" />
              <Legend formatter={v => <span style={{ color: '#94a3b8', fontSize: 12 }}>{v}</span>} />
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="text-slate-500 text-sm text-center py-10">No attendance data</p>}
      </div>
    </div>
  );
}

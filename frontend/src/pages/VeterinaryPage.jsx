import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { format } from 'date-fns';
import { Stethoscope, Calendar, AlertCircle } from 'lucide-react';

export default function VeterinaryPage() {
  const { data: records = [], isLoading } = useQuery({
    queryKey: ['vet-records'],
    queryFn: () => api.get('/veterinary/medical-records').then(r => r.data),
  });
  const { data: checkups = [] } = useQuery({
    queryKey: ['vet-checkups-upcoming'],
    queryFn: () => api.get('/veterinary/checkups/upcoming').then(r => r.data),
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title">Veterinary Management</h1>
        <p className="page-sub">{records.length} medical records</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Medical records table */}
        <div className="xl:col-span-2 card p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-border flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-brand-400" />
            <h2 className="text-sm font-semibold text-slate-800">Medical Records</h2>
          </div>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Animal</th><th>Visit Date</th><th>Diagnosis</th>
                    <th>Medication</th><th>Follow Up</th><th>Vet</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-10 text-slate-500">No records found.</td></tr>
                  ) : records.map(r => (
                    <tr key={r.record_id}>
                      <td>
                        <p className="font-medium text-slate-900">{r.animal?.name}</p>
                        <p className="text-xs text-slate-500">{r.animal?.species?.common_name}</p>
                      </td>
                      <td className="text-xs text-slate-600">{format(new Date(r.visit_date), 'dd MMM yyyy')}</td>
                      <td className="max-w-[180px] truncate">{r.diagnosis}</td>
                      <td className="text-xs text-slate-600">{r.medication}</td>
                      <td className="text-xs">
                        {r.follow_up_date ? (
                          <span className="text-yellow-400">{format(new Date(r.follow_up_date), 'dd MMM yyyy')}</span>
                        ) : <span className="text-slate-600">—</span>}
                      </td>
                      <td className="text-xs text-slate-600">{r.veterinarian?.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Upcoming checkups */}
        <div className="card p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-border flex items-center gap-2">
            <Calendar className="w-4 h-4 text-yellow-400" />
            <h2 className="text-sm font-semibold text-slate-800">Upcoming Checkups</h2>
          </div>
          <div className="divide-y divide-surface-border">
            {checkups.length === 0 ? (
              <p className="text-center py-10 text-slate-500 text-sm">No upcoming checkups.</p>
            ) : checkups.map(c => (
              <div key={c.checkup_id} className="px-5 py-3">
                <p className="text-sm font-medium text-slate-900">{c.animal?.name}</p>
                <p className="text-xs text-slate-500">{c.animal?.species?.common_name}</p>
                <div className="flex items-center gap-1.5 mt-1.5 text-xs text-yellow-400">
                  <AlertCircle className="w-3 h-3" />
                  {format(new Date(c.scheduled_date), 'dd MMM yyyy')}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">By: {c.conducted_by}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

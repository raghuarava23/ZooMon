import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { UtensilsCrossed, CheckCircle2, XCircle } from 'lucide-react';
import { format } from 'date-fns';

export default function FeedingPage() {
  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ['feeding-schedules'],
    queryFn: () => api.get('/feeding/schedules').then(r => r.data),
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title">Feeding Management</h1>
        <p className="page-sub">{schedules.length} active schedules</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Animal</th><th>Species</th><th>Enclosure</th>
                <th>Food Type</th><th>Qty (kg)</th><th>Time</th><th>Frequency</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {schedules.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-slate-500">No feeding schedules found.</td></tr>
              ) : schedules.map(s => (
                <tr key={s.schedule_id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-brand-900 flex items-center justify-center">
                        <UtensilsCrossed className="w-3 h-3 text-brand-400" />
                      </div>
                      <span className="font-medium text-slate-900">{s.animal?.name}</span>
                    </div>
                  </td>
                  <td className="text-slate-600 text-xs">{s.animal?.species?.common_name}</td>
                  <td className="text-slate-600 text-xs">{s.animal?.enclosure?.name}</td>
                  <td>{s.food_type}</td>
                  <td className="font-mono">{s.quantity_kg}</td>
                  <td className="font-mono text-brand-300">{s.feeding_time}</td>
                  <td><span className="badge-blue">{s.frequency}</span></td>
                  <td>
                    {s.active
                      ? <div className="flex items-center gap-1 text-brand-400 text-xs"><CheckCircle2 className="w-3.5 h-3.5" /> Active</div>
                      : <div className="flex items-center gap-1 text-slate-500 text-xs"><XCircle className="w-3.5 h-3.5" /> Inactive</div>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

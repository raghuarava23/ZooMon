import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { UtensilsCrossed, CheckCircle2, XCircle, Plus, X } from 'lucide-react';
import { format } from 'date-fns';

export default function FeedingPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    animal_id: '',
    food_type: '',
    quantity_kg: '',
    was_consumed: true,
    remarks: ''
  });

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ['feeding-schedules'],
    queryFn: () => api.get('/feeding/schedules').then(r => r.data),
  });

  const { data: animalsData } = useQuery({
    queryKey: ['animals-simple'],
    queryFn: () => api.get('/animals').then(r => r.data),
    enabled: isModalOpen
  });
  const animals = animalsData?.data ?? animalsData ?? [];

  const logFeedingMutation = useMutation({
    mutationFn: (log) => api.post('/feeding/logs', log),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feeding-schedules'] });
      setIsModalOpen(false);
      setFormData({ animal_id: '', food_type: '', quantity_kg: '', was_consumed: true, remarks: '' });
      toast.success('Feeding logged successfully.');
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to log feeding.');
    }
  });

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const { animal_id, food_type, quantity_kg, was_consumed, remarks } = formData;

    if (!animal_id || !food_type || !quantity_kg) {
      toast.error('Please fill in all required fields.');
      return;
    }

    logFeedingMutation.mutate({
      animal_id,
      food_type,
      quantity_kg: parseFloat(quantity_kg),
      keeper_id: user?.employee_id,
      was_consumed,
      remarks: remarks || undefined
    });
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="page-title">Feeding Management</h1>
          <p className="page-sub">{schedules.length} active schedules</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="btn-primary">
          <Plus className="w-4 h-4" />
          <span>Log Feeding</span>
        </button>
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

      {/* Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface-card border border-surface-border rounded-xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-brand-400" /> Log Feeding
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-600 hover:text-slate-900 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
              <div>
                <label className="label">Animal *</label>
                <select name="animal_id" value={formData.animal_id} onChange={handleInputChange} className="select">
                  <option value="">Select an animal…</option>
                  {animals.map(a => (
                    <option key={a.animal_id} value={a.animal_id}>{a.name} ({a.species?.common_name || 'Animal'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Food Type *</label>
                <input
                  type="text"
                  name="food_type"
                  value={formData.food_type}
                  onChange={handleInputChange}
                  className="input"
                  placeholder="e.g. Raw Meat, Hay, Pellets"
                />
              </div>

              <div>
                <label className="label">Quantity (kg) *</label>
                <input
                  type="number"
                  step="0.01"
                  name="quantity_kg"
                  value={formData.quantity_kg}
                  onChange={handleInputChange}
                  className="input"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="was_consumed"
                  name="was_consumed"
                  checked={formData.was_consumed}
                  onChange={handleInputChange}
                  className="w-4 h-4"
                />
                <label htmlFor="was_consumed" className="label mb-0">Consumed?</label>
              </div>

              <div>
                <label className="label">Remarks (Optional)</label>
                <input
                  type="text"
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleInputChange}
                  className="input"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-border/40">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={logFeedingMutation.isPending} className="btn-primary">
                  {logFeedingMutation.isPending ? 'Logging...' : 'Log Feeding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

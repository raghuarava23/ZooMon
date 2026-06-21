import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { Wrench, AlertCircle, Plus, X } from 'lucide-react';
import { format, isPast, isWithinInterval, addDays } from 'date-fns';

const STATUS_BADGE = {
  Available: 'badge-green', 
  'In Use': 'badge-blue',
  'Under Maintenance': 'badge-yellow', 
  Retired: 'badge-gray',
};

export default function AssetsPage() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    category: 'Vehicle',
    purchase_date: new Date().toISOString().split('T')[0],
    purchase_cost: '',
    status: 'Available',
    serial_number: '',
    notes: ''
  });

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ['assets'],
    queryFn: () => api.get('/assets').then(r => r.data),
  });

  const createAssetMutation = useMutation({
    mutationFn: (newAsset) => api.post('/assets', newAsset),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      setIsModalOpen(false);
      setFormData({
        name: '',
        category: 'Vehicle',
        purchase_date: new Date().toISOString().split('T')[0],
        purchase_cost: '',
        status: 'Available',
        serial_number: '',
        notes: ''
      });
      setErrorMsg('');
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || 'Failed to create asset.');
    }
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const { name, category, purchase_date, purchase_cost, status, serial_number } = formData;

    if (!name || !category || !purchase_date || purchase_cost === '' || !status || !serial_number) {
      setErrorMsg('Please fill in all required asset fields.');
      return;
    }

    createAssetMutation.mutate({
      name,
      category,
      purchase_date,
      purchase_cost: parseFloat(purchase_cost),
      status,
      serial_number,
      notes: formData.notes
    });
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="page-title">Asset Management</h1>
          <p className="page-sub">{assets.length} assets</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          <span>Add Asset</span>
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
                <th>Asset Name</th><th>Category</th><th>Serial #</th>
                <th>Status</th><th>Purchase Cost</th><th>Last Maint.</th><th>Next Maint.</th>
              </tr>
            </thead>
            <tbody>
              {assets.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-slate-500">No assets found.</td></tr>
              ) : assets.map(a => {
                const nextMaint = a.next_maintenance_date ? new Date(a.next_maintenance_date) : null;
                const isDueSoon = nextMaint && isWithinInterval(nextMaint, { start: new Date(), end: addDays(new Date(), 7) });
                const isOverdue = nextMaint && isPast(nextMaint);
                return (
                  <tr key={a.asset_id}>
                    <td>
                      <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-slate-500" />
                        <span className="font-medium text-slate-900">{a.name}</span>
                      </div>
                    </td>
                    <td className="text-slate-600 text-xs">{a.category}</td>
                    <td className="font-mono text-xs text-slate-600">{a.serial_number}</td>
                    <td><span className={STATUS_BADGE[a.status] ?? 'badge-gray'}>{a.status}</span></td>
                    <td className="font-mono">${a.purchase_cost?.toLocaleString()}</td>
                    <td className="text-xs text-slate-600">
                      {a.last_maintenance_date ? format(new Date(a.last_maintenance_date), 'dd MMM yyyy') : '—'}
                    </td>
                    <td className="text-xs">
                      {nextMaint ? (
                        <div className={`flex items-center gap-1 ${isOverdue ? 'text-red-400' : isDueSoon ? 'text-yellow-400' : 'text-slate-600'}`}>
                          {(isOverdue || isDueSoon) && <AlertCircle className="w-3 h-3" />}
                          {format(nextMaint, 'dd MMM yyyy')}
                        </div>
                      ) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface-card border border-surface-border rounded-xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-brand-500" /> Add New Asset
              </h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-600 hover:text-slate-900 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
              {errorMsg && (
                <div className="text-xs font-semibold text-red-400 bg-red-950/20 border border-red-800/30 rounded-lg p-3">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="label">Asset Name *</label>
                <input 
                  type="text" 
                  name="name" 
                  value={formData.name} 
                  onChange={handleInputChange} 
                  className="input" 
                  placeholder="E.g. Vet Ultrasound Scanner Pro"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Category *</label>
                  <select 
                    name="category" 
                    value={formData.category} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="Vehicle">Vehicle</option>
                    <option value="Medical Equipment">Medical Equipment</option>
                    <option value="Cleaning Equipment">Cleaning Equipment</option>
                    <option value="Communication Device">Communication Device</option>
                    <option value="IT Equipment">IT Equipment</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="label">Status *</label>
                  <select 
                    name="status" 
                    value={formData.status} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="Available">Available</option>
                    <option value="In Use">In Use</option>
                    <option value="Under Maintenance">Under Maintenance</option>
                    <option value="Retired">Retired</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Serial Number *</label>
                  <input 
                    type="text" 
                    name="serial_number" 
                    value={formData.serial_number} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. MED-US-7788"
                    required
                  />
                </div>

                <div>
                  <label className="label">Purchase Cost ($) *</label>
                  <input 
                    type="number" 
                    step="any"
                    name="purchase_cost" 
                    value={formData.purchase_cost} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. 12000"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Purchase Date *</label>
                <input 
                  type="date" 
                  name="purchase_date" 
                  value={formData.purchase_date} 
                  onChange={handleInputChange} 
                  className="input" 
                  required
                />
              </div>

              <div>
                <label className="label">Notes</label>
                <textarea 
                  name="notes" 
                  value={formData.notes} 
                  onChange={handleInputChange} 
                  className="input min-h-[60px]" 
                  placeholder="Optional specifications, brand info..."
                />
              </div>

              {/* Footer / Buttons */}
              <div className="flex justify-end gap-3 pt-3 border-t border-surface-border/40">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={createAssetMutation.isPending}
                  className="btn-primary"
                >
                  {createAssetMutation.isPending ? 'Saving...' : 'Add Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

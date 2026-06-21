import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { Package, AlertTriangle, Plus, X } from 'lucide-react';

const StockBar = ({ current, reorder }) => {
  const pct = reorder > 0 ? Math.min((current / reorder) * 100, 200) : 100;
  const color = current <= reorder ? 'bg-red-500' : current <= reorder * 1.5 ? 'bg-yellow-500' : 'bg-brand-500';
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-600">
        <span>{current} {''}</span>
        <span>Min: {reorder}</span>
      </div>
      <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  );
};

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    category: 'Animal Feed',
    unit: 'kg',
    current_stock: '',
    reorder_level: '',
    supplier: '',
    unit_cost: '',
    notes: ''
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => api.get('/inventory').then(r => r.data),
  });

  const createItemMutation = useMutation({
    mutationFn: (newItem) => api.post('/inventory', newItem),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      setIsModalOpen(false);
      setFormData({
        name: '',
        category: 'Animal Feed',
        unit: 'kg',
        current_stock: '',
        reorder_level: '',
        supplier: '',
        unit_cost: '',
        notes: ''
      });
      setErrorMsg('');
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || 'Failed to create inventory item.');
    }
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const { name, category, unit, current_stock, reorder_level, supplier, unit_cost } = formData;

    if (!name || !category || !unit || current_stock === '' || reorder_level === '' || !supplier || unit_cost === '') {
      setErrorMsg('Please fill in all required inventory fields.');
      return;
    }

    createItemMutation.mutate({
      name,
      category,
      unit,
      current_stock: parseFloat(current_stock),
      reorder_level: parseFloat(reorder_level),
      supplier,
      unit_cost: parseFloat(unit_cost),
      notes: formData.notes
    });
  };

  const lowStock = items.filter(i => i.current_stock <= i.reorder_level);

  return (
    <div className="space-y-5 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="page-title">Inventory Management</h1>
          <p className="page-sub">{items.length} items · {lowStock.length} low stock</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </div>

      {lowStock.length > 0 && (
        <div className="card border-red-600/40 bg-red-900/10 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-300">Low Stock Alert</p>
            <p className="text-xs text-red-400 mt-0.5">{lowStock.map(i => i.name).join(', ')}</p>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map(item => {
            const isLow = item.current_stock <= item.reorder_level;
            return (
              <div key={item.item_id} className={`card space-y-3 animate-slide-in ${isLow ? 'border-red-600/30' : ''}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isLow ? 'bg-red-900/40' : 'bg-surface/60'}`}>
                      <Package className={`w-4 h-4 ${isLow ? 'text-red-400' : 'text-slate-600'}`} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.category}</p>
                    </div>
                  </div>
                  {isLow && <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                </div>

                <StockBar current={item.current_stock} reorder={item.reorder_level} />

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <p className="text-slate-600">Unit</p>
                    <p className="text-slate-700">{item.unit}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">Unit cost</p>
                    <p className="text-slate-700">${item.unit_cost}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">Supplier</p>
                    <p className="text-slate-700 truncate">{item.supplier}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">Stock value</p>
                    <p className="text-slate-700">${(item.current_stock * item.unit_cost).toFixed(2)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface-card border border-surface-border rounded-xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-brand-500" /> Add Inventory Item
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
                <label className="label">Item Name *</label>
                <input 
                  type="text" 
                  name="name" 
                  value={formData.name} 
                  onChange={handleInputChange} 
                  className="input" 
                  placeholder="E.g. Alfalfa Hay Bales"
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
                    <option value="Animal Feed">Animal Feed</option>
                    <option value="Medicine">Medicine</option>
                    <option value="Cleaning Supply">Cleaning Supply</option>
                    <option value="Maintenance Material">Maintenance Material</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="label">Unit *</label>
                  <select 
                    name="unit" 
                    value={formData.unit} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                    <option value="piece">piece</option>
                    <option value="box">box</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Current Stock *</label>
                  <input 
                    type="number" 
                    step="any"
                    name="current_stock" 
                    value={formData.current_stock} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. 50"
                    required
                  />
                </div>

                <div>
                  <label className="label">Reorder Level *</label>
                  <input 
                    type="number" 
                    step="any"
                    name="reorder_level" 
                    value={formData.reorder_level} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. 15"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Supplier *</label>
                  <input 
                    type="text" 
                    name="supplier" 
                    value={formData.supplier} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. BioClean Corp"
                    required
                  />
                </div>

                <div>
                  <label className="label">Unit Cost ($) *</label>
                  <input 
                    type="number" 
                    step="any"
                    name="unit_cost" 
                    value={formData.unit_cost} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. 12.50"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Notes</label>
                <textarea 
                  name="notes" 
                  value={formData.notes} 
                  onChange={handleInputChange} 
                  className="input min-h-[60px]" 
                  placeholder="Optional notes or supplier details..."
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
                  disabled={createItemMutation.isPending}
                  className="btn-primary"
                >
                  {createItemMutation.isPending ? 'Saving...' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

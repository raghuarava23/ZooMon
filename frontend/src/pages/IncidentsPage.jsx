import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { AlertTriangle, Filter, Plus, X } from 'lucide-react';
import { format } from 'date-fns';

const SEV_BADGE = { Low: 'badge-gray', Medium: 'badge-yellow', High: 'badge-red', Critical: 'badge-red' };
const STATUS_BADGE = { Open: 'badge-red', 'In Progress': 'badge-yellow', Resolved: 'badge-green', Closed: 'badge-gray' };

export default function IncidentsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [sevFilter, setSevFilter]       = useState('');
  const [isModalOpen, setIsModalOpen]   = useState(false);
  const [errorMsg, setErrorMsg]         = useState('');

  // Form state
  const [formData, setFormData] = useState({
    type: 'Equipment Failure',
    severity: 'Medium',
    description: '',
    enclosure_id: '',
    animal_id: ''
  });

  const { data: incidents = [], isLoading } = useQuery({
    queryKey: ['incidents', statusFilter, sevFilter],
    queryFn: () => api.get('/incidents', {
      params: { status: statusFilter || undefined, severity: sevFilter || undefined }
    }).then(r => r.data),
  });

  // Query enclosures and animals for drop-downs
  const { data: enclosures = [] } = useQuery({
    queryKey: ['enclosures-simple'],
    queryFn: () => api.get('/enclosures').then(r => r.data),
    enabled: isModalOpen
  });

  const { data: animalsData } = useQuery({
    queryKey: ['animals-simple'],
    queryFn: () => api.get('/animals').then(r => r.data),
    enabled: isModalOpen
  });
  const animals = animalsData?.data ?? animalsData ?? [];

  const createIncidentMutation = useMutation({
    mutationFn: (newIncident) => api.post('/incidents', newIncident),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      setIsModalOpen(false);
      setFormData({
        type: 'Equipment Failure',
        severity: 'Medium',
        description: '',
        enclosure_id: '',
        animal_id: ''
      });
      setErrorMsg('');
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || 'Failed to file incident report.');
    }
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const { type, severity, description, enclosure_id, animal_id } = formData;

    if (!type || !severity || !description) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    createIncidentMutation.mutate({
      type,
      severity,
      description,
      enclosure_id: enclosure_id || null,
      animal_id: animal_id || null
    });
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="page-title">Incident Management</h1>
          <p className="page-sub">{incidents.length} records</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          <span>Report Incident</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="select pl-9 w-44">
            <option value="">All Statuses</option>
            {['Open', 'In Progress', 'Resolved', 'Closed'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <select value={sevFilter} onChange={e => setSevFilter(e.target.value)} className="select pl-9 w-44">
            <option value="">All Severities</option>
            {['Low', 'Medium', 'High', 'Critical'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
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
                <th>Date</th><th>Type</th><th>Severity</th><th>Status</th>
                <th>Location / Focus</th><th>Reported By</th><th>Assigned To</th><th>Resolved</th>
              </tr>
            </thead>
            <tbody>
              {incidents.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-slate-500">No incidents found.</td></tr>
              ) : incidents.map(inc => (
                <tr key={inc.incident_id}>
                  <td className="text-xs text-slate-600 whitespace-nowrap">
                    {format(new Date(inc.date_time), 'dd MMM yyyy HH:mm')}
                  </td>
                  <td>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-slate-500" />
                        <span className="text-sm font-medium text-slate-900">{inc.type}</span>
                      </div>
                      <span className="text-xs text-slate-500 truncate max-w-md mt-0.5">{inc.description}</span>
                    </div>
                  </td>
                  <td><span className={SEV_BADGE[inc.severity] ?? 'badge-gray'}>{inc.severity}</span></td>
                  <td><span className={STATUS_BADGE[inc.status] ?? 'badge-gray'}>{inc.status}</span></td>
                  <td className="text-xs text-slate-600">
                    {inc.enclosure?.name && inc.animal?.name 
                      ? `${inc.enclosure.name} (${inc.animal.name})` 
                      : inc.enclosure?.name ?? inc.animal?.name ?? '—'}
                  </td>
                  <td className="text-xs text-slate-600">{inc.reported_by?.name}</td>
                  <td className="text-xs text-slate-600">{inc.assigned_to?.name ?? '—'}</td>
                  <td className="text-xs text-slate-500">
                    {inc.resolved_at ? format(new Date(inc.resolved_at), 'dd MMM') : '—'}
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
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500 animate-pulse" /> File Incident Report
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Incident Type *</label>
                  <select 
                    name="type" 
                    value={formData.type} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="Animal Injury">Animal Injury</option>
                    <option value="Animal Escape">Animal Escape</option>
                    <option value="Staff Injury">Staff Injury</option>
                    <option value="Equipment Failure">Equipment Failure</option>
                    <option value="Visitor Complaint">Visitor Complaint</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="label">Severity Level *</label>
                  <select 
                    name="severity" 
                    value={formData.severity} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Associated Enclosure (Optional)</label>
                <select 
                  name="enclosure_id" 
                  value={formData.enclosure_id} 
                  onChange={handleInputChange} 
                  className="select"
                >
                  <option value="">None / Not Applicable</option>
                  {enclosures.map(enc => (
                    <option key={enc.enclosure_id} value={enc.enclosure_id}>{enc.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Associated Animal (Optional)</label>
                <select 
                  name="animal_id" 
                  value={formData.animal_id} 
                  onChange={handleInputChange} 
                  className="select"
                >
                  <option value="">None / Not Applicable</option>
                  {animals.map(ani => (
                    <option key={ani.animal_id} value={ani.animal_id}>{ani.name} ({ani.species?.common_name || 'Animal'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Description / Action Required *</label>
                <textarea 
                  name="description" 
                  value={formData.description} 
                  onChange={handleInputChange} 
                  className="input min-h-[90px]" 
                  placeholder="Describe the incident details, immediate risks, and context..."
                  required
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
                  disabled={createIncidentMutation.isPending}
                  className="btn-primary"
                >
                  {createIncidentMutation.isPending ? 'Filing...' : 'Report Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

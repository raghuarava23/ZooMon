import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { Users, CheckCircle2, XCircle, Mail, Phone, Plus, X } from 'lucide-react';

const ROLE_COLORS = {
  Admin: 'badge-red', 
  Veterinarian: 'badge-blue',
  Zookeeper: 'badge-green', 
  Maintenance: 'badge-yellow', 
  Other: 'badge-gray',
};

export default function StaffPage() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    role: 'Zookeeper',
    department: 'Animal Care',
    contact_number: '',
    email: '',
    date_joined: new Date().toISOString().split('T')[0],
    status: 'Active',
    // System account (optional)
    createAccount: false,
    username: '',
    password: '',
    system_role: 'ZOOKEEPER'
  });

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => api.get('/staff').then(r => r.data),
  });

  const createStaffMutation = useMutation({
    mutationFn: (newStaff) => api.post('/staff', newStaff),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      setIsModalOpen(false);
      // Reset form
      setFormData({
        name: '',
        role: 'Zookeeper',
        department: 'Animal Care',
        contact_number: '',
        email: '',
        date_joined: new Date().toISOString().split('T')[0],
        status: 'Active',
        createAccount: false,
        username: '',
        password: '',
        system_role: 'ZOOKEEPER'
      });
      setErrorMsg('');
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || 'Failed to create employee profile.');
    }
  });

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.name || !formData.contact_number || !formData.email) {
      setErrorMsg('Please fill in all required employee fields.');
      return;
    }

    const payload = {
      name: formData.name,
      role: formData.role,
      department: formData.department,
      contact_number: formData.contact_number,
      email: formData.email,
      date_joined: formData.date_joined,
      status: formData.status,
    };

    if (formData.createAccount) {
      if (!formData.username || !formData.password) {
        setErrorMsg('Please enter a username and password for the system account.');
        return;
      }
      payload.username = formData.username;
      payload.password = formData.password;
      payload.system_role = formData.system_role;
    }

    createStaffMutation.mutate(payload);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p className="page-sub">{staff.length} employees</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          <span>Add Employee</span>
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {staff.map(emp => (
            <div key={emp.employee_id} className="card animate-slide-in">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-brand-700 to-brand-900 flex items-center justify-center flex-shrink-0 text-lg font-bold text-white shadow">
                  {emp.name?.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 truncate">{emp.name}</p>
                    <span className={ROLE_COLORS[emp.role] ?? 'badge-gray'}>{emp.role}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{emp.department}</p>
                </div>
              </div>
              <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-slate-600" />
                  <span className="truncate">{emp.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-600" />
                  <span>{emp.contact_number}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs border-t border-surface-border/50 pt-2.5">
                <div className="flex items-center gap-1.5">
                  {emp.status === 'Active'
                    ? <><CheckCircle2 className="w-3.5 h-3.5 text-brand-400" /><span className="text-brand-400">Active</span></>
                    : <><XCircle className="w-3.5 h-3.5 text-slate-500" /><span className="text-slate-500">Inactive</span></>
                  }
                </div>
                {emp.user?.username && (
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                    Account: {emp.user.username}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface-card border border-surface-border rounded-xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-brand-500" /> Add New Staff Member
              </h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-600 hover:text-slate-900 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4 flex-1">
              {errorMsg && (
                <div className="text-xs font-semibold text-red-400 bg-red-950/20 border border-red-800/30 rounded-lg p-3">
                  {errorMsg}
                </div>
              )}

              {/* Personal Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">Full Name *</label>
                  <input 
                    type="text" 
                    name="name" 
                    value={formData.name} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. Jane Doe"
                    required
                  />
                </div>
                <div>
                  <label className="label">Role *</label>
                  <select 
                    name="role" 
                    value={formData.role} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Veterinarian">Veterinarian</option>
                    <option value="Zookeeper">Zookeeper</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="label">Department *</label>
                  <input 
                    type="text" 
                    name="department" 
                    value={formData.department} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="E.g. Animal Care"
                    required
                  />
                </div>
                <div>
                  <label className="label">Email Address *</label>
                  <input 
                    type="email" 
                    name="email" 
                    value={formData.email} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="jane.doe@zoo.org"
                    required
                  />
                </div>
                <div>
                  <label className="label">Contact Number *</label>
                  <input 
                    type="text" 
                    name="contact_number" 
                    value={formData.contact_number} 
                    onChange={handleInputChange} 
                    className="input" 
                    placeholder="555-0199"
                    required
                  />
                </div>
                <div>
                  <label className="label">Date Joined</label>
                  <input 
                    type="date" 
                    name="date_joined" 
                    value={formData.date_joined} 
                    onChange={handleInputChange} 
                    className="input" 
                  />
                </div>
                <div>
                  <label className="label">Status</label>
                  <select 
                    name="status" 
                    value={formData.status} 
                    onChange={handleInputChange} 
                    className="select"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Credentials Option */}
              <div className="border-t border-surface-border/50 pt-4 mt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none mb-3">
                  <input 
                    type="checkbox" 
                    name="createAccount" 
                    checked={formData.createAccount} 
                    onChange={handleInputChange}
                    className="rounded bg-surface border-surface-border text-brand-600 focus:ring-brand-500 w-4 h-4"
                  />
                  <span className="text-sm font-medium text-slate-700">Create System Account Credentials</span>
                </label>

                {formData.createAccount && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface/30 p-4 border border-surface-border/40 rounded-lg animate-fade-in">
                    <div>
                      <label className="label">Username *</label>
                      <input 
                        type="text" 
                        name="username" 
                        value={formData.username} 
                        onChange={handleInputChange} 
                        className="input" 
                        placeholder="janedoe"
                      />
                    </div>
                    <div>
                      <label className="label">Password *</label>
                      <input 
                        type="password" 
                        name="password" 
                        value={formData.password} 
                        onChange={handleInputChange} 
                        className="input" 
                        placeholder="••••••••"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label">System Role Access *</label>
                      <select 
                        name="system_role" 
                        value={formData.system_role} 
                        onChange={handleInputChange} 
                        className="select"
                      >
                        <option value="ZOOKEEPER">ZOOKEEPER (Restricted Access)</option>
                        <option value="VETERINARIAN">VETERINARIAN (Medical Access)</option>
                        <option value="ADMIN">ADMIN (Full Access)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer / Buttons */}
              <div className="flex justify-end gap-3 pt-3 border-t border-surface-border/40 mt-4">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={createStaffMutation.isPending}
                  className="btn-primary"
                >
                  {createStaffMutation.isPending ? 'Saving...' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

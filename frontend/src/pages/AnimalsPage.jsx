import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { Search, PawPrint, Filter } from 'lucide-react';
import { format } from 'date-fns';

const HEALTH_BADGE = {
  Healthy:         'badge-green',
  'Under Treatment':'badge-yellow',
  Critical:        'badge-red',
  Deceased:        'badge-gray',
};

export default function AnimalsPage() {
  const navigate = useNavigate();
  const [search, setSearch]   = useState('');
  const [health, setHealth]   = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['animals', search, health],
    queryFn: () => api.get('/animals', { params: { search: search || undefined, health_status: health || undefined } }).then(r => r.data),
  });

  const animals = data?.data ?? data ?? [];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Animal Registry</h1>
          <p className="page-sub">{Array.isArray(animals) ? animals.length : 0} records</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name or species…"
            className="input pl-9 w-64"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <select value={health} onChange={e => setHealth(e.target.value)} className="select pl-9 w-48">
            <option value="">All Health Status</option>
            {['Healthy', 'Under Treatment', 'Critical', 'Deceased'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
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
                <th>Name</th><th>Species</th><th>Gender</th><th>Weight</th>
                <th>Enclosure</th><th>Health Status</th><th>Arrival</th>
              </tr>
            </thead>
            <tbody>
              {animals.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-slate-500">No animals found.</td></tr>
              ) : animals.map(a => (
                <tr key={a.animal_id} onClick={() => navigate(`/animals/${a.animal_id}`)} className="cursor-pointer">
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-brand-900 flex items-center justify-center">
                        <PawPrint className="w-3 h-3 text-brand-400" />
                      </div>
                      <span className="font-medium text-slate-900 hover:text-brand-400 hover:underline">{a.name}</span>
                    </div>
                  </td>
                  <td>
                    <div>
                      <p className="text-slate-800">{a.species?.common_name}</p>
                      <p className="text-xs text-slate-500 italic">{a.species?.scientific_name}</p>
                    </div>
                  </td>
                  <td>{a.gender}</td>
                  <td>{a.weight_kg} kg</td>
                  <td>{a.enclosure?.name ?? '—'}</td>
                  <td><span className={HEALTH_BADGE[a.health_status] ?? 'badge-gray'}>{a.health_status}</span></td>
                  <td className="text-slate-600 text-xs">{a.arrival_date ? format(new Date(a.arrival_date), 'dd MMM yyyy') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { format } from 'date-fns';
import { ArrowLeft, PawPrint, Stethoscope, UtensilsCrossed } from 'lucide-react';

const HEALTH_BADGE = {
  Healthy:          'badge-green',
  'Under Treatment':'badge-yellow',
  Critical:         'badge-red',
  Deceased:         'badge-gray',
};

export default function AnimalDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState('medical');

  const { data: animal, isLoading: animalLoading } = useQuery({
    queryKey: ['animal', id],
    queryFn: () => api.get(`/animals/${id}`).then(r => r.data),
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ['animal-history', id],
    queryFn: () => api.get(`/animals/${id}/history`).then(r => r.data),
  });

  if (animalLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!animal) {
    return <div className="p-6 text-slate-900">Animal not found.</div>;
  }

  const medical = history?.medical_history ?? [];
  const feeding = history?.feeding_history ?? [];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/animals')}
          className="p-2 bg-surface-card hover:bg-slate-200 rounded-lg transition-colors text-slate-700"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="page-title">{animal.name}</h1>
          <p className="page-sub">{animal.species?.common_name} ({animal.species?.scientific_name})</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile card */}
        <div className="card p-5 space-y-4">
          <div className="w-full aspect-square rounded-lg bg-surface-muted flex items-center justify-center overflow-hidden">
            {animal.photograph_url ? (
              <img src={animal.photograph_url} alt={animal.name} className="w-full h-full object-cover" />
            ) : (
              <PawPrint className="w-12 h-12 text-slate-400" />
            )}
          </div>

          <div>
            <span className={HEALTH_BADGE[animal.health_status] ?? 'badge-gray'}>{animal.health_status}</span>
          </div>

          <div className="space-y-2 text-sm">
            <Field label="Gender" value={animal.gender} />
            <Field label="Weight" value={`${animal.weight_kg} kg`} />
            <Field label="Subspecies" value={animal.subspecies} />
            <Field label="Enclosure" value={animal.enclosure?.name} />
            <Field label="Arrival Date" value={animal.arrival_date ? format(new Date(animal.arrival_date), 'dd MMM yyyy') : null} />
            <Field label="Origin" value={animal.origin} />
            {animal.notes && (
              <div>
                <p className="text-xs text-slate-500">Notes</p>
                <p className="text-slate-700">{animal.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* History tabs */}
        <div className="lg:col-span-2 card p-0 overflow-hidden">
          <div className="flex border-b border-surface-border">
            <TabButton active={tab === 'medical'} onClick={() => setTab('medical')} icon={Stethoscope} label="Medical Records" />
            <TabButton active={tab === 'feeding'} onClick={() => setTab('feeding')} icon={UtensilsCrossed} label="Feeding History" />
          </div>

          {historyLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : tab === 'medical' ? (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Visit Date</th><th>Diagnosis</th><th>Medication</th><th>Follow Up</th><th>Vet</th>
                  </tr>
                </thead>
                <tbody>
                  {medical.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-10 text-slate-500">No medical records.</td></tr>
                  ) : medical.map(r => (
                    <tr key={r.record_id}>
                      <td className="text-xs text-slate-600">{format(new Date(r.visit_date), 'dd MMM yyyy')}</td>
                      <td className="max-w-[180px] truncate">{r.diagnosis}</td>
                      <td className="text-xs text-slate-600">{r.medication}</td>
                      <td className="text-xs">
                        {r.follow_up_date ? format(new Date(r.follow_up_date), 'dd MMM yyyy') : <span className="text-slate-600">—</span>}
                      </td>
                      <td className="text-xs text-slate-600">{r.veterinarian?.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fed At</th><th>Food Type</th><th>Qty (kg)</th><th>Consumed</th>
                  </tr>
                </thead>
                <tbody>
                  {feeding.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-10 text-slate-500">No feeding history.</td></tr>
                  ) : feeding.map(f => (
                    <tr key={f.log_id}>
                      <td className="text-xs text-slate-600">{format(new Date(f.fed_at), 'dd MMM yyyy HH:mm')}</td>
                      <td>{f.food_type}</td>
                      <td className="font-mono">{f.quantity_kg}</td>
                      <td>
                        {f.was_consumed
                          ? <span className="badge-green">Consumed</span>
                          : <span className="badge-red">Not Consumed</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-slate-800">{value}</p>
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold transition-colors ${
        active ? 'text-brand-400 border-b-2 border-brand-500' : 'text-slate-600 hover:text-slate-900'
      }`}
    >
      <Icon className="w-4 h-4" /> {label}
    </button>
  );
}

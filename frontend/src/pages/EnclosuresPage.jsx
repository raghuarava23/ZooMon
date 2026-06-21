import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { Home, Users, AlertCircle } from 'lucide-react';

const STATUS_BADGE = {
  Operational:       'badge-green',
  'Under Maintenance':'badge-yellow',
  Closed:            'badge-red',
};

const OccupancyBar = ({ occupied, capacity }) => {
  const pct = capacity > 0 ? Math.min((occupied / capacity) * 100, 100) : 0;
  const color = pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-yellow-500' : 'bg-brand-500';
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-600">
        <span>{occupied} / {capacity}</span>
        <span>{pct.toFixed(0)}%</span>
      </div>
      <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export default function EnclosuresPage() {
  const { data: enclosures = [], isLoading } = useQuery({
    queryKey: ['enclosures'],
    queryFn: () => api.get('/enclosures').then(r => r.data),
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title">Enclosure Management</h1>
        <p className="page-sub">{enclosures.length} enclosures</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enclosures.map(enc => {
            const occupied = enc._count?.animals ?? enc.animals?.length ?? 0;
            return (
              <div key={enc.enclosure_id} className="card space-y-3 animate-slide-in">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-blue-900/40 flex items-center justify-center">
                      <Home className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{enc.name}</p>
                      <p className="text-xs text-slate-500">{enc.habitat_type} · {enc.location_zone ?? 'Zone N/A'}</p>
                    </div>
                  </div>
                  <span className={STATUS_BADGE[enc.maintenance_status] ?? 'badge-gray'}>
                    {enc.maintenance_status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 flex gap-4">
                  <span>{enc.area_sqm} m²</span>
                </div>

                <OccupancyBar occupied={occupied} capacity={enc.capacity} />

                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Users className="w-3.5 h-3.5" />
                  <span>{occupied} animals housed</span>
                </div>

                {enc.maintenance_status !== 'Operational' && (
                  <div className="flex items-center gap-1.5 text-xs text-yellow-400 bg-yellow-900/20 rounded-lg px-2.5 py-1.5">
                    <AlertCircle className="w-3 h-3" />
                    {enc.maintenance_status}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

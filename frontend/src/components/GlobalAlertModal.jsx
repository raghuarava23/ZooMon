import { AlertTriangle, X, ShieldAlert } from 'lucide-react';

export default function GlobalAlertModal({ alert, onDismiss }) {
  if (!alert) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-surface-card border-2 border-red-500/50 rounded-xl shadow-2xl shadow-red-900/20 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-red-500/10 border-b border-red-500/20 px-6 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
            <ShieldAlert className="w-5 h-5 text-red-500" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-red-400">Critical AWIMS Alert</h2>
            <p className="text-xs text-red-400/80">Anomaly Detection Engine</p>
          </div>
          <button 
            onClick={onDismiss}
            className="p-2 hover:bg-red-500/20 rounded-lg text-slate-600 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3 bg-red-900/20 border border-red-500/30 rounded-lg p-4">
            <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900">{alert.message}</p>
              <p className="text-xs text-slate-600 mt-1">
                Detected at {new Date(alert.created_at).toLocaleTimeString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {alert.animal && (
              <div className="bg-surface p-3 rounded-lg border border-surface-border">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Affected Animal</p>
                <p className="text-sm font-medium text-slate-900 mt-1">{alert.animal.name}</p>
              </div>
            )}
            {alert.enclosure && (
              <div className="bg-surface p-3 rounded-lg border border-surface-border">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Location</p>
                <p className="text-sm font-medium text-slate-900 mt-1">{alert.enclosure.name}</p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-surface-border flex justify-end gap-3">
            <button 
              onClick={onDismiss}
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded-lg shadow-lg shadow-red-500/20 transition-all active:scale-95"
            >
              Acknowledge & Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

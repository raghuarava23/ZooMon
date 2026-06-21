import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { useTelemetry } from '../contexts/TelemetryContext';
import {
  Thermometer, Droplets, Wind, Volume2, Sun, Zap,
  Gauge, Video, VideoOff, Wifi, WifiOff, Radio,
  AlertTriangle, ChevronDown, ChevronUp, Upload
} from 'lucide-react';

// ── Sensor display metadata ──────────────────────────────────────────────────
const SENSOR_META = {
  Temperature:         { Icon: Thermometer, label: 'Temp',     unit: '°C',  color: 'text-orange-400',  bg: 'bg-orange-500/10',  border: 'border-orange-500/20'  },
  Humidity:            { Icon: Droplets,    label: 'Humidity',  unit: '%',   color: 'text-sky-400',     bg: 'bg-sky-500/10',     border: 'border-sky-500/20'     },
  AirQuality:          { Icon: Wind,        label: 'Air AQI',  unit: ' AQI',color: 'text-teal-400',    bg: 'bg-teal-500/10',    border: 'border-teal-500/20'    },
  NoiseLevel:          { Icon: Volume2,     label: 'Noise',    unit: ' dB', color: 'text-yellow-400',  bg: 'bg-yellow-500/10',  border: 'border-yellow-500/20'  },
  LightIntensity:      { Icon: Sun,         label: 'Light',    unit: ' lx', color: 'text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-500/20'   },
  UVIndex:             { Icon: Zap,         label: 'UV Index', unit: '',    color: 'text-purple-400',  bg: 'bg-purple-500/10',  border: 'border-purple-500/20'  },
  AtmosphericPressure: { Icon: Gauge,       label: 'Pressure', unit: ' hPa',color: 'text-slate-600',   bg: 'bg-slate-500/10',   border: 'border-slate-500/20'   },
};

const SAFE_RANGES = {
  Temperature: [5, 38], Humidity: [20, 90], AirQuality: [0, 150],
  NoiseLevel: [0, 70], LightIntensity: [50, 5000], UVIndex: [0, 8], AtmosphericPressure: [970, 1050],
};

// ── Behavior style config ────────────────────────────────────────────────────
const BEHAVIOR_STYLE = {
  Sleeping:    { emoji: '😴', color: 'text-indigo-300',  bg: 'bg-indigo-500/15',  border: 'border-indigo-500/30'  },
  Resting:     { emoji: '🛌', color: 'text-blue-300',    bg: 'bg-blue-500/15',    border: 'border-blue-500/30'    },
  Walking:     { emoji: '🚶', color: 'text-green-300',   bg: 'bg-green-500/15',   border: 'border-green-500/30'   },
  Running:     { emoji: '🏃', color: 'text-emerald-300', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30' },
  Eating:      { emoji: '🍖', color: 'text-orange-300',  bg: 'bg-orange-500/15',  border: 'border-orange-500/30'  },
  Drinking:    { emoji: '💧', color: 'text-sky-300',     bg: 'bg-sky-500/15',     border: 'border-sky-500/30'     },
  Playing:     { emoji: '🎾', color: 'text-yellow-300',  bg: 'bg-yellow-500/15',  border: 'border-yellow-500/30'  },
  Aggressive:  { emoji: '⚠️', color: 'text-red-300',     bg: 'bg-red-500/20',     border: 'border-red-500/40'     },
  Pacing:      { emoji: '🔄', color: 'text-amber-300',   bg: 'bg-amber-500/15',   border: 'border-amber-500/30'   },
  Inactive:    { emoji: '⏸️', color: 'text-slate-600',   bg: 'bg-slate-500/15',   border: 'border-slate-500/30'   },
};

// ── Enclosure Smart Card ─────────────────────────────────────────────────────
function EnclosureCard({ enclosure, socket, isConnected }) {
  const [metrics, setMetrics] = useState({});
  const [pulsing, setPulsing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const pulseRef = useRef(null);

  // Fetch averages
  const { data: averages = {} } = useQuery({
    queryKey: ['enc_averages', enclosure.enclosure_id],
    queryFn: async () => {
      const { data } = await api.get(`/telemetry/enclosure/${enclosure.enclosure_id}/averages`);
      return data?.averages || {};
    },
    refetchInterval: 30000, // refresh every 30s
  });

  useEffect(() => {
    if (!socket || !isConnected) return;
    socket.emit('subscribe_enclosure', enclosure.enclosure_id);

    const handle = (data) => {
      if (data.enclosure_id !== enclosure.enclosure_id) return;
      setMetrics(prev => ({ ...prev, [data.type]: data.value }));
      setPulsing(true);
      if (pulseRef.current) clearTimeout(pulseRef.current);
      pulseRef.current = setTimeout(() => setPulsing(false), 900);
    };

    socket.on('telemetry_update', handle);
    return () => {
      socket.off('telemetry_update', handle);
      if (pulseRef.current) clearTimeout(pulseRef.current);
    };
  }, [socket, isConnected, enclosure.enclosure_id]);

  const hasData = Object.keys(metrics).length > 0;

  return (
    <div className={`relative rounded-xl border overflow-hidden transition-all duration-500 ${
      pulsing ? 'border-brand-400/50 shadow-[0_0_24px_rgba(99,102,241,0.12)]' : 'border-surface-border'
    } bg-surface-card`}>
      <div className={`absolute inset-0 bg-brand-600/[0.04] pointer-events-none transition-opacity duration-700 ${pulsing ? 'opacity-100' : 'opacity-0'}`} />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-5 py-4 border-b border-surface-border">
        <div>
          <p className="text-sm font-bold text-slate-100">{enclosure.name}</p>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest">{enclosure.habitat_type} · {enclosure.location_zone}</p>
        </div>
        <div className={`flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full ${
          isConnected ? 'bg-green-500/10 text-green-400' : 'bg-slate-200 text-slate-500'
        }`}>
          <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-400 animate-pulse' : 'bg-slate-600'}`} />
          {isConnected ? 'LIVE' : 'OFFLINE'}
        </div>
      </div>

      {/* Sensor grid */}
      <div className="relative z-10 p-4">
        {!hasData ? (
          <div className="h-32 flex flex-col items-center justify-center gap-2 text-slate-600">
            <Radio className="w-5 h-5 animate-pulse" />
            <p className="text-xs">Awaiting first reading…</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
              {Object.entries(SENSOR_META).map(([type, meta]) => {
                const val = metrics[type];
                if (val === undefined) return null;
                const { Icon, label, unit, color, bg, border } = meta;
                const [safeMin, safeMax] = SAFE_RANGES[type] || [0, Infinity];
                const isOutOfRange = val < safeMin || val > safeMax;
                const avg = averages[type];

                return (
                  <div key={type} className={`${bg} ${border} border rounded-lg p-2.5`}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1">
                        <Icon className={`w-3 h-3 ${isOutOfRange ? 'text-red-400' : color} flex-shrink-0`} />
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${isOutOfRange ? 'text-red-400' : color}`}>{label}</span>
                      </div>
                      {isOutOfRange && <AlertTriangle className="w-3 h-3 text-red-400" />}
                    </div>
                    {/* Current */}
                    <p className={`text-lg font-bold tabular-nums leading-none ${isOutOfRange ? 'text-red-300' : 'text-slate-900'}`}>
                      {val.toFixed(1)}<span className="text-[10px] font-normal text-slate-500 ml-0.5">{unit}</span>
                    </p>
                    <p className="text-[9px] text-slate-600 mt-0.5">Current</p>

                    {/* Averages row (only when expanded) */}
                    {expanded && avg && (
                      <div className="mt-2 pt-2 border-t border-white/5 space-y-1">
                        {[
                          ['Daily',   avg.daily],
                          ['Weekly',  avg.weekly],
                          ['Monthly', avg.monthly],
                        ].map(([period, v]) => (
                          <div key={period} className="flex items-center justify-between">
                            <span className="text-[9px] text-slate-600">{period} Avg</span>
                            <span className="text-[10px] font-semibold text-slate-600 tabular-nums">
                              {v != null ? Number(v).toFixed(1) : '—'}{v != null ? unit : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Expand/collapse averages */}
            <button
              onClick={() => setExpanded(e => !e)}
              className="mt-3 w-full flex items-center justify-center gap-1 text-[10px] text-slate-500 hover:text-slate-700 transition-colors py-1"
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {expanded ? 'Hide Averages' : 'Show Daily / Weekly / Monthly Averages'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Animal Video Feed Card ───────────────────────────────────────────────────
function AnimalVideoCard({ animal, socket, isConnected }) {
  const [feedActive, setFeedActive] = useState(false);
  const [behavior, setBehavior] = useState(null);

  // Listen for behavior events from the simulator
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handle = (data) => {
      if (data.animal_id !== animal.animal_id) return;
      setBehavior(data);
    };

    socket.on('animal_behavior', handle);
    return () => socket.off('animal_behavior', handle);
  }, [socket, isConnected, animal.animal_id]);

  const bStyle = behavior ? (BEHAVIOR_STYLE[behavior.behavior] || BEHAVIOR_STYLE.Inactive) : null;
  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await fetch(`http://localhost:8000/analyze/video?animal_id=${animal.animal_id}`, {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        throw new Error(`Upload failed with status: ${res.status}`);
      }
      
      const data = await res.json();
      console.log(`[CV] Upload successful. Result:`, data);
      
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setIsUploading(false);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-surface-border">
        <div>
          <p className="text-sm font-bold text-slate-100">{animal.name}</p>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest">
            {animal.species?.common_name} · {animal.enclosure?.name}
          </p>
        </div>
        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
          animal.health_status === 'Healthy'
            ? 'bg-green-500/10 text-green-400 border border-green-500/20'
            : animal.health_status === 'Under Treatment'
            ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
            : 'bg-red-500/10 text-red-400 border border-red-500/20'
        }`}>
          {animal.health_status}
        </span>
      </div>

      {/* Video area */}
      <div className="relative bg-black aspect-video flex items-center justify-center group cursor-pointer" onClick={() => window.location.href=`/digital-twin/cv/${animal.animal_id}`}>
        <div className="text-center space-y-3">
          <VideoOff className="w-8 h-8 text-slate-700 mx-auto" />
          <p className="text-xs text-slate-600">Camera Feed Standby</p>
        </div>
        <div className="absolute inset-0 bg-brand-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 items-center justify-center backdrop-blur-sm">
          <div className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white transition-all shadow-[0_0_15px_rgba(79,70,229,0.5)]">
            <Video className="w-3.5 h-3.5" />
            Open Dedicated CV Feed
          </div>
          <p className="text-[10px] text-brand-200 mt-2">Click to connect to live stream</p>
        </div>
      </div>

      {/* ── Behavior Indicator ── */}
      <div className="px-4 py-3 border-t border-surface-border">
        {behavior && bStyle ? (
          <div className={`flex items-center justify-between p-2.5 rounded-lg border ${bStyle.bg} ${bStyle.border} transition-all duration-500`}>
            <div className="flex items-center gap-2.5">
              <span className="text-lg leading-none">{bStyle.emoji}</span>
              <div>
                <p className={`text-sm font-bold ${bStyle.color}`}>{behavior.behavior}</p>
                <p className="text-[9px] text-slate-500">AI Detected Activity</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono text-slate-600">{(behavior.confidence * 100).toFixed(0)}%</p>
              <p className="text-[9px] text-slate-600">conf</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-slate-600 text-xs py-2">
            <Radio className="w-3 h-3 animate-pulse" />
            <span>Waiting for CV inference…</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 flex items-center justify-between text-[10px] text-slate-500 border-t border-surface-border">
        <span>{animal.gender} · {animal.weight_kg} kg</span>
        <span>
          {animal.date_of_birth
            ? `~${new Date().getFullYear() - new Date(animal.date_of_birth).getFullYear()} yrs`
            : 'Age unknown'}
        </span>
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function DigitalTwinPage() {
  const { isConnected, socket } = useTelemetry();

  const { data: enclosures = [], isLoading: loadingEnc } = useQuery({
    queryKey: ['dt_enclosures'],
    queryFn: async () => {
      const { data } = await api.get('/enclosures');
      return Array.isArray(data) ? data : (data?.data || []);
    },
  });

  const { data: animals = [], isLoading: loadingAnimals } = useQuery({
    queryKey: ['dt_animals'],
    queryFn: async () => {
      const { data } = await api.get('/animals?limit=50');
      return Array.isArray(data) ? data : (data?.data || []);
    },
  });

  useEffect(() => {
    if (!socket || !isConnected) return;
    enclosures.forEach(e => socket.emit('subscribe_enclosure', e.enclosure_id));
  }, [socket, isConnected, enclosures]);

  if (loadingEnc || loadingAnimals) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-3">
          <Radio className="w-8 h-8 text-brand-400 animate-pulse mx-auto" />
          <p className="text-slate-600 text-sm">Initializing Digital Twin…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Digital Twin</h1>
          <p className="text-sm text-slate-600 mt-1">Environment telemetry · Animal video feeds · AI behavior detection</p>
        </div>
        <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold ${
          isConnected
            ? 'bg-green-500/10 border-green-500/20 text-green-400'
            : 'bg-red-500/10 border-red-500/20 text-red-400'
        }`}>
          {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {isConnected ? 'System Online — Live Data' : 'Disconnected'}
        </div>
      </div>

      {/* Sensor legend */}
      <div className="flex flex-wrap gap-3">
        {Object.entries(SENSOR_META).map(([type, { Icon, label, color }]) => (
          <div key={type} className="flex items-center gap-1.5 text-[10px] text-slate-600">
            <Icon className={`w-3 h-3 ${color}`} />
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* Enclosures */}
      <section>
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
          Enclosure Environments — {enclosures.length} Active
        </h2>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {enclosures.map(enc => (
            <EnclosureCard key={enc.enclosure_id} enclosure={enc} socket={socket} isConnected={isConnected} />
          ))}
        </div>
      </section>

      {/* Animals */}
      <section>
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">
          Animal Camera Feeds — {animals.length} Animals
        </h2>
        <p className="text-xs text-slate-600 mb-4">Hover cards to connect camera · Activity detected by AI every 10s</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {animals.map(animal => (
            <AnimalVideoCard key={animal.animal_id} animal={animal} socket={socket} isConnected={isConnected} />
          ))}
        </div>
      </section>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { useTelemetry } from '../contexts/TelemetryContext';
import { Video, VideoOff, ArrowLeft, Activity, Radio, Cpu } from 'lucide-react';

const CV_API_URL = 'http://localhost:8000';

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

export default function CVFeedPage() {
  const { animal_id } = useParams();
  const navigate = useNavigate();
  const { isConnected, socket } = useTelemetry();
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [streamActive, setStreamActive] = useState(false);
  const [behavior, setBehavior] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // Fetch animal info
  const { data: animal, isLoading } = useQuery({
    queryKey: ['cv_animal', animal_id],
    queryFn: async () => {
      const { data } = await api.get(`/animals/${animal_id}`);
      return data;
    },
    enabled: !!animal_id
  });

  // Listen to the global socket for behavior broadcasts
  useEffect(() => {
    if (!socket || !isConnected) return;
    const handle = (data) => {
      if (data.animal_id === animal_id) {
        setBehavior(data);
      }
    };
    socket.on('animal_behavior', handle);
    return () => socket.off('animal_behavior', handle);
  }, [socket, isConnected, animal_id]);

  // Start/stop camera
  const toggleCamera = async () => {
    if (streamActive) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
        videoRef.current.src = ""; // Clear file URL if any
      }
      setStreamActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setStreamActive(true);
      setErrorMsg(null);
    } catch (err) {
      console.error("Camera error:", err);
      setErrorMsg("Could not access camera. Please allow permissions or use Video Upload.");
    }
  };

  // Handle local video file upload to simulate stream
  const handleVideoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Create local object URL for the video
    const fileURL = URL.createObjectURL(file);
    
    if (videoRef.current) {
      // Clear existing stream if any
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      videoRef.current.srcObject = null;
      
      // Load video file
      videoRef.current.src = fileURL;
      videoRef.current.loop = true; // Loop the video indefinitely
      videoRef.current.play();
      
      setStreamActive(true);
      setErrorMsg(null);
    }
  };

  // Frame processing loop
  useEffect(() => {
    let interval;
    if (streamActive) {
      interval = setInterval(async () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        setIsProcessing(true);
        try {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          // Get base64 JPEG
          const frameBase64 = canvas.toDataURL('image/jpeg', 0.6);
          
          // Send to CV Service
          const res = await fetch(`${CV_API_URL}/analyze/frame`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              animal_id,
              frameBase64,
              callback: true // the service will post to our backend which broadcasts over socket
            })
          });
          
          if (!res.ok) throw new Error("CV Service returned error");
        } catch (err) {
          console.error("Frame processing error", err);
        } finally {
          setIsProcessing(false);
        }
      }, 10000); // Every 10 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [streamActive, animal_id]);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  if (isLoading) return <div className="p-6 text-slate-900">Loading animal data...</div>;
  if (!animal) return <div className="p-6 text-slate-900">Animal not found.</div>;

  const bStyle = behavior ? (BEHAVIOR_STYLE[behavior.behavior] || BEHAVIOR_STYLE.Inactive) : null;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-surface-border pb-4">
        <button 
          onClick={() => navigate('/digital-twin')}
          className="p-2 bg-surface-card hover:bg-slate-200 rounded-lg transition-colors text-slate-700"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dedicated CV Analysis</h1>
          <p className="text-sm text-slate-600 mt-1">Live Optical Flow & Object Detection for <span className="font-semibold text-brand-400">{animal.name}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Video Area */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative bg-black rounded-xl overflow-hidden aspect-video border border-surface-border flex items-center justify-center">
            
            <video 
              ref={videoRef} 
              className={`w-full h-full object-cover ${!streamActive ? 'hidden' : ''}`}
              playsInline 
              muted 
            />
            
            {/* Hidden canvas for frame extraction */}
            <canvas ref={canvasRef} className="hidden" />

            {!streamActive && (
              <div className="text-center space-y-4">
                <VideoOff className="w-12 h-12 text-slate-700 mx-auto" />
                <p className="text-slate-500 text-sm">Camera Feed Offline</p>
                {errorMsg && <p className="text-red-400 text-xs">{errorMsg}</p>}
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={toggleCamera}
                    className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2"
                  >
                    <Video className="w-4 h-4" /> Live Webcam
                  </button>
                  <label className="px-4 py-2 bg-slate-200 hover:bg-slate-600 text-slate-900 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer">
                    <Video className="w-4 h-4" /> Upload Video
                    <input 
                      type="file" 
                      accept="video/*" 
                      className="hidden" 
                      onChange={handleVideoUpload} 
                    />
                  </label>
                </div>
              </div>
            )}

            {streamActive && (
              <>
                {/* HUD Overlays */}
                <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-xs font-mono text-slate-900">REC</span>
                </div>
                
                <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2">
                  <Cpu className={`w-4 h-4 ${isProcessing ? 'text-brand-400 animate-pulse' : 'text-slate-600'}`} />
                  <span className="text-xs font-mono text-slate-900">{isProcessing ? 'ANALYZING...' : 'IDLE'}</span>
                </div>

                <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                  <button
                    onClick={toggleCamera}
                    className="px-4 py-2 bg-red-600/90 hover:bg-red-500 text-white rounded-full text-xs font-bold transition-colors backdrop-blur-md shadow-lg"
                  >
                    Disconnect Camera
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-4">
          
          {/* Behavior Card */}
          <div className="bg-surface-card border border-surface-border rounded-xl p-5">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-400" /> AI Detection Result
            </h3>
            
            {behavior && bStyle ? (
              <div className={`p-4 rounded-xl border ${bStyle.bg} ${bStyle.border} flex flex-col items-center justify-center text-center space-y-2`}>
                <span className="text-4xl">{bStyle.emoji}</span>
                <p className={`text-xl font-bold ${bStyle.color}`}>{behavior.behavior}</p>
                <div className="flex items-center gap-3 mt-2 text-xs text-slate-600 font-mono">
                  <span>Conf: {(behavior.confidence * 100).toFixed(1)}%</span>
                  <span>•</span>
                  <span>Motion: {behavior.avg_motion?.toFixed(1) || '0'}</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-2">
                  Updated: {new Date(behavior.detected_at).toLocaleTimeString()}
                </p>
              </div>
            ) : (
              <div className="p-6 rounded-xl border border-dashed border-surface-border flex flex-col items-center text-center">
                <Radio className="w-8 h-8 text-slate-600 mb-2 animate-pulse" />
                <p className="text-sm text-slate-600">Waiting for first frame...</p>
                <p className="text-[10px] text-slate-600 mt-1">Frames processed every 10s</p>
              </div>
            )}
          </div>

          {/* Animal Info Card */}
          <div className="bg-surface-card border border-surface-border rounded-xl p-5">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Subject Info</h3>
            <div className="space-y-3">
              <div>
                <p className="text-[10px] text-slate-500">Name</p>
                <p className="text-sm font-semibold text-slate-900">{animal.name}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Species</p>
                <p className="text-sm font-semibold text-slate-900">{animal.species?.common_name}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Enclosure</p>
                <p className="text-sm font-semibold text-slate-900">{animal.enclosure?.name}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Status</p>
                <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  animal.health_status === 'Healthy' ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'
                }`}>
                  {animal.health_status}
                </span>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

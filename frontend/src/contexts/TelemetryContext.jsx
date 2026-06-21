import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import GlobalAlertModal from '../components/GlobalAlertModal';

const TelemetryContext = createContext();

export const useTelemetry = () => useContext(TelemetryContext);

export const TelemetryProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [activeAlerts, setActiveAlerts] = useState([]); // Queue of critical alerts to show
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    // Connect to backend websocket
    // Vite proxies /socket.io to the backend
    const newSocket = io('/', {
      reconnectionAttempts: 5,
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log('[Telemetry] Connected to AWIMS Real-Time Stream');
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
      console.log('[Telemetry] Disconnected');
    });

    // Listen for global alerts from the detection engine
    newSocket.on('awims_alert_global', (alert) => {
      // If critical, push to queue to show modal
      if (alert.severity === 'Critical') {
        setActiveAlerts(prev => [...prev, alert]);
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  // Dismiss alert from queue
  const dismissAlert = (alertId) => {
    setActiveAlerts(prev => prev.filter(a => a.alert_id !== alertId));
  };

  return (
    <TelemetryContext.Provider value={{ socket, isConnected }}>
      {children}
      {activeAlerts.length > 0 && (
        <GlobalAlertModal 
          alert={activeAlerts[0]} 
          onDismiss={() => dismissAlert(activeAlerts[0].alert_id)} 
        />
      )}
    </TelemetryContext.Provider>
  );
};

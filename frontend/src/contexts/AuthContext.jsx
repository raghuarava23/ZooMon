import { createContext, useContext, useState, useEffect } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Rehydrate from localStorage on app boot
  useEffect(() => {
    const stored = localStorage.getItem('szmp_user');
    const token  = localStorage.getItem('szmp_token');
    if (stored && token) {
      setUser(JSON.parse(stored));
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    const { data } = await api.post('/auth/login', { username, password });
    const { accessToken, user: userData } = data;
    localStorage.setItem('szmp_token', accessToken);
    localStorage.setItem('szmp_user',  JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('szmp_token');
    localStorage.removeItem('szmp_user');
    setUser(null);
  };

  const isAdmin = user?.role === 'ADMIN';
  const isVet   = user?.role === 'VETERINARIAN';
  const can     = (...roles) => roles.includes(user?.role);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isAdmin, isVet, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};

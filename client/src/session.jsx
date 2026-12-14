import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Session = createContext(null);
export const useSession = () => useContext(Session);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined while checking, null when signed out

  const refresh = async () => {
    try {
      setSession(await api.get('/auth/me'));
    } catch {
      setSession(null);
    }
  };

  useEffect(() => {
    refresh();
    const ended = () => setSession(null);
    window.addEventListener('session-ended', ended);
    return () => window.removeEventListener('session-ended', ended);
  }, []);

  const signOut = async () => {
    await api.post('/auth/logout');
    setSession(null);
  };

  return (
    <Session.Provider value={{ session, setSession, refresh, signOut, user: session?.user }}>
      {children}
    </Session.Provider>
  );
}

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { apiFetch, readApiError } from '../api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): AuthUser | null {
  const stored = sessionStorage.getItem('stagepass_user');
  if (!stored) return null;
  try {
    return JSON.parse(stored) as AuthUser;
  } catch {
    sessionStorage.removeItem('stagepass_user');
    sessionStorage.removeItem('stagepass_token');
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('stagepass_token'));
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());

  const authenticate = useCallback(async (path: 'login' | 'register', payload: Record<string, string>) => {
    const response = await apiFetch(`/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(await readApiError(response));
    const result = (await response.json()) as AuthResponse;
    sessionStorage.setItem('stagepass_token', result.token);
    sessionStorage.setItem('stagepass_user', JSON.stringify(result.user));
    setToken(result.token);
    setUser(result.user);
  }, []);

  const login = useCallback((email: string, password: string) => authenticate('login', { email, password }), [authenticate]);
  const register = useCallback((name: string, email: string, password: string) => authenticate('register', { name, email, password }), [authenticate]);
  const logout = useCallback(() => {
    sessionStorage.removeItem('stagepass_token');
    sessionStorage.removeItem('stagepass_user');
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, token, login, register, logout }), [user, token, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}

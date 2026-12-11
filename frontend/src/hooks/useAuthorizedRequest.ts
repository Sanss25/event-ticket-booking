import { useCallback } from 'react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';

export function useAuthorizedRequest() {
  const { token, logout } = useAuth();
  return useCallback(async (path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (init.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    const response = await apiFetch(path, { ...init, headers });
    if (response.status === 401) logout();
    return response;
  }, [logout, token]);
}

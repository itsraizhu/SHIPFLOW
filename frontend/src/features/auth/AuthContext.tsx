import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getStoredToken, onUnauthorized, setStoredToken } from '@/lib/api-client';
import { getStoredLocale } from '@/features/i18n/translations';
import { fetchMeRequest, loginRequest, logoutRequest, registerRequest } from './auth-api';
import type { AuthUser, LoginPayload, RegisterPayload } from './auth-types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getStoredToken());

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => onUnauthorized(clearSession), [clearSession]);

  const meQuery = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      const response = await fetchMeRequest();
      return response.data.user;
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthUser> => {
      const response = await loginRequest({
        ...payload,
        device_name: payload.device_name || 'shipflow-web',
      });
      queryClient.clear();
      setStoredToken(response.data.token);
      setToken(response.data.token);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, response.data.user);
      return response.data.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      const response = await registerRequest({
        ...payload,
        device_name: payload.device_name || 'shipflow-web',
        locale: payload.locale ?? getStoredLocale(),
      });
      queryClient.clear();
      setStoredToken(response.data.token);
      setToken(response.data.token);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, response.data.user);
      return response.data.user;
    },
    [queryClient],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      if (getStoredToken()) {
        await logoutRequest();
      }
    } catch {
      // Clear local session even if the server already invalidated the token.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const user = token ? (meQuery.data ?? null) : null;
  const isLoading = Boolean(token) && meQuery.isPending;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return context;
}

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';

type UserRole = 'ADMIN' | 'EMPLEADO';

export interface AuthUser {
  token: string;
  usuarioId: number;
  username: string;
  rol: UserRole;
  personaId: number;
  nombreCompleto: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Verifica si el token JWT está expirado
function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

let logoutCallback: (() => Promise<void>) | null = null;

// Permite que apiClient llame logout al recibir 401
export function registerLogoutCallback(cb: () => Promise<void>) {
  logoutCallback = cb;
}

export async function handleUnauthorized() {
  if (logoutCallback) await logoutCallback();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadUserFromStorage();
  }, []);

  const loadUserFromStorage = async () => {
    try {
      const userData = await AsyncStorage.getItem('@user');
      if (userData) {
        const parsed: AuthUser = JSON.parse(userData);
        // Si el token expiró, limpiar sesión
        if (isTokenExpired(parsed.token)) {
          await AsyncStorage.removeItem('@user');
        } else {
          setUser(parsed);
        }
      }
    } catch {
      await AsyncStorage.removeItem('@user');
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (username: string, password: string): Promise<AuthUser> => {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.LOGIN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Error al iniciar sesión');
    }

    const data = await response.json();
    const userData: AuthUser = {
      token: data.token,
      usuarioId: data.usuarioId,
      username: data.username,
      rol: data.rol,
      personaId: data.personaId,
      nombreCompleto: data.nombreCompleto,
    };

    await AsyncStorage.setItem('@user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = async () => {
    await AsyncStorage.removeItem('@user').catch(() => {});
    setUser(null);
  };

  useEffect(() => {
    registerLogoutCallback(logout);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

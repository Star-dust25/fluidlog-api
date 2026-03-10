import { API_BASE_URL } from '@/constants/api';
import { handleUnauthorized } from '@/contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

async function getToken(): Promise<string | null> {
  try {
    const userData = await AsyncStorage.getItem('@user');
    if (!userData) return null;
    return JSON.parse(userData).token;
  } catch {
    return null;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const token = await getToken();
  const { method = 'GET', body } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions: RequestInit = {
    method,
    headers,
  };

  if (body !== undefined) {
    fetchOptions.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, fetchOptions);

  if (response.status === 401) {
    await handleUnauthorized();
    throw new Error('Sesión expirada. Por favor inicia sesión nuevamente.');
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Error ${response.status}`);
  }

  if (response.status === 204) return undefined as T;

  return response.json();
}
import { useAuth } from '@/contexts/AuthContext';

export function useNuevaVentaRoute(): '/(admin)/nueva-venta' | '/(empleado)/nueva-venta' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/nueva-venta' : '/(empleado)/nueva-venta';
}

export function useVentasRoute(): '/(admin)/ventas' | '/(empleado)/ventas' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/ventas' : '/(empleado)/ventas';
}

export function useDashboardRoute(): '/(admin)/dashboard' | '/(empleado)/dashboard' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/dashboard' : '/(empleado)/dashboard';
}

export function useProductosRoute(): '/(admin)/productos' | '/(empleado)/productos' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/productos' : '/(empleado)/productos';
}

export function usePerfilRoute(): '/(admin)/perfil' | '/(empleado)/perfil' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/perfil' : '/(empleado)/perfil';
}

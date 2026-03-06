import { useAuth } from '@/contexts/AuthContext';

/**
 * Devuelve la ruta correcta hacia "Nueva Venta" según el rol del usuario.
 * Principio DRY: admin y empleado comparten el mismo formulario de venta,
 * pero cada rol lo accede desde su propio grupo de rutas para respetar el layout guard.
 */
export function useNuevaVentaRoute(): '/(admin)/nueva-venta' | '/(empleado)/nueva-venta' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/nueva-venta' : '/(empleado)/nueva-venta';
}

/**
 * Devuelve la ruta correcta del historial de ventas según el rol.
 * Usado en nueva-venta.tsx para redirigir correctamente al finalizar.
 */
export function useVentasRoute(): '/(admin)/ventas' | '/(empleado)/ventas' {
  const { user } = useAuth();
  return user?.rol === 'ADMIN' ? '/(admin)/ventas' : '/(empleado)/ventas';
}


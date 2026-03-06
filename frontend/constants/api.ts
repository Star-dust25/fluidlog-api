import { Platform } from 'react-native';

// URLs de la API
export const API_BASE_URL = __DEV__ 
  ? Platform.OS === 'web'
    ? 'http://localhost:8080/api'
    : 'http://192.168.1.9:8080/api'  // IP local actualizada
  : 'https://tu-servidor.com/api';

export const API_ENDPOINTS = {
  // Autenticación
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  
  // Productos
  PRODUCTOS: '/productos',
  PRODUCTOS_ACTIVOS: '/productos/activos',
  
  // Ventas
  VENTAS: '/ventas',
  VENTAS_PERIODO: '/ventas/periodo',
  VENTAS_BUSCAR: '/ventas/buscar',  // Búsqueda con filtros múltiples
  VENTAS_VENDEDOR: '/ventas/vendedor',  // Usar con /{usuarioId}
  VENTAS_CLIENTE: '/ventas/cliente',  // Usar con /{clienteId}
  VENTAS_TOTAL_PERIODO: '/ventas/total-periodo',
  
  // Clientes
  CLIENTES: '/clientes',
  CLIENTES_ACTIVOS: '/clientes/activos',
  CLIENTES_BUSCAR: '/clientes/buscar',
  CLIENTES_ESTADO: '/clientes',  // Usar con /{id}/estado
  
  // Empleados  
  EMPLEADOS: '/empleados',
  EMPLEADOS_ACTIVOS: '/empleados/activos',
  EMPLEADOS_BUSCAR: '/empleados/buscar',
  EMPLEADOS_ESTADO: '/empleados',  // Usar con /{id}/estado
  EMPLEADOS_SUELDO: '/empleados',  // Usar con /{id}/sueldo
  
  // Egresos
  EGRESOS: '/egresos',
  EGRESOS_PERIODO: '/egresos/periodo',

  // Proveedores
  PROVEEDORES: '/proveedores',
  
  // Clientes a crédito
  CLIENTES_CREDITO: '/clientes-credito',
  CLIENTES_CREDITO_ACTIVOS: '/clientes-credito/activos',
  CLIENTES_CREDITO_BUSCAR: '/clientes-credito/buscar',
  CLIENTES_CREDITO_ESTADO: '/clientes-credito',  // Usar con /{id}/estado
  
  // Ventas a crédito
  VENTAS_CREDITO: '/ventas-credito',
  VENTAS_CREDITO_ESTADO: '/ventas-credito/estado',  // Usar con /{estado}
  VENTAS_CREDITO_CLIENTE: '/ventas-credito/cliente',  // Usar con /{clienteCreditoId}
  VENTAS_CREDITO_MARCAR_PAGADO: '/ventas-credito',  // Usar con /{id}/marcar-pagado
  VENTAS_CREDITO_PROXIMAS_VENCER: '/ventas-credito/proximas-vencer',
  
  // Dashboard
  DASHBOARD_ADMIN: '/dashboard/admin',
  DASHBOARD_EMPLEADO: '/dashboard/empleado',

  // Préstamos de Envases
  PRESTAMOS_ENVASE: '/prestamos-envase',
  PRESTAMOS_ENVASE_PENDIENTES: '/prestamos-envase/pendientes',
  PRESTAMOS_ENVASE_BUSCAR: '/prestamos-envase/buscar',
} as const;

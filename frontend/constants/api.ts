import { Platform } from "react-native";

export const API_BASE_URL = __DEV__
  ? Platform.OS === "web"
    ? "http://92.112.176.81:8080/api"
    : "http://192.168.1.14:8080/api"
  : "http://92.112.176.81:8080/api";

export const API_ENDPOINTS = {
  LOGIN: "/auth/login",
  REGISTER: "/auth/register",
  PRODUCTOS: "/productos",
  PRODUCTOS_ACTIVOS: "/productos/activos",
  VENTAS: "/ventas",
  VENTAS_PERIODO: "/ventas/periodo",
  VENTAS_BUSCAR: "/ventas/buscar",
  VENTAS_TOTAL_PERIODO: "/ventas/total-periodo",
  CLIENTES: "/clientes",
  CLIENTES_ACTIVOS: "/clientes/activos",
  CLIENTES_BUSCAR: "/clientes/buscar",
  CLIENTES_ESTADO: "/clientes",
  EMPLEADOS: "/empleados",
  EMPLEADOS_ACTIVOS: "/empleados/activos",
  EMPLEADOS_BUSCAR: "/empleados/buscar",
  EMPLEADOS_ESTADO: "/empleados",
  EMPLEADOS_SUELDO: "/empleados",
  EGRESOS: "/egresos",
  EGRESOS_PERIODO: "/egresos/periodo",
  PROVEEDORES: "/proveedores",
  CLIENTES_CREDITO: "/clientes-credito",
  CLIENTES_CREDITO_ACTIVOS: "/clientes-credito/activos",
  CLIENTES_CREDITO_BUSCAR: "/clientes-credito/buscar",
  CLIENTES_CREDITO_ESTADO: "/clientes-credito",
  VENTAS_CREDITO: "/ventas-credito",
  VENTAS_CREDITO_ESTADO: "/ventas-credito/estado",
  VENTAS_CREDITO_CLIENTE: "/ventas-credito/cliente",
  VENTAS_CREDITO_PROXIMAS_VENCER: "/ventas-credito/proximas-vencer",
  DASHBOARD_ADMIN: "/dashboard/admin",
  DASHBOARD_EMPLEADO: "/dashboard/empleado",
  PRESTAMOS_ENVASE: "/prestamos-envase",
  PRESTAMOS_ENVASE_PENDIENTES: "/prestamos-envase/pendientes",
  PRESTAMOS_ENVASE_BUSCAR: "/prestamos-envase/buscar",
} as const;

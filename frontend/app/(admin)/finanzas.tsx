import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ActivityIndicator,
  Alert,
  RefreshControl,
  TextInput,
  ScrollView,
  Platform,
  Modal,
  Pressable,
  Animated,
  useWindowDimensions,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  FluentMoneyCalculator20RegularIcon,
  VaadinStockIcon,
  WhhCashregisterIcon,
} from '@/components/ui/custom-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import { useFocusEffect } from 'expo-router';
import NuevoEgreso from './nuevo-egreso';
import FechaPersonalizadaModal from '@/components/productos/FechaPersonalizadaModal';

interface Venta {
  id: number;
  fechaVenta: string;
  total: number;
  tipoVenta: 'CONTADO' | 'CREDITO';
  estado?: string;          // solo crédito: 'PENDIENTE' | 'PAGADO' | 'VENCIDO'
  usuarioId: number;
  usuarioNombre: string;
  clienteId: number;
  clienteNombre: string;
  detalles: DetalleVenta[];
  // Solo ventas a crédito
  montoPagado?: number;
  saldoPendiente?: number;
}

interface DetalleVenta {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvaseAplicado: number;
  subtotal: number;
  /** true = cliente entregó envase vacío (canje); false = sin canje */
  canje: boolean;
}

interface DetalleEgreso {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  precioEnvaseAplicado?: number;
  entregaEnvaseVacio?: boolean;
  cantidadCanje?: number;
}

interface Cliente {
  id: number;
  nombreCompleto: string;
}

interface Empleado {
  id: number;
  nombreCompleto: string;
}

interface Producto {
  id: number;
  nombre: string;
}

interface Egreso {
  id: number;
  fechaEgreso: string;
  descripcion: string;
  monto: number;
  tipo: 'COMPRA_PRODUCTOS' | 'SUELDO_EMPLEADO';
  usuarioRegistroId: number;
  usuarioRegistroNombre: string;
  proveedorId?: number;
  proveedorNombre?: string;
  empleadoId?: number;
  empleadoNombre?: string;
  detalles?: DetalleEgreso[];
}

type TabType = 'ingresos' | 'egresos';

export default function FinanzasScreen() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  // Drawer KPI
  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerAnim = useRef(new Animated.Value(-400)).current;
  const DRAWER_WIDTH = esPC ? 420 : 300;

  const abrirDrawer = () => {
    setDrawerVisible(true);
    Animated.timing(drawerAnim, {
      toValue: 0,
      duration: 280,
      useNativeDriver: true,
    }).start();
  };

  const cerrarDrawer = () => {
    Animated.timing(drawerAnim, {
      toValue: -400,
      duration: 240,
      useNativeDriver: true,
    }).start(() => setDrawerVisible(false));
  };

  const [activeTab, setActiveTab] = useState<TabType>('ingresos');
  
  // Datos de ventas
  const [ventasSeleccionadas, setVentasSeleccionadas] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Paginación local (no afecta los totales, solo la vista)
  const [paginaVentas, setPaginaVentas] = useState(1);
  
  // Datos de egresos
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [egresosSeleccionados, setEgresosSeleccionados] = useState<Set<number>>(new Set());
  const [todosLosEgresos, setTodosLosEgresos] = useState<Egreso[]>([]);
  
  // Filtros
  const [fechaInicio, setFechaInicio] = useState<Date | null>(null);
  const [fechaFin, setFechaFin] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'CONTADO' | 'CREDITO'>('TODOS');
  const [filtroFechaRapida, setFiltroFechaRapida] = useState<'TODOS' | 'HOY' | 'AYER' | 'PERSONALIZADO'>('TODOS');
  const [searchDescripcion, setSearchDescripcion] = useState('');
  const [tipoEgreso, setTipoEgreso] = useState<string>('');  
  
  // Datos originales sin filtrar
  const [todasLasVentas, setTodasLasVentas] = useState<Venta[]>([]);
  
  // Controles del DatePicker (usados en la pestaña Egresos)
  const [mostrarPickerInicio, setMostrarPickerInicio] = useState(false);
  const [mostrarPickerFin, setMostrarPickerFin] = useState(false);

  // Modal de fecha personalizada para Ingresos
  const [mostrarModalFechaPersonalizada, setMostrarModalFechaPersonalizada] = useState(false);
  const [modalFiltrosIngresosVisible, setModalFiltrosIngresosVisible] = useState(false);
  const [modalFiltrosEgresosVisible, setModalFiltrosEgresosVisible] = useState(false);
  const [filtroFechaEgresos, setFiltroFechaEgresos] = useState<'TODOS' | 'HOY' | 'AYER' | 'PERSONALIZADO'>('TODOS');
  const [fechaInicioEgresos, setFechaInicioEgresos] = useState<Date | null>(null);
  const [fechaFinEgresos, setFechaFinEgresos] = useState<Date | null>(null);
  const [mostrarFechaPersonalizadaEgresos, setMostrarFechaPersonalizadaEgresos] = useState(false);
  
  // Modal de resumen
  const [mostrarModalResumen, setMostrarModalResumen] = useState(false);
  const [mostrarModalResumenEgresos, setMostrarModalResumenEgresos] = useState(false);
  
  // Modal de registro de egreso
  const [mostrarModalRegistroEgreso, setMostrarModalRegistroEgreso] = useState(false);
  
  // Modal de detalle de venta
  const [ventaDetalleVisible, setVentaDetalleVisible] = useState(false);
  const [ventaDetalleItem, setVentaDetalleItem] = useState<Venta | null>(null);

  // Modal de detalle de egreso
  const [egresoDetalleVisible, setEgresoDetalleVisible] = useState(false);
  const [egresoDetalleItem, setEgresoDetalleItem] = useState<Egreso | null>(null);

  // Paginación local egresos
  const [paginaEgresos, setPaginaEgresos] = useState(1);

  // Silent-fetch refs: evitan closure obsoleto y bucle infinito
  const hasVentasRef = useRef(false);
  const hasEgresosRef = useRef(false);
  // Cleanup ref: evita setState en componente que perdió foco
  const isActiveRef = useRef(true);

  // Carga inicial
  useFocusEffect(
    React.useCallback(() => {
      isActiveRef.current = true;
      if (activeTab === 'ingresos') {
        cargarVentas(hasVentasRef.current);
      } else {
        cargarEgresos(hasEgresosRef.current);
      }
      return () => {
        isActiveRef.current = false;
      };
    }, [activeTab])  // solo activeTab: cambiar pestaña no actualiza estado → sin bucle
  );

  // ventasFiltradas: memo reactivo — totales siempre sobre el array completo filtrado
  const ventasFiltradas = useMemo(() => {
    let base = [...todasLasVentas];

    // Filtro tipo (Contado / Crédito)
    if (filtroTipo !== 'TODOS') {
      base = base.filter(v => v.tipoVenta === filtroTipo);
    }

    // Filtro de fecha rápido
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const manana = new Date(hoy); manana.setDate(hoy.getDate() + 1);
    const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);

    if (filtroFechaRapida === 'HOY') {
      base = base.filter(v => {
        const f = new Date(v.fechaVenta);
        return f >= hoy && f < manana;
      });
    } else if (filtroFechaRapida === 'AYER') {
      base = base.filter(v => {
        const f = new Date(v.fechaVenta);
        return f >= ayer && f < hoy;
      });
    } else if (filtroFechaRapida === 'PERSONALIZADO') {
      if (fechaInicio) {
        base = base.filter(v => {
          const f = new Date(v.fechaVenta);
          const inicio = new Date(fechaInicio); inicio.setHours(0, 0, 0, 0);
          return f >= inicio;
        });
      }
      if (fechaFin) {
        base = base.filter(v => {
          const f = new Date(v.fechaVenta);
          const fin = new Date(fechaFin); fin.setHours(23, 59, 59, 999);
          return f <= fin;
        });
      }
    }

    // Búsqueda unificada: cliente O producto
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      base = base.filter(v =>
        v.clienteNombre.toLowerCase().includes(q) ||
        v.detalles.some(d => d.productoNombre.toLowerCase().includes(q))
      );
    }

    return base.sort((a, b) =>
      new Date(b.fechaVenta).getTime() - new Date(a.fechaVenta).getTime()
    );
  }, [todasLasVentas, searchQuery, fechaInicio, fechaFin, filtroTipo, filtroFechaRapida]);

  // Resetear página siempre que cambien los filtros
  useEffect(() => { setPaginaVentas(1); }, [searchQuery, fechaInicio, fechaFin, filtroTipo, filtroFechaRapida, todasLasVentas]);
  useEffect(() => { setPaginaEgresos(1); }, [searchDescripcion, tipoEgreso, fechaInicioEgresos, fechaFinEgresos, filtroFechaEgresos, todosLosEgresos]);

  useEffect(() => {
    if (activeTab === 'egresos') {
      aplicarFiltrosLocalesEgresos();
    }
  }, [searchDescripcion, tipoEgreso, fechaInicioEgresos, fechaFinEgresos, filtroFechaEgresos, todosLosEgresos]);

  const cargarVentas = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const headers = {
        'Authorization': `Bearer ${user?.token}`,
        'Content-Type': 'application/json',
      };

      // Cargamos ventas al contado Y ventas a crédito en paralelo
      const [resVentas, resCreditos] = await Promise.all([
        fetch(`${API_BASE_URL}${API_ENDPOINTS.VENTAS}`, { headers }),
        fetch(`${API_BASE_URL}${API_ENDPOINTS.VENTAS_CREDITO}`, { headers }),
      ]);

      if (!isActiveRef.current) return;

      let combined: Venta[] = [];

      if (resVentas.ok) {
        const data = await resVentas.json();
        const mapped: Venta[] = (data as any[]).map((v) => ({
          ...v,
          tipoVenta: 'CONTADO' as const,
        }));
        combined = [...combined, ...mapped];
      }

      if (resCreditos.ok) {
        const data = await resCreditos.json();
        const mapped: Venta[] = (data as any[]).map((c) => ({
          id: c.id,
          fechaVenta: c.fechaVenta,
          total: Number(c.montoTotal ?? 0),
          tipoVenta: 'CREDITO' as const,
          estado: c.estado ?? 'PENDIENTE',
          usuarioId: c.usuarioRegistroId ?? 0,
          usuarioNombre: c.usuarioRegistroNombre ?? '',
          clienteId: c.clienteCreditoId ?? 0,
          clienteNombre: c.clienteCreditoNombre ?? '',
          montoPagado: Number(c.montoPagado ?? 0),
          saldoPendiente: Number(c.saldoPendiente ?? 0),
          detalles: (c.detalles ?? []).map((d: any) => ({
            id: d.id,
            productoId: d.productoId,
            productoNombre: d.productoNombre,
            cantidad: d.cantidad,
            precioUnitario: Number(d.precioUnitario ?? 0),
            subtotal: Number(d.subtotal ?? 0),
            entregaEnvaseVacio: d.canje ?? false,
          })),
        }));
        combined = [...combined, ...mapped];
      }

      // Ordenar combinado por fecha descendente
      const sorted = combined.sort((a, b) => {
        const ta = a.fechaVenta ? new Date(a.fechaVenta).getTime() : 0;
        const tb = b.fechaVenta ? new Date(b.fechaVenta).getTime() : 0;
        return tb - ta;
      });

      if (!isActiveRef.current) return;
      setTodasLasVentas(sorted);
      hasVentasRef.current = true;
    } catch (error) {
      if (isActiveRef.current) Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      if (isActiveRef.current) { setLoading(false); setRefreshing(false); }
    }
  };

  const cargarEgresos = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EGRESOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!isActiveRef.current) return;
      if (response.ok) {
        const data = await response.json();
        // Ordenar por fecha más reciente primero
        const sortedData = data.sort((a: Egreso, b: Egreso) => {
          const fechaA = a.fechaEgreso ? new Date(a.fechaEgreso).getTime() : 0;
          const fechaB = b.fechaEgreso ? new Date(b.fechaEgreso).getTime() : 0;
          return fechaB - fechaA; // Descendente (más reciente primero)
        });
        if (!isActiveRef.current) return;
        setTodosLosEgresos(sortedData);
        setEgresos(sortedData);
        hasEgresosRef.current = true;
      } else {
        if (isActiveRef.current) Alert.alert('Error', 'No se pudieron cargar los egresos');
      }
    } catch (error) {
      if (isActiveRef.current) Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      if (isActiveRef.current) { setLoading(false); setRefreshing(false); }
    }
  };

  const limpiarFiltros = () => {
    setFechaInicio(null);
    setFechaFin(null);
    setSearchQuery('');
    setFiltroTipo('TODOS');
    setFiltroFechaRapida('TODOS');
    setSearchDescripcion('');
    setTipoEgreso('');
    setFiltroFechaEgresos('TODOS');
    setFechaInicioEgresos(null);
    setFechaFinEgresos(null);
    setPaginaVentas(1);
    setVentasSeleccionadas(new Set());
    setEgresosSeleccionados(new Set());
  };

  const aplicarFiltrosLocalesEgresos = () => {
    let egresosFiltrados = [...todosLosEgresos];

    // Filtrar por descripción
    if (searchDescripcion.trim()) {
      egresosFiltrados = egresosFiltrados.filter(egreso =>
        egreso.descripcion.toLowerCase().includes(searchDescripcion.toLowerCase())
      );
    }

    // Filtrar por tipo de egreso
    if (tipoEgreso) {
      egresosFiltrados = egresosFiltrados.filter(egreso =>
        egreso.tipo === tipoEgreso
      );
    }

    // Filtrar por rango de fechas
    if (fechaInicioEgresos) {
      egresosFiltrados = egresosFiltrados.filter(egreso => {
        const fechaEgreso = new Date(egreso.fechaEgreso);
        const inicio = new Date(fechaInicioEgresos);
        inicio.setHours(0, 0, 0, 0);
        return fechaEgreso >= inicio;
      });
    }

    if (fechaFinEgresos) {
      egresosFiltrados = egresosFiltrados.filter(egreso => {
        const fechaEgreso = new Date(egreso.fechaEgreso);
        const fin = new Date(fechaFinEgresos);
        fin.setHours(23, 59, 59, 999);
        return fechaEgreso <= fin;
      });
    }

    // Ordenar por fecha más reciente primero
    egresosFiltrados.sort((a, b) => {
      const fechaA = a.fechaEgreso ? new Date(a.fechaEgreso).getTime() : 0;
      const fechaB = b.fechaEgreso ? new Date(b.fechaEgreso).getTime() : 0;
      return fechaB - fechaA; // Descendente (más reciente primero)
    });

    setEgresos(egresosFiltrados);
  };

  const formatearFechaCorta = (fecha: Date) => {
    return fecha.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatearFechaInput = (fecha: Date) => {
    // Formato YYYY-MM-DD para input de fecha
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, '0');
    const day = String(fecha.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parsearFechaInput = (dateString: string) => {
    // Parsear fecha desde formato YYYY-MM-DD
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const onChangeFechaInicio = (event: any, selectedDate?: Date) => {
    setMostrarPickerInicio(Platform.OS === 'ios');
    if (selectedDate) {
      setFechaInicio(selectedDate);
    }
  };

  const onChangeFechaFin = (event: any, selectedDate?: Date) => {
    setMostrarPickerFin(Platform.OS === 'ios');
    if (selectedDate) {
      setFechaFin(selectedDate);
    }
  };

  const handleFechaInicioWeb = (e: any) => {
    const value = e.target.value;
    if (value) {
      setFechaInicio(parsearFechaInput(value));
    } else {
      setFechaInicio(null);
    }
  };

  const handleFechaFinWeb = (e: any) => {
    const value = e.target.value;
    if (value) {
      setFechaFin(parsearFechaInput(value));
    } else {
      setFechaFin(null);
    }
  };

  const toggleSeleccionVenta = (idUnico: string) => {
    const nuevasSeleccionadas = new Set(ventasSeleccionadas);
    if (nuevasSeleccionadas.has(idUnico)) {
      nuevasSeleccionadas.delete(idUnico);
    } else {
      nuevasSeleccionadas.add(idUnico);
    }
    setVentasSeleccionadas(nuevasSeleccionadas);
  };

  const toggleSeleccionEgreso = (id: number) => {
    const nuevasSeleccionadas = new Set(egresosSeleccionados);
    if (nuevasSeleccionadas.has(id)) {
      nuevasSeleccionadas.delete(id);
    } else {
      nuevasSeleccionadas.add(id);
    }
    setEgresosSeleccionados(nuevasSeleccionadas);
  };

  const calcularResumenFinanciero = () => {
    return ventasFiltradas.reduce(
      (acc, venta) => {
        const monto = venta.total ?? 0;
        if (venta.tipoVenta === 'CREDITO') {
          acc.credito += monto;
          // saldoPendiente = montoTotal - montoPagado (lo devuelve el backend)
          acc.porCobrar += venta.saldoPendiente ?? 0;
        } else {
          acc.contado += monto;
        }
        acc.total += monto;
        return acc;
      },
      { contado: 0, credito: 0, total: 0, porCobrar: 0 }
    );
  };

  const calcularTotalEgresos = () => {
    return egresos.reduce((sum, egreso) => sum + egreso.monto, 0);
  };

  const calcularTotalSeleccionadas = () => {
    return todasLasVentas
      .filter(venta => ventasSeleccionadas.has(`${venta.tipoVenta}-${venta.id}`))
      .reduce((sum, venta) => sum + venta.total, 0);
  };

  const calcularTotalEgresosSeleccionados = () => {
    return egresos
      .filter(egreso => egresosSeleccionados.has(egreso.id))
      .reduce((sum, egreso) => sum + egreso.monto, 0);
  };

  const obtenerVentasSeleccionadasDetalle = () => {
    return todasLasVentas.filter(venta => ventasSeleccionadas.has(`${venta.tipoVenta}-${venta.id}`));
  };

  const obtenerEgresosSeleccionadosDetalle = () => {
    return egresos.filter(egreso => egresosSeleccionados.has(egreso.id));
  };

  const calcularDesglosePorProducto = () => {
    const ventasSelec = obtenerVentasSeleccionadasDetalle();
    const desglose: {
      [key: string]: {
        cantidad: number;
        total: number;
        intercambio: { cantidad: number; total: number };
        pagado: { cantidad: number; total: number };
      };
    } = {};

    ventasSelec.forEach(venta => {
      venta.detalles.forEach(detalle => {
        if (!desglose[detalle.productoNombre]) {
          desglose[detalle.productoNombre] = {
            cantidad: 0, total: 0,
            intercambio: { cantidad: 0, total: 0 },
            pagado: { cantidad: 0, total: 0 },
          };
        }
        desglose[detalle.productoNombre].cantidad += detalle.cantidad;
        desglose[detalle.productoNombre].total += detalle.subtotal;
        if (esEnvaseEntregado(detalle)) {
          desglose[detalle.productoNombre].intercambio.cantidad += detalle.cantidad;
          desglose[detalle.productoNombre].intercambio.total += detalle.subtotal;
        } else {
          desglose[detalle.productoNombre].pagado.cantidad += detalle.cantidad;
          desglose[detalle.productoNombre].pagado.total += detalle.subtotal;
          if ((desglose[detalle.productoNombre] as any).precioEnvaseUnit === undefined) {
            (desglose[detalle.productoNombre] as any).precioEnvaseUnit = detalle.precioEnvaseAplicado ?? 0;
          }
        }
      });
    });

    return Object.entries(desglose).map(([nombre, datos]) => ({
      nombre,
      cantidad: datos.cantidad,
      total: datos.total,
      intercambio: datos.intercambio,
      pagado: datos.pagado,
      precioEnvaseUnit: (datos as any).precioEnvaseUnit ?? 0,
    }));
  };

  const calcularDesglosePorTipo = () => {
    const egresosSelec = obtenerEgresosSeleccionadosDetalle();
    const desglose: { [key: string]: { cantidad: number; total: number } } = {};

    const tipoLabels: { [key: string]: string } = {
      'COMPRA_PRODUCTOS': 'Compra de Productos',
      'SUELDO_EMPLEADO': 'Sueldo de Empleado',
      'SERVICIOS': 'Servicios',
    };

    egresosSelec.forEach(egreso => {
      const tipoLabel = tipoLabels[egreso.tipo];
      if (!desglose[tipoLabel]) {
        desglose[tipoLabel] = { cantidad: 0, total: 0 };
      }
      desglose[tipoLabel].cantidad += 1;
      desglose[tipoLabel].total += egreso.monto;
    });

    return Object.entries(desglose).map(([nombre, datos]) => ({
      nombre,
      cantidad: datos.cantidad,
      total: datos.total,
    }));
  };

  const formatearFecha = (fechaStr: string) => {
    const fecha = new Date(fechaStr);
    return fecha.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Elimina partes 'NA' o 'null' que son placeholders del backend
  const limpiarNombre = (nombre: string): string =>
    (nombre ?? '')
      .split(' ')
      .filter(p => p.toLowerCase() !== 'na' && p.toLowerCase() !== 'null' && p.trim() !== '')
      .join(' ')
      .trim() || 'Cliente General';

  /**
   * Parsea fechas del backend (LocalDateTime sin zona horaria).
   * El backend guarda en UTC → appendar 'Z' para que JS lo trate como UTC
   * y la conversión a hora local (América/Lima UTC-5) sea correcta.
   */
  const parseFechaEgreso = (str: string): Date => {
    if (!str) return new Date();
    // Si ya tiene info de zona horaria, parsear directo
    if (str.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(str)) return new Date(str);
    // Sin zona → asumir UTC
    return new Date(str + 'Z');
  };

  /**
   * Candado de seguridad: si canje es true OR el precio del envase es 0,
   * tratamos el detalle como 'Envase entregado'.
   * Solo mostramos 'Sin envase' cuando hay un cargo real (precioEnvaseAplicado > 0).
   */
  const esEnvaseEntregado = (d: DetalleVenta): boolean =>
    d.canje === true || (d.precioEnvaseAplicado ?? 0) === 0;

  const renderVentaItem = ({ item }: { item: Venta }) => {
    const esCredito = item.tipoVenta === 'CREDITO';
    const nombreCliente = limpiarNombre(item.clienteNombre ?? '');
    const idUnico = `${item.tipoVenta}-${item.id}`;
    const isSelected = ventasSeleccionadas.has(idUnico);

    const fecha = new Date(item.fechaVenta);
    const fechaCorta = fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const horaCorta = fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

    const modoSeleccion = ventasSeleccionadas.size > 0;

    const handlePress = () => {
      if (modoSeleccion) {
        toggleSeleccionVenta(idUnico);
      } else {
        setVentaDetalleItem(item);
        setVentaDetalleVisible(true);
      }
    };

    return (
      <TouchableOpacity
        style={[styles.ventaCard, isSelected && styles.ventaCardSelected]}
        onPress={handlePress}
        onLongPress={() => toggleSeleccionVenta(idUnico)}
        delayLongPress={200}
        activeOpacity={0.82}
      >
        {/* Fila 1: Nombre cliente + Fecha/Hora */}
        <View style={styles.ventaCardRow}>
          <Text style={[styles.ventaCardCliente, { flex: 1 }]} numberOfLines={1}>
            {nombreCliente}
          </Text>
          <Text style={styles.ventaCardFechaHora}>{fechaCorta}  {horaCorta}</Text>
        </View>

        {/* Fila 2: Badge tipo + Total */}
        <View style={[styles.ventaCardRow, { marginTop: 6 }]}>
          <View style={[styles.ventaCardBadge, esCredito ? styles.ventaCardBadgeCredito : styles.ventaCardBadgeContado]}>
            <Text style={[styles.ventaCardBadgeText, { color: esCredito ? '#92400E' : '#065F46' }]}>
              {esCredito ? 'Crédito' : 'Contado'}
            </Text>
          </View>
          <Text style={[styles.ventaCardTotal, { color: esCredito ? '#D97706' : '#059669' }]}>
            S/ {item.total.toFixed(2)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEgresoItem = ({ item }: { item: Egreso }) => {
    const esCompra = item.tipo === 'COMPRA_PRODUCTOS';
    const nombrePrincipal = esCompra
      ? (limpiarNombre(item.proveedorNombre ?? '') || 'Proveedor')
      : (limpiarNombre(item.empleadoNombre ?? '') || 'Empleado');
    const isSelected = egresosSeleccionados.has(item.id);
    const modoSeleccion = egresosSeleccionados.size > 0;

    const fecha = parseFechaEgreso(item.fechaEgreso);
    const fechaCorta = fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const horaCorta = fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

    const handlePress = () => {
      if (modoSeleccion) {
        toggleSeleccionEgreso(item.id);
      } else {
        setEgresoDetalleItem(item);
        setEgresoDetalleVisible(true);
      }
    };

    return (
      <TouchableOpacity
        style={[styles.ventaCard, isSelected && styles.egresoCardSelected]}
        onPress={handlePress}
        onLongPress={() => toggleSeleccionEgreso(item.id)}
        delayLongPress={200}
        activeOpacity={0.82}
      >
        {/* Fila 1: Nombre + Fecha/Hora */}
        <View style={styles.ventaCardRow}>
          <Text style={[styles.ventaCardCliente, { flex: 1 }]} numberOfLines={1}>
            {nombrePrincipal}
          </Text>
          <Text style={styles.ventaCardFechaHora}>{fechaCorta}  {horaCorta}</Text>
        </View>

        {/* Fila 2: Badge tipo + Monto */}
        <View style={[styles.ventaCardRow, { marginTop: 6 }]}>
          <View style={[styles.ventaCardBadge, esCompra ? styles.egresoCardBadgeCompra : styles.egresoCardBadgeSueldo]}>
            <Text style={[styles.ventaCardBadgeText, { color: esCompra ? '#1D4ED8' : '#92400E' }]}>
              {esCompra ? 'Compra' : 'Sueldo'}
            </Text>
          </View>
          <Text style={[styles.ventaCardTotal, { color: '#EF4444' }]}>
            -S/ {item.monto.toFixed(2)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Tabs */}
      <View style={[styles.tabsContainer, esPC && styles.tabsContainerPC]}>
        <View style={[styles.tabsInner, esPC && styles.tabsInnerPC]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'ingresos' && styles.tabActive]}
          onPress={() => setActiveTab('ingresos')}
        >
          <Ionicons
            name="trending-up"
            size={20}
            color={activeTab === 'ingresos' ? '#315762' : '#9CA3AF'}
          />
          <Text style={[styles.tabText, activeTab === 'ingresos' && styles.tabTextActive]}>
            Ingresos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'egresos' && styles.tabActive]}
          onPress={() => setActiveTab('egresos')}
        >
          <Ionicons
            name="trending-down"
            size={20}
            color={activeTab === 'egresos' ? '#315762' : '#9CA3AF'}
          />
          <Text style={[styles.tabText, activeTab === 'egresos' && styles.tabTextActive]}>
            Egresos
          </Text>
        </TouchableOpacity>
        </View>
      </View>

      {/* Contenido según tab activo */}
      {activeTab === 'egresos' ? (
        <>
          {/* Búsqueda + Filtros + Registrar */}
          <View style={[styles.searchFiltrosRow, esPC && styles.searchFiltrosRowPC]}>
            <View style={[styles.searchFiltrosInner, esPC && styles.searchFiltrosInnerPC]}>
            <View style={[styles.searchInputWrapper, { flex: 1 }]}>
              <Ionicons name="search-outline" size={15} color="#9CA3AF" style={{ marginRight: 6 }} />
              <TextInput
                style={[styles.searchInputInner, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                value={searchDescripcion}
                onChangeText={setSearchDescripcion}
                placeholder="Buscar por descripción..."
                placeholderTextColor="#9CA3AF"
              />
              {searchDescripcion.length > 0 && (
                <TouchableOpacity onPress={() => setSearchDescripcion('')}>
                  <Ionicons name="close-circle" size={17} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={styles.kpiBtnCompacto}
              onPress={abrirDrawer}
            >
              <Ionicons name="stats-chart-outline" size={17} color="#315762" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.filtrosBtnCompacto}
              onPress={() => setModalFiltrosEgresosVisible(true)}
            >
              <Ionicons name="options-outline" size={17} color="#315762" />
              <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>
              {(filtroFechaEgresos !== 'TODOS' || tipoEgreso !== '') && (
                <View style={styles.filtrosBadge} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.egresosAddBtn}
              onPress={() => setMostrarModalRegistroEgreso(true)}
            >
              <Ionicons name="add" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            </View>
          </View>

          {/* Lista de egresos */}
          <View style={{ flex: 1 }}>
            {loading && todosLosEgresos.length === 0 ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#315762" />
              </View>
            ) : esPC ? (
              // ── PC: ScrollView + grid 2 columnas ──
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ flexGrow: 1 }}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => { setRefreshing(true); cargarEgresos(); }}
                    colors={['#315762']}
                  />
                }
              >
                <View style={styles.listContentPC}>
                  {egresos.slice((paginaEgresos - 1) * 10, paginaEgresos * 10).length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Ionicons name="wallet-outline" size={80} color="#D1D5DB" />
                      <Text style={styles.emptyText}>No hay egresos registrados</Text>
                    </View>
                  ) : (
                    <View style={styles.pcGrid}>
                      {egresos.slice((paginaEgresos - 1) * 10, paginaEgresos * 10).map((item) => (
                        <View key={item.id} style={styles.pcGridItem}>
                          {renderEgresoItem({ item })}
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {/* Paginación DENTRO del ScrollView */}
                {(() => {
                  const totalPaginasEgresos = Math.max(1, Math.ceil(egresos.length / 10));
                  if (totalPaginasEgresos <= 1) return null;
                  return (
                    <View style={styles.paginationContainer}>
                      <View style={[styles.paginationInner, styles.paginationInnerPC]}>
                        <TouchableOpacity
                          disabled={paginaEgresos === 1}
                          onPress={() => setPaginaEgresos(p => p - 1)}
                          style={[styles.pageBtn, paginaEgresos === 1 && styles.pageBtnDisabled]}
                        >
                          <Ionicons name="chevron-back" size={16} color={paginaEgresos === 1 ? '#D1D5DB' : '#315762'} />
                          <Text style={[styles.pageBtnText, paginaEgresos === 1 && styles.pageBtnTextDisabled]}>Anterior</Text>
                        </TouchableOpacity>
                        <Text style={styles.pageInfo}>Página {paginaEgresos} de {totalPaginasEgresos}</Text>
                        <TouchableOpacity
                          disabled={paginaEgresos === totalPaginasEgresos}
                          onPress={() => setPaginaEgresos(p => p + 1)}
                          style={[styles.pageBtn, paginaEgresos === totalPaginasEgresos && styles.pageBtnDisabled]}
                        >
                          <Text style={[styles.pageBtnText, paginaEgresos === totalPaginasEgresos && styles.pageBtnTextDisabled]}>Siguiente</Text>
                          <Ionicons name="chevron-forward" size={16} color={paginaEgresos === totalPaginasEgresos ? '#D1D5DB' : '#315762'} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })()}
              </ScrollView>
            ) : (
              // ── Mobile: FlatList original sin cambios ──
              <FlatList
                data={egresos.slice((paginaEgresos - 1) * 10, paginaEgresos * 10)}
                renderItem={renderEgresoItem}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listContainer}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => {
                      setRefreshing(true);
                      cargarEgresos();
                    }}
                    colors={['#315762']}
                  />
                }
                ListFooterComponent={() => {
                  const totalPaginasEgresos = Math.max(1, Math.ceil(egresos.length / 10));
                  if (totalPaginasEgresos <= 1) return null;
                  return (
                    <View style={styles.paginationRow}>
                      <TouchableOpacity
                        disabled={paginaEgresos === 1}
                        onPress={() => setPaginaEgresos(p => p - 1)}
                        style={[styles.pageBtn, paginaEgresos === 1 && styles.pageBtnDisabled]}
                      >
                        <Ionicons name="chevron-back" size={16} color={paginaEgresos === 1 ? '#D1D5DB' : '#315762'} />
                        <Text style={[styles.pageBtnText, paginaEgresos === 1 && styles.pageBtnTextDisabled]}>Anterior</Text>
                      </TouchableOpacity>
                      <Text style={styles.pageInfo}>Página {paginaEgresos} de {totalPaginasEgresos}</Text>
                      <TouchableOpacity
                        disabled={paginaEgresos === totalPaginasEgresos}
                        onPress={() => setPaginaEgresos(p => p + 1)}
                        style={[styles.pageBtn, paginaEgresos === totalPaginasEgresos && styles.pageBtnDisabled]}
                      >
                        <Text style={[styles.pageBtnText, paginaEgresos === totalPaginasEgresos && styles.pageBtnTextDisabled]}>Siguiente</Text>
                        <Ionicons name="chevron-forward" size={16} color={paginaEgresos === totalPaginasEgresos ? '#D1D5DB' : '#315762'} />
                      </TouchableOpacity>
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Ionicons name="wallet-outline" size={80} color="#D1D5DB" />
                    <Text style={styles.emptyText}>No hay egresos registrados</Text>
                  </View>
                }
              />
            )}
          </View>
        </>
      ) : (
        <>
          {/* Búsqueda + Filtros */}
          <View style={[styles.searchFiltrosRow, esPC && styles.searchFiltrosRowPC]}>
            <View style={[styles.searchFiltrosInner, esPC && styles.searchFiltrosInnerPC]}>
            <View style={[styles.searchInputWrapper, { flex: 1 }]}>
              <Ionicons name="search-outline" size={15} color="#9CA3AF" style={{ marginRight: 6 }} />
              <TextInput
                style={[styles.searchInputInner, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Buscar por cliente o producto..."
                placeholderTextColor="#9CA3AF"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={17} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={styles.kpiBtnCompacto}
              onPress={abrirDrawer}
            >
              <Ionicons name="stats-chart-outline" size={17} color="#315762" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.filtrosBtnCompacto}
              onPress={() => setModalFiltrosIngresosVisible(true)}
            >
              <Ionicons name="options-outline" size={17} color="#315762" />
              <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>
              {(filtroFechaRapida !== 'TODOS' || filtroTipo !== 'TODOS') && (
                <View style={styles.filtrosBadge} />
              )}
            </TouchableOpacity>
            </View>
          </View>

      {/* Lista de ventas */}
      <View style={{ flex: 1 }}>
        {loading && todasLasVentas.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#315762" />
          </View>
        ) : esPC ? (
          // ── PC: ScrollView + grid 2 columnas ──
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => { setRefreshing(true); cargarVentas(); }}
                colors={['#315762']}
              />
            }
          >
            <View style={styles.listContentPC}>
              {ventasFiltradas.slice((paginaVentas - 1) * 10, paginaVentas * 10).length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="receipt-outline" size={80} color="#D1D5DB" />
                  <Text style={styles.emptyText}>No hay ventas registradas</Text>
                </View>
              ) : (
                <View style={styles.pcGrid}>
                  {ventasFiltradas.slice((paginaVentas - 1) * 10, paginaVentas * 10).map((item) => (
                    <View key={`${item.tipoVenta}-${item.id}`} style={styles.pcGridItem}>
                      {renderVentaItem({ item })}
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Paginación DENTRO del ScrollView — patrón ventas.tsx */}
            {(() => {
              const totalPaginasVentas = Math.max(1, Math.ceil(ventasFiltradas.length / 10));
              if (totalPaginasVentas <= 1) return null;
              return (
                <View style={styles.paginationContainer}>
                  <View style={[styles.paginationInner, styles.paginationInnerPC]}>
                    <TouchableOpacity
                      disabled={paginaVentas === 1}
                      onPress={() => setPaginaVentas(p => p - 1)}
                      style={[styles.pageBtn, paginaVentas === 1 && styles.pageBtnDisabled]}
                    >
                      <Ionicons name="chevron-back" size={16} color={paginaVentas === 1 ? '#D1D5DB' : '#315762'} />
                      <Text style={[styles.pageBtnText, paginaVentas === 1 && styles.pageBtnTextDisabled]}>Anterior</Text>
                    </TouchableOpacity>
                    <Text style={styles.pageInfo}>Página {paginaVentas} de {totalPaginasVentas}</Text>
                    <TouchableOpacity
                      disabled={paginaVentas === totalPaginasVentas}
                      onPress={() => setPaginaVentas(p => p + 1)}
                      style={[styles.pageBtn, paginaVentas === totalPaginasVentas && styles.pageBtnDisabled]}
                    >
                      <Text style={[styles.pageBtnText, paginaVentas === totalPaginasVentas && styles.pageBtnTextDisabled]}>Siguiente</Text>
                      <Ionicons name="chevron-forward" size={16} color={paginaVentas === totalPaginasVentas ? '#D1D5DB' : '#315762'} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })()}
          </ScrollView>
        ) : (
          // ── Mobile: FlatList original sin cambios ──
          <FlatList
            data={ventasFiltradas.slice((paginaVentas - 1) * 10, paginaVentas * 10)}
            renderItem={renderVentaItem}
            keyExtractor={(item) => `${item.tipoVenta}-${item.id}`}
            contentContainerStyle={styles.listContainer}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  cargarVentas();
                }}
                colors={['#315762']}
              />
            }
            ListFooterComponent={() => {
              const totalPaginasVentas = Math.max(1, Math.ceil(ventasFiltradas.length / 10));
              if (totalPaginasVentas <= 1) return null;
              return (
                <View style={styles.paginationRow}>
                  <TouchableOpacity
                    disabled={paginaVentas === 1}
                    onPress={() => setPaginaVentas(p => p - 1)}
                    style={[styles.pageBtn, paginaVentas === 1 && styles.pageBtnDisabled]}
                  >
                    <Ionicons name="chevron-back" size={16} color={paginaVentas === 1 ? '#D1D5DB' : '#315762'} />
                    <Text style={[styles.pageBtnText, paginaVentas === 1 && styles.pageBtnTextDisabled]}>Anterior</Text>
                  </TouchableOpacity>
                  <Text style={styles.pageInfo}>Página {paginaVentas} de {totalPaginasVentas}</Text>
                  <TouchableOpacity
                    disabled={paginaVentas === totalPaginasVentas}
                    onPress={() => setPaginaVentas(p => p + 1)}
                    style={[styles.pageBtn, paginaVentas === totalPaginasVentas && styles.pageBtnDisabled]}
                  >
                    <Text style={[styles.pageBtnText, paginaVentas === totalPaginasVentas && styles.pageBtnTextDisabled]}>Siguiente</Text>
                    <Ionicons name="chevron-forward" size={16} color={paginaVentas === totalPaginasVentas ? '#D1D5DB' : '#315762'} />
                  </TouchableOpacity>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="receipt-outline" size={80} color="#D1D5DB" />
                <Text style={styles.emptyText}>No hay ventas registradas</Text>
              </View>
            }
          />
        )}
      </View>

      {/* Footer de selección inteligente (ingresos) */}
      {ventasSeleccionadas.size > 0 && activeTab === 'ingresos' && (
        <View style={styles.selectionFooter}>
          <View style={[styles.selectionFooterInner, esPC && styles.selectionFooterInnerPC]}>
          <View style={styles.selectionFooterInfo}>
            <Text style={styles.selectionFooterCount}>{ventasSeleccionadas.size} selec.</Text>
            <Text style={styles.selectionFooterTotal}>S/ {calcularTotalSeleccionadas().toFixed(2)}</Text>
          </View>
          <TouchableOpacity
            style={styles.selectionFooterBtnPage}
            onPress={() => {
              const datosPaginados = ventasFiltradas.slice((paginaVentas - 1) * 10, paginaVentas * 10);
              setVentasSeleccionadas(prev => {
                const nuevas = new Set(prev);
                datosPaginados.forEach(v => nuevas.add(`${v.tipoVenta}-${v.id}`));
                return nuevas;
              });
            }}
          >
            <Ionicons name="checkmark-done-outline" size={15} color="#315762" />
            <Text style={styles.selectionFooterBtnPageText}>Página</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selectionFooterBtnClear}
            onPress={() => setVentasSeleccionadas(new Set())}
          >
            <Ionicons name="close-outline" size={15} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selectionFooterBtnResumen}
            onPress={() => setMostrarModalResumen(true)}
          >
            <Ionicons name="stats-chart" size={15} color="#FFFFFF" />
            <Text style={styles.selectionFooterBtnResumenText}>Resumen</Text>
          </TouchableOpacity>
          </View>
        </View>
      )}
        </>
      )}

      {/* Modal Fecha Personalizada — Ingresos */}
      <FechaPersonalizadaModal
        visible={mostrarModalFechaPersonalizada}
        onClose={() => setMostrarModalFechaPersonalizada(false)}
        onAplicar={(inicio, fin) => {
          setFiltroFechaRapida('PERSONALIZADO');
          setFechaInicio(new Date(inicio + 'T00:00:00'));
          setFechaFin(new Date(fin + 'T23:59:59'));
          setMostrarModalFechaPersonalizada(false);
        }}
      />

      {/* Footer de selección de egresos */}
      {egresosSeleccionados.size > 0 && activeTab === 'egresos' && (
        <View style={styles.selectionFooter}>
          <View style={[styles.selectionFooterInner, esPC && styles.selectionFooterInnerPC]}>
          <View style={styles.selectionFooterInfo}>
            <Text style={styles.selectionFooterCount}>{egresosSeleccionados.size} selec.</Text>
            <Text style={[styles.selectionFooterTotal, { color: '#EF4444' }]}>-S/ {calcularTotalEgresosSeleccionados().toFixed(2)}</Text>
          </View>
          <TouchableOpacity
            style={styles.selectionFooterBtnPage}
            onPress={() => {
              const datosPaginados = egresos.slice((paginaEgresos - 1) * 10, paginaEgresos * 10);
              setEgresosSeleccionados(prev => {
                const nuevas = new Set(prev);
                datosPaginados.forEach(e => nuevas.add(e.id));
                return nuevas;
              });
            }}
          >
            <Ionicons name="checkmark-done-outline" size={15} color="#315762" />
            <Text style={styles.selectionFooterBtnPageText}>Página</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selectionFooterBtnClear}
            onPress={() => setEgresosSeleccionados(new Set())}
          >
            <Ionicons name="close-outline" size={15} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selectionFooterBtnResumen}
            onPress={() => setMostrarModalResumenEgresos(true)}
          >
            <Ionicons name="stats-chart" size={15} color="#FFFFFF" />
            <Text style={styles.selectionFooterBtnResumenText}>Resumen</Text>
          </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Modal de Detalle de Venta */}
      <Modal
        visible={ventaDetalleVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setVentaDetalleVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setVentaDetalleVisible(false)}>
          <Pressable onPress={() => {}} style={styles.detalleVentaContent}>
            {/* Header */}
            <View style={styles.detalleVentaHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.detalleVentaCliente} numberOfLines={1}>
                  {limpiarNombre(ventaDetalleItem?.clienteNombre ?? '')}
                </Text>
                <Text style={styles.detalleVentaFecha}>
                  {ventaDetalleItem ? new Date(ventaDetalleItem.fechaVenta).toLocaleString('es-PE', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  }) : ''}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[
                  styles.ventaCardBadge,
                  ventaDetalleItem?.tipoVenta === 'CREDITO' ? styles.ventaCardBadgeCredito : styles.ventaCardBadgeContado,
                ]}>
                  <Text style={[
                    styles.ventaCardBadgeText,
                    { color: ventaDetalleItem?.tipoVenta === 'CREDITO' ? '#92400E' : '#065F46' },
                  ]}>
                    {ventaDetalleItem?.tipoVenta === 'CREDITO' ? 'Crédito' : 'Contado'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setVentaDetalleVisible(false)}>
                  <Ionicons name="close" size={26} color="#6B7280" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Cuerpo */}
            <ScrollView style={styles.detalleVentaBody} showsVerticalScrollIndicator={false}>
              {/* Estado crédito */}
              {ventaDetalleItem?.tipoVenta === 'CREDITO' && (
                <View style={styles.detalleVentaCreditoCard}>
                  <Ionicons
                    name={ventaDetalleItem.estado === 'PAGADO' ? 'checkmark-circle' : 'time'}
                    size={18}
                    color={ventaDetalleItem.estado === 'PAGADO' ? '#059669' : '#D97706'}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[
                      styles.detalleVentaCreditoEstado,
                      { color: ventaDetalleItem.estado === 'PAGADO' ? '#059669' : '#D97706' },
                    ]}>
                      {ventaDetalleItem.estado === 'PAGADO' ? 'Cobrado' : 'Pendiente de cobro'}
                    </Text>
                    {ventaDetalleItem.estado !== 'PAGADO' && (
                      <Text style={styles.detalleVentaCreditoSaldo}>
                        Por cobrar: S/ {(ventaDetalleItem.saldoPendiente ?? 0).toFixed(2)}
                      </Text>
                    )}
                    {(ventaDetalleItem.montoPagado ?? 0) > 0 && (
                      <Text style={styles.detalleVentaCreditoPagado}>
                        Pagado: S/ {(ventaDetalleItem.montoPagado ?? 0).toFixed(2)}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {/* Productos */}
              <Text style={[styles.detalleVentaSeccionTitulo, ventaDetalleItem?.tipoVenta === 'CREDITO' ? { marginTop: 12 } : {}]}>Productos</Text>
              {(ventaDetalleItem?.detalles ?? []).map((d, idx) => {
                const precioEnvaseUnit = d.precioEnvaseAplicado ?? 0;
                const envaseGratis = esEnvaseEntregado(d);
                const costoGas = d.precioUnitario * d.cantidad;
                const costoEnvase = envaseGratis ? 0 : precioEnvaseUnit * d.cantidad;
                return (
                  <View key={idx} style={styles.detalleVentaProductoRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detalleVentaProductoNombre}>{d.productoNombre}</Text>
                      <View style={styles.detalleVentaTicketPrecioRow}>
                        <Text style={styles.detalleVentaProductoPrecio}>
                          {d.cantidad} × S/ {d.precioUnitario.toFixed(2)}
                        </Text>
                        <Text style={styles.detalleVentaProductoSubtotal}>
                          S/ {costoGas.toFixed(2)}
                        </Text>
                      </View>
                      {!envaseGratis && costoEnvase > 0 && (
                        <View style={styles.detalleVentaTicketPrecioRow}>
                          <Text style={[styles.detalleVentaProductoPrecio, { color: '#D97706' }]}>
                            Sin envase (+S/ {precioEnvaseUnit.toFixed(2)} × {d.cantidad})
                          </Text>
                          <Text style={[styles.detalleVentaProductoSubtotal, { color: '#D97706' }]}>
                            +S/ {costoEnvase.toFixed(2)}
                          </Text>
                        </View>
                      )}
                      {esEnvaseEntregado(d) ? (
                        <View style={styles.envaseEntregadoRow}>
                          <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                          <Text style={styles.envaseEntregadoText}>Envase entregado</Text>
                        </View>
                      ) : (
                        <View style={styles.envaseNoRow}>
                          <Ionicons name="alert-circle" size={14} color="#F59E0B" />
                          <Text style={styles.envaseNoText}>Sin envase</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}

              {/* Separador punteado */}
              <View style={styles.detalleSeparadorPunteado} />

              {/* Total al fondo */}
              <View style={styles.detalleTotalFilaFinal}>
                <Text style={styles.detalleTotalEtiquetaFinal}>TOTAL</Text>
                <Text style={styles.detalleTotalMontoFinal}>
                  S/ {(ventaDetalleItem?.total ?? 0).toFixed(2)}
                </Text>
              </View>

            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal de Detalle de Egreso */}
      <Modal
        visible={egresoDetalleVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEgresoDetalleVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setEgresoDetalleVisible(false)}>
          <Pressable onPress={() => {}} style={styles.detalleVentaContent}>
            {/* Header */}
            <View style={styles.detalleVentaHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.detalleVentaCliente} numberOfLines={1}>
                  {egresoDetalleItem?.tipo === 'COMPRA_PRODUCTOS'
                    ? (limpiarNombre(egresoDetalleItem?.proveedorNombre ?? '') || 'Proveedor')
                    : (limpiarNombre(egresoDetalleItem?.empleadoNombre ?? '') || 'Empleado')}
                </Text>
                <Text style={styles.detalleVentaFecha}>
                  {egresoDetalleItem ? parseFechaEgreso(egresoDetalleItem.fechaEgreso).toLocaleString('es-PE', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  }) : ''}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[
                  styles.ventaCardBadge,
                  egresoDetalleItem?.tipo === 'COMPRA_PRODUCTOS' ? styles.egresoCardBadgeCompra : styles.egresoCardBadgeSueldo,
                ]}>
                  <Text style={[
                    styles.ventaCardBadgeText,
                    { color: egresoDetalleItem?.tipo === 'COMPRA_PRODUCTOS' ? '#1D4ED8' : '#92400E' },
                  ]}>
                    {egresoDetalleItem?.tipo === 'COMPRA_PRODUCTOS' ? 'Compra' : 'Sueldo'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setEgresoDetalleVisible(false)}>
                  <Ionicons name="close" size={26} color="#6B7280" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Cuerpo */}
            <ScrollView style={styles.detalleVentaBody} showsVerticalScrollIndicator={false}>
              {/* Contenido dinámico */}
              {egresoDetalleItem?.tipo === 'COMPRA_PRODUCTOS' ? (
                <>
                  <Text style={styles.detalleVentaSeccionTitulo}>Productos</Text>
                  {(egresoDetalleItem?.detalles ?? []).map((d, idx) => {
                    const esCanje = d.entregaEnvaseVacio === true;
                    const cantidadCanje = d.cantidadCanje ?? 0;
                    const cantSinCanje = d.cantidad - cantidadCanje;
                    const precioEnvase = d.precioEnvaseAplicado ?? 0;
                    const costoEnvaseExtra = precioEnvase * cantSinCanje;
                    return (
                      <View key={idx} style={styles.detalleVentaProductoRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.detalleVentaProductoNombre}>{d.productoNombre}</Text>

                          {/* Subtotal gas */}
                          <View style={styles.detalleVentaTicketPrecioRow}>
                            <Text style={styles.detalleVentaProductoPrecio}>
                              {d.cantidad} × S/ {d.precioUnitario.toFixed(2)}
                            </Text>
                            <Text style={styles.detalleVentaProductoSubtotal}>
                              S/ {(d.precioUnitario * d.cantidad).toFixed(2)}
                            </Text>
                          </View>

                          {/* Línea ámbar: costo de envíos sin canje */}
                          {cantSinCanje > 0 && precioEnvase > 0 && (
                            <View style={styles.detalleVentaTicketPrecioRow}>
                              <Text style={[styles.detalleVentaProductoPrecio, { color: '#D97706' }]}>
                                {esCanje
                                  ? `Env. nuevos (+S/ ${precioEnvase.toFixed(2)} × ${cantSinCanje})`
                                  : `Sin envase (+S/ ${precioEnvase.toFixed(2)} × ${cantSinCanje})`}
                              </Text>
                              <Text style={[styles.detalleVentaProductoSubtotal, { color: '#D97706' }]}>
                                +S/ {costoEnvaseExtra.toFixed(2)}
                              </Text>
                            </View>
                          )}

                          {/* Etiqueta de canje */}
                          {esCanje && cantidadCanje === d.cantidad ? (
                            <View style={styles.envaseEntregadoRow}>
                              <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                              <Text style={styles.envaseEntregadoText}>Canje total</Text>
                            </View>
                          ) : esCanje && cantidadCanje > 0 ? (
                            <View style={styles.envaseEntregadoRow}>
                              <Ionicons name="checkmark-circle" size={14} color="#F59E0B" />
                              <Text style={[styles.envaseEntregadoText, { color: '#D97706' }]}>
                                Canje parcial ({cantidadCanje} entregado{cantidadCanje !== 1 ? 's' : ''})
                              </Text>
                            </View>
                          ) : (
                            <View style={styles.envaseNoRow}>
                              <Ionicons name="close-circle" size={14} color="#9CA3AF" />
                              <Text style={[styles.envaseNoText, { color: '#9CA3AF' }]}>Sin canje</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </>
              ) : (
                <>
                  <Text style={styles.detalleVentaSeccionTitulo}>Concepto</Text>
                  <View style={styles.detalleVentaProductoRow}>
                    <Text style={styles.detalleVentaProductoNombre}>
                      {egresoDetalleItem?.descripcion || 'Sin descripción'}
                    </Text>
                  </View>
                </>
              )}

              {/* Separador punteado */}
              <View style={styles.detalleSeparadorPunteado} />

              {/* Total al fondo */}
              <View style={styles.detalleTotalFilaFinal}>
                <Text style={styles.detalleTotalEtiquetaFinal}>TOTAL</Text>
                <Text style={[styles.detalleTotalMontoFinal, { color: '#EF4444' }]}>
                  -S/ {(egresoDetalleItem?.monto ?? 0).toFixed(2)}
                </Text>
              </View>

            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal de Resumen de Ventas Seleccionadas */}
      <Modal
        visible={mostrarModalResumen}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarModalResumen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setMostrarModalResumen(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.modalResumenContent}>
            {/* Header del Modal */}
            <View style={styles.modalResumenHeader}>
              <Text style={styles.modalResumenTitle}>Resumen de Ventas</Text>
              <TouchableOpacity onPress={() => setMostrarModalResumen(false)}>
                <Ionicons name="close" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Contenido del Modal */}
            <ScrollView 
              style={styles.modalResumenBody}
              contentContainerStyle={styles.modalResumenBodyContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Total General */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <FluentMoneyCalculator20RegularIcon size={24} color="#10B981" />
                  <Text style={styles.resumenCardTitle}>Total Generado</Text>
                </View>
                <Text style={styles.resumenTotalAmount}>
                  S/ {calcularTotalSeleccionadas().toFixed(2)}
                </Text>
                <Text style={styles.resumenSubtitle}>
                  De {ventasSeleccionadas.size} venta{ventasSeleccionadas.size !== 1 ? 's' : ''} seleccionada{ventasSeleccionadas.size !== 1 ? 's' : ''}
                </Text>
              </View>

              {/* Desglose por Producto */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <VaadinStockIcon size={24} color="#3B82F6" />
                  <Text style={styles.resumenCardTitle}>Desglose por Producto</Text>
                </View>
                {calcularDesglosePorProducto().map((producto, index) => (
                  <View key={index} style={styles.resumenProductoItem}>
                    <View style={styles.resumenProductoInfo}>
                      <Text style={styles.resumenProductoNombre}>
                        {producto.nombre}{' '}
                        <Text style={styles.resumenProductoCantidad}>— {producto.cantidad} unid.</Text>
                      </Text>
                      {producto.intercambio.cantidad > 0 && (
                        <View style={styles.resumenDesgloseSubrow}>
                          <Text style={styles.resumenDesgloseArrow}>↳</Text>
                          <Text style={styles.resumenDesgloseIntercambio}>
                            {producto.intercambio.cantidad} Envase entregado
                          </Text>
                        </View>
                      )}
                      {producto.pagado.cantidad > 0 && (
                        <View style={styles.resumenDesgloseSubrow}>
                          <Text style={styles.resumenDesgloseArrow}>↳</Text>
                          <Text style={styles.resumenDesglosePagado}>
                            {producto.pagado.cantidad} Sin envase (+S/ {producto.precioEnvaseUnit.toFixed(2)} c/u)
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.resumenProductoTotal}>
                      S/ {producto.total.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Lista de Ventas */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <WhhCashregisterIcon size={24} color="#8B5CF6" />
                  <Text style={styles.resumenCardTitle}>Ventas Incluidas</Text>
                </View>
                {obtenerVentasSeleccionadasDetalle().map((venta) => {
                  const esCredito = venta.tipoVenta === 'CREDITO';
                  const todosEntregados = venta.detalles.length > 0 && venta.detalles.every(d => esEnvaseEntregado(d));
                  const sinEnvaseDetalles = venta.detalles.filter(d => !esEnvaseEntregado(d));
                  const sinEnvase = sinEnvaseDetalles.length > 0;
                  const sinEnvasePrecioUnit = sinEnvaseDetalles[0]?.precioEnvaseAplicado ?? 0;
                  const sinEnvaseCantidad = sinEnvaseDetalles.reduce((s, d) => s + d.cantidad, 0);
                  const envaseLabel = todosEntregados
                    ? 'Envase entregado'
                    : sinEnvase
                      ? `Sin envase (+S/ ${sinEnvasePrecioUnit.toFixed(2)} x ${sinEnvaseCantidad})`
                      : '';
                  const envaseColor = todosEntregados ? '#10B981' : '#D97706';
                  const envaseIcon: 'checkmark-circle' | 'alert-circle' = todosEntregados ? 'checkmark-circle' : 'alert-circle';
                  return (
                    <View key={`${venta.tipoVenta}-${venta.id}`} style={[
                      styles.resumenTicketItem,
                      { borderWidth: 1, borderColor: '#9CA3AF', borderRadius: 10, marginBottom: 10, backgroundColor: '#FFFFFF' },
                    ]}>
                      {/* Bloque izquierdo */}
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.resumenTicketCliente} numberOfLines={1}>
                          {limpiarNombre(venta.clienteNombre)}
                        </Text>
                        {/* Productos vendidos */}
                        {venta.detalles.length > 0 && (
                          <Text style={styles.resumenTicketProductos} numberOfLines={2}>
                            {venta.detalles.map(d => `${d.productoNombre} x${d.cantidad}`).join(' · ')}
                          </Text>
                        )}
                        <Text style={styles.resumenTicketFecha}>
                          {new Date(venta.fechaVenta).toLocaleString('es-PE', {
                            day: '2-digit', month: '2-digit', year: 'numeric',
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </Text>
                        {envaseLabel.length > 0 && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
                            <Ionicons name={envaseIcon} size={12} color={envaseColor} />
                            <Text style={[styles.resumenTicketEnvase, { color: envaseColor }]}>
                              {envaseLabel}
                            </Text>
                          </View>
                        )}
                      </View>
                      {/* Bloque derecho */}
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Text style={[styles.resumenTicketMonto, { color: esCredito ? '#D97706' : '#059669' }]}>
                          S/ {venta.total.toFixed(2)}
                        </Text>
                        <View style={[styles.ventaCardBadge, esCredito ? styles.ventaCardBadgeCredito : styles.ventaCardBadgeContado]}>
                          <Text style={[styles.ventaCardBadgeText, { color: esCredito ? '#92400E' : '#065F46' }]}>
                            {esCredito ? 'Cr\u00e9dito' : 'Contado'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal
        visible={mostrarModalResumenEgresos}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarModalResumenEgresos(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setMostrarModalResumenEgresos(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.modalResumenContent}>
            {/* Header del Modal */}
            <View style={styles.modalResumenHeader}>
              <Text style={styles.modalResumenTitle}>Resumen de Egresos</Text>
              <TouchableOpacity onPress={() => setMostrarModalResumenEgresos(false)}>
                <Ionicons name="close" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Contenido del Modal */}
            <ScrollView
              style={styles.modalResumenBody}
              contentContainerStyle={styles.modalResumenBodyContent}
              showsVerticalScrollIndicator={false}
            >
              {/* ── Tarjeta Total Gastado ── */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="wallet-outline" size={22} color="#EF4444" />
                  <Text style={styles.resumenCardTitle}>Total Gastado</Text>
                </View>
                <Text style={[styles.resumenTotalAmount, { color: '#EF4444', fontSize: 36, letterSpacing: -0.5 }]}>
                  -S/ {calcularTotalEgresosSeleccionados().toFixed(2)}
                </Text>
                <Text style={styles.resumenSubtitle}>
                  {egresosSeleccionados.size} registro{egresosSeleccionados.size !== 1 ? 's' : ''} seleccionado{egresosSeleccionados.size !== 1 ? 's' : ''}
                </Text>
              </View>

              {/* ── Resumen por Categoría ── */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="pie-chart-outline" size={22} color="#F59E0B" />
                  <Text style={styles.resumenCardTitle}>Resumen por Categoría</Text>
                </View>
                {calcularDesglosePorTipo().map((tipo, index) => (
                  <View
                    key={index}
                    style={[styles.resumenProductoItem, { paddingVertical: 10 }]}
                  >
                    <View style={styles.resumenProductoInfo}>
                      <Text style={[styles.resumenProductoNombre, { fontSize: 14, fontWeight: '600', color: '#374151' }]}>
                        {tipo.nombre}
                      </Text>
                      <Text style={[styles.resumenProductoCantidad, { fontSize: 12, color: '#9CA3AF', marginTop: 2 }]}>
                        {tipo.cantidad} registro{tipo.cantidad !== 1 ? 's' : ''}
                      </Text>
                    </View>
                    <Text style={[styles.resumenProductoTotal, { color: '#EF4444', fontWeight: '700' }]}>
                      -S/ {tipo.total.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* ── Registros Incluidos ── */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="receipt-outline" size={22} color="#6366F1" />
                  <Text style={styles.resumenCardTitle}>Registros Incluidos</Text>
                </View>
                {obtenerEgresosSeleccionadosDetalle().map((egreso, idx, arr) => {
                  const esCompra = egreso.tipo === 'COMPRA_PRODUCTOS';
                  const iconName = esCompra ? 'cart-outline' : 'person-outline';
                  const iconColor = esCompra ? '#3B82F6' : '#F59E0B';
                  const iconBg = esCompra ? '#EFF6FF' : '#FFFBEB';
                  const tipoLabel = esCompra ? 'Compra de Productos' : 'Sueldo de Empleado';
                  const entidadNombre = esCompra
                    ? limpiarNombre(egreso.proveedorNombre ?? '')
                    : limpiarNombre(egreso.empleadoNombre ?? '');
                  const tituloItem = entidadNombre || tipoLabel;
                  const subtituloItem = entidadNombre ? tipoLabel : (egreso.descripcion || null);
                  const fechaFormateada = parseFechaEgreso(egreso.fechaEgreso).toLocaleDateString('es-PE', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  }).replace('.', '') + ', ' + parseFechaEgreso(egreso.fechaEgreso).toLocaleTimeString('es-PE', {
                    hour: '2-digit', minute: '2-digit',
                  });

                  return (
                    <View
                      key={egreso.id}
                      style={{
                        flexDirection: 'row', alignItems: 'flex-start',
                        paddingVertical: 14, paddingHorizontal: 16, gap: 10,
                        borderWidth: 1, borderColor: '#9CA3AF',
                        borderRadius: 10, marginBottom: 10,
                        backgroundColor: '#FFFFFF',
                      }}
                    >
                      {/* Icono dinámico */}
                      <View style={{
                        width: 38, height: 38, borderRadius: 10,
                        backgroundColor: iconBg,
                        justifyContent: 'center', alignItems: 'center',
                        flexShrink: 0, marginTop: 1,
                      }}>
                        <Ionicons name={iconName as any} size={18} color={iconColor} />
                      </View>

                      {/* Texto */}
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }} numberOfLines={1}>
                          {tituloItem}
                        </Text>
                        {subtituloItem ? (
                          <Text style={{ fontSize: 13, color: '#6B7280' }} numberOfLines={1}>
                            {subtituloItem.length > 45 ? subtituloItem.substring(0, 45) + '…' : subtituloItem}
                          </Text>
                        ) : null}
                        <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 1 }}>
                          {fechaFormateada}
                        </Text>
                      </View>

                      {/* Monto */}
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#EF4444', flexShrink: 0, marginTop: 2 }}>
                        -S/ {egreso.monto.toFixed(2)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de Registro de Egreso */}
      <NuevoEgreso
        visible={mostrarModalRegistroEgreso}
        onClose={() => setMostrarModalRegistroEgreso(false)}
        onEgresoGuardado={() => {
          cargarEgresos();
        }}
      />

      {/* Modal Filtros Ingresos */}
      <Modal
        visible={modalFiltrosIngresosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosIngresosVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setModalFiltrosIngresosVisible(false)}>
          <Pressable onPress={() => {}} style={styles.filtrosModalCard}>
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setModalFiltrosIngresosVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <Text style={styles.filtrosModalLabel}>Período</Text>
            <View style={styles.filtrosChipsGroup}>
              {([
                { value: 'TODOS', label: 'Todos' },
                { value: 'HOY', label: 'Hoy' },
                { value: 'AYER', label: 'Ayer' },
                { value: 'PERSONALIZADO', label: 'Personalizado' },
              ] as { value: 'TODOS' | 'HOY' | 'AYER' | 'PERSONALIZADO'; label: string }[]).map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.filtroTipoChip, filtroFechaRapida === value && styles.filtroTipoChipActive]}
                  onPress={() => {
                    if (value === 'PERSONALIZADO') {
                      setMostrarModalFechaPersonalizada(true);
                    } else {
                      setFiltroFechaRapida(value);
                      setFechaInicio(null);
                      setFechaFin(null);
                    }
                  }}
                >
                  <Text style={[styles.filtroTipoChipText, filtroFechaRapida === value && styles.filtroTipoChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.filtrosModalLabel}>Tipo de Venta</Text>
            <View style={styles.filtrosChipsGroup}>
              <TouchableOpacity
                style={[styles.filtroTipoChip, filtroTipo === 'CONTADO' && styles.filtroTipoChipContado]}
                onPress={() => setFiltroTipo(filtroTipo === 'CONTADO' ? 'TODOS' : 'CONTADO')}
              >
                <Text style={[styles.filtroTipoChipText, filtroTipo === 'CONTADO' && { color: '#065F46', fontWeight: '600' }]}>Contado</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroTipoChip, filtroTipo === 'CREDITO' && styles.filtroTipoChipCredito]}
                onPress={() => setFiltroTipo(filtroTipo === 'CREDITO' ? 'TODOS' : 'CREDITO')}
              >
                <Text style={[styles.filtroTipoChipText, filtroTipo === 'CREDITO' && { color: '#92400E', fontWeight: '600' }]}>Crédito</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                setFiltroFechaRapida('TODOS');
                setFiltroTipo('TODOS');
                setFechaInicio(null);
                setFechaFin(null);
                setModalFiltrosIngresosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Filtros Egresos */}
      <Modal
        visible={modalFiltrosEgresosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosEgresosVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setModalFiltrosEgresosVisible(false)}>
          <Pressable onPress={() => {}} style={styles.filtrosModalCard}>
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setModalFiltrosEgresosVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <Text style={styles.filtrosModalLabel}>Período</Text>
            <View style={styles.filtrosChipsGroup}>
              {([
                { value: 'TODOS' as const, label: 'Todos' },
                { value: 'HOY' as const, label: 'Hoy' },
                { value: 'AYER' as const, label: 'Ayer' },
                { value: 'PERSONALIZADO' as const, label: 'Personalizado' },
              ]).map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.filtroTipoChip, filtroFechaEgresos === value && styles.filtroTipoChipActive]}
                  onPress={() => {
                    if (value === 'PERSONALIZADO') {
                      setMostrarFechaPersonalizadaEgresos(true);
                    } else {
                      setFiltroFechaEgresos(value);
                      if (value === 'TODOS') {
                        setFechaInicioEgresos(null);
                        setFechaFinEgresos(null);
                      } else if (value === 'HOY') {
                        const ini = new Date(); ini.setHours(0, 0, 0, 0);
                        const fin = new Date(); fin.setHours(23, 59, 59, 999);
                        setFechaInicioEgresos(ini);
                        setFechaFinEgresos(fin);
                      } else if (value === 'AYER') {
                        const ini = new Date(); ini.setDate(ini.getDate() - 1); ini.setHours(0, 0, 0, 0);
                        const fin = new Date(); fin.setDate(fin.getDate() - 1); fin.setHours(23, 59, 59, 999);
                        setFechaInicioEgresos(ini);
                        setFechaFinEgresos(fin);
                      }
                    }
                  }}
                >
                  <Text style={[styles.filtroTipoChipText, filtroFechaEgresos === value && styles.filtroTipoChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.filtrosModalLabel}>Tipo de Egreso</Text>
            <View style={styles.filtrosChipsGroup}>
              {([
                { value: '', label: 'Todos' },
                { value: 'COMPRA_PRODUCTOS', label: 'Compras' },
                { value: 'SUELDO_EMPLEADO', label: 'Sueldos' },
              ]).map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.filtroTipoChip, tipoEgreso === value && styles.filtroTipoChipActive]}
                  onPress={() => setTipoEgreso(value)}
                >
                  <Text style={[styles.filtroTipoChipText, tipoEgreso === value && styles.filtroTipoChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                setFiltroFechaEgresos('TODOS');
                setFechaInicioEgresos(null);
                setFechaFinEgresos(null);
                setTipoEgreso('');
                setModalFiltrosEgresosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Fecha Personalizada Egresos */}
      <FechaPersonalizadaModal
        visible={mostrarFechaPersonalizadaEgresos}
        onClose={() => setMostrarFechaPersonalizadaEgresos(false)}
        onAplicar={(inicio, fin) => {
          setFiltroFechaEgresos('PERSONALIZADO');
          setFechaInicioEgresos(new Date(inicio + 'T00:00:00'));
          setFechaFinEgresos(new Date(fin + 'T23:59:59'));
          setMostrarFechaPersonalizadaEgresos(false);
        }}
      />

      {/* Drawer KPI lateral */}
      {drawerVisible && (
        <Pressable
          style={styles.drawerOverlay}
          onPress={cerrarDrawer}
        >
          <Animated.View
            style={[
              styles.drawerContainer,
              {
                width: DRAWER_WIDTH,
                transform: [{ translateX: drawerAnim }],
              },
            ]}
          >
            <Pressable onPress={() => {}} style={{ flex: 1 }}>
              {/* Header del drawer */}
              <View style={styles.drawerHeader}>
                <Text style={styles.drawerTitle}>
                  {activeTab === 'ingresos' ? 'Resumen de Ingresos' : 'Resumen de Egresos'}
                </Text>
                <TouchableOpacity onPress={cerrarDrawer}>
                  <Ionicons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 20, gap: 16 }}
                showsVerticalScrollIndicator={false}
              >
                {activeTab === 'ingresos' ? (
                  (() => {
                    const res = calcularResumenFinanciero();
                    return (
                      <>
                        {/* Total */}
                        <View style={styles.drawerKpiCard}>
                          <Text style={styles.drawerKpiLabel}>Total Ingresos</Text>
                          <Text style={[styles.drawerKpiValue, { color: '#315762' }]}>
                            S/ {res.total.toFixed(2)}
                          </Text>
                          <Text style={styles.drawerKpiSub}>
                            {ventasFiltradas.length} venta{ventasFiltradas.length !== 1 ? 's' : ''}
                          </Text>
                        </View>

                        {/* Contado */}
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View style={[styles.drawerKpiDot, { backgroundColor: '#10B981' }]} />
                            <Text style={styles.drawerKpiLabel}>Contado</Text>
                          </View>
                          <Text style={[styles.drawerKpiValue, { color: '#10B981' }]}>
                            S/ {res.contado.toFixed(2)}
                          </Text>
                        </View>

                        {/* Crédito */}
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View style={[styles.drawerKpiDot, { backgroundColor: '#F59E0B' }]} />
                            <Text style={styles.drawerKpiLabel}>Crédito</Text>
                          </View>
                          <Text style={[styles.drawerKpiValue, { color: '#F59E0B' }]}>
                            S/ {res.credito.toFixed(2)}
                          </Text>
                          {res.porCobrar > 0 && (
                            <Text style={styles.drawerKpiSub}>
                              Por cobrar: S/ {res.porCobrar.toFixed(2)}
                            </Text>
                          )}
                        </View>

                        {/* Seleccionadas */}
                        {ventasSeleccionadas.size > 0 && (
                          <View style={[styles.drawerKpiCard, { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' }]}>
                            <Text style={styles.drawerKpiLabel}>
                              Seleccionadas ({ventasSeleccionadas.size})
                            </Text>
                            <Text style={[styles.drawerKpiValue, { color: '#059669' }]}>
                              S/ {calcularTotalSeleccionadas().toFixed(2)}
                            </Text>
                          </View>
                        )}
                      </>
                    );
                  })()
                ) : (
                  (() => {
                    const compras = egresos.filter(e => e.tipo === 'COMPRA_PRODUCTOS').reduce((s, e) => s + e.monto, 0);
                    const sueldos = egresos.filter(e => e.tipo === 'SUELDO_EMPLEADO').reduce((s, e) => s + e.monto, 0);
                    const total = compras + sueldos;
                    return (
                      <>
                        {/* Total */}
                        <View style={styles.drawerKpiCard}>
                          <Text style={styles.drawerKpiLabel}>Total Egresos</Text>
                          <Text style={[styles.drawerKpiValue, { color: '#EF4444' }]}>
                            -S/ {total.toFixed(2)}
                          </Text>
                          <Text style={styles.drawerKpiSub}>
                            {egresos.length} registro{egresos.length !== 1 ? 's' : ''}
                          </Text>
                        </View>

                        {/* Compras */}
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View style={[styles.drawerKpiDot, { backgroundColor: '#3B82F6' }]} />
                            <Text style={styles.drawerKpiLabel}>Compras</Text>
                          </View>
                          <Text style={[styles.drawerKpiValue, { color: '#3B82F6' }]}>
                            S/ {compras.toFixed(2)}
                          </Text>
                        </View>

                        {/* Sueldos */}
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View style={[styles.drawerKpiDot, { backgroundColor: '#D97706' }]} />
                            <Text style={styles.drawerKpiLabel}>Sueldos</Text>
                          </View>
                          <Text style={[styles.drawerKpiValue, { color: '#D97706' }]}>
                            S/ {sueldos.toFixed(2)}
                          </Text>
                        </View>

                        {/* Seleccionados */}
                        {egresosSeleccionados.size > 0 && (
                          <View style={[styles.drawerKpiCard, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
                            <Text style={styles.drawerKpiLabel}>
                              Seleccionados ({egresosSeleccionados.size})
                            </Text>
                            <Text style={[styles.drawerKpiValue, { color: '#EF4444' }]}>
                              -S/ {calcularTotalEgresosSeleccionados().toFixed(2)}
                            </Text>
                          </View>
                        )}
                      </>
                    );
                  })()
                )}
              </ScrollView>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#315762',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  tabTextActive: {
    color: '#315762',
    fontWeight: '600',
  },
  filtrosContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchFiltrosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filtrosBtnCompacto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#315762',
    backgroundColor: '#F0F9FF',
    position: 'relative',
  },
  filtrosBtnCompactoText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#315762',
  },
  filtrosBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  filtrosModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
    maxWidth: 600,
    alignSelf: 'center' as const,
    width: '100%',
  },
  filtrosModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 16,
  },
  filtrosModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  filtrosModalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  filtrosChipsGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  filtrosLimpiarBtn: {
    marginTop: 4,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  filtrosLimpiarText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filtrosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
  },
  filtrosRowBusqueda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 13,
    maxWidth: '100%',
  },
  filtroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    minWidth: 110,
  },
  filtroChipActive: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  filtroChipText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  filtroChipTextActive: {
    color: '#FFFFFF',
  },
  filtroInputBusqueda: {
    flex: 1,
    minWidth: 120,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
  },
  filtroInputBusquedaFull: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInputInner: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
    padding: 0,
  },
  filtroTipoChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
  },
  filtroTipoChipActive: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  filtroTipoChipContado: {
    backgroundColor: '#D1FAE5',
    borderColor: '#059669',
  },
  filtroTipoChipCredito: {
    backgroundColor: '#FEF3C7',
    borderColor: '#D97706',
  },
  filtrosDivisorVertical: {
    width: 1,
    height: 20,
    backgroundColor: '#D1D5DB',
    marginHorizontal: 2,
  },
  filtroTipoChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
  },
  filtroTipoChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  filtroInputBusquedaInline: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
  },
  btnLimpiarIcono: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  btnLimpiar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 6,
  },
  btnLimpiarText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  totalesContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  totalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
  },
  totalValueSelected: {
    color: '#315762',
  },
  // Filtros ingresos: limpiar alineado a la derecha
  filtrosLimpiarRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  btnLimpiarSutil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
  },
  btnLimpiarSutilText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
  },
  // Resumen financiero de ingresos (3 columnas) — ultra-compacto
  totalesResumenCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  totalesResumenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalesResumenItem: {
    flex: 1,
    alignItems: 'center',
  },
  totalesResumenDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#E5E7EB',
  },
  totalesResumenLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalesResumenContado: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10B981',
  },
  totalesResumenCredito: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F59E0B',
  },
  totalesResumenPorCobrar: {
    fontSize: 10,
    fontWeight: '500',
    color: '#D97706',
    marginTop: 1,
  },
  totalesResumenTotal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#315762',
  },
  totalesResumenSelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  totalesResumenSelLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
  },
  totalesResumenSelValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#315762',
  },
  // Tarjeta venta: acordeón compacto
  ventaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 25,
    paddingVertical: 15,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: '#6B7280',
  },
  ventaCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ventaCardCliente: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
    marginRight: 8,
  },
  ventaCardFechaHora: {
    fontSize: 13,
    color: '#9CA3AF',
    flexShrink: 0,
  },
  ventaCardBadge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ventaCardBadgeContado: {
    backgroundColor: '#D1FAE5',
  },
  ventaCardBadgeCredito: {
    backgroundColor: '#FEF3C7',
  },
  ventaCardBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  ventaCardTotal: {
    fontSize: 18,
    fontWeight: '700',
  },
  // Tarjeta seleccionada (modo galería)
  ventaCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
  },
  // Fila de detalle (expandido)
  ventaDetalle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  ventaDetalleText: {
    fontSize: 13,
    color: '#6B7280',
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#9CA3AF',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    marginTop: 8,
  },
  btnFlotante: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: '#315762',
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  badgeFlotante: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeFlotanteText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalResumenContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '90%',
    paddingTop: 8,
    maxWidth: 700,
    alignSelf: 'center' as const,
    width: '100%',
  },
  modalResumenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalResumenTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  modalResumenBody: {
    flex: 1,
  },
  modalResumenBodyContent: {
    padding: 16,
    paddingBottom: 8,
  },
  resumenCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  resumenCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  resumenCardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  resumenTotalAmount: {
    fontSize: 36,
    fontWeight: '700',
    color: '#10B981',
    marginBottom: 8,
  },
  resumenSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  resumenProductoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#9CA3AF',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  resumenProductoInfo: {
    flex: 1,
  },
  resumenProductoNombre: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  resumenProductoCantidad: {
    fontSize: 13,
    color: '#6B7280',
  },
  resumenProductoTotal: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3B82F6',
  },
  resumenVentaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  resumenVentaInfo: {
    flex: 1,
  },
  resumenVentaId: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  resumenVentaFecha: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  resumenVentaCliente: {
    fontSize: 13,
    color: '#8B5CF6',
    fontWeight: '500',
  },
  resumenVentaTotal: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10B981',
  },

  egresosAddBtn: {
    backgroundColor: '#315762',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  separadorFiltros: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
  },
  btnRegistrarEgreso: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    minWidth: 110,
  },
  listContainer: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 20,
  },
  btnRegistrarEgresoText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  // Paginación
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#315762',
    minWidth: 130,       
    justifyContent: 'center',
  },
  pageBtnDisabled: {
    borderColor: '#D1D5DB',
  },
  pageBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#315762',
  },
  pageBtnTextDisabled: {
    color: '#D1D5DB',
  },
  pageInfo: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6B7280',
  },
  // Footer de selección inteligente
  selectionFooter: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  selectionFooterInner: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  selectionFooterInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  selectionFooterInfo: {
    flex: 1,
  },
  selectionFooterCount: {
    fontSize: 12,
    color: '#6B7280',
  },
  selectionFooterTotal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#315762',
  },
  selectionFooterBtnPage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#315762',
  },
  selectionFooterBtnPageText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#315762',
  },
  selectionFooterBtnClear: {
    padding: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionFooterBtnResumen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#315762',
  },
  selectionFooterBtnResumenText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Modal detalle de venta
  detalleVentaContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingTop: 8,
    maxWidth: 700,
    alignSelf: 'center' as const,
    width: '100%',
  },
  detalleVentaHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    gap: 10,
  },
  detalleVentaCliente: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  detalleVentaFecha: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  detalleVentaBody: {
    padding: 16,
  },
  detalleVentaTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  detalleVentaTotalLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  detalleVentaTotalMonto: {
    fontSize: 22,
    fontWeight: '700',
  },
  // Total al fondo del modal (separador punteado + fila final)
  detalleSeparadorPunteado: {
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    marginVertical: 16,
  },
  detalleTotalFilaFinal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detalleTotalEtiquetaFinal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1.2,
  },
  detalleTotalMontoFinal: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#111827',
  },
  detalleVentaCreditoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  detalleVentaCreditoEstado: {
    fontSize: 14,
    fontWeight: '600',
  },
  detalleVentaCreditoSaldo: {
    fontSize: 13,
    color: '#D97706',
    marginTop: 2,
  },
  detalleVentaCreditoPagado: {
    fontSize: 13,
    color: '#059669',
    marginTop: 2,
  },
  detalleVentaSeccionTitulo: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  detalleVentaProductoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
  },
  detalleVentaProductoNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  detalleVentaProductoPrecio: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  detalleVentaProductoSubtotal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#315762',
  },
  // Envase en modal detalle individual (solo texto+icono, sin fondo)
  detalleVentaTicketPrecioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  // Indicadores de envase (idénticos a ventas.tsx)
  envaseEntregadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  envaseEntregadoText: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '600',
  },
  envaseNoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  envaseNoText: {
    fontSize: 12,
    color: '#D97706',
    fontWeight: '600',
  },
  // Desglose por producto — filas jerárquicas
  resumenDesgloseSubrow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  resumenDesgloseArrow: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  resumenDesgloseIntercambio: {
    fontSize: 14,
    color: '#059669',
  },
  resumenDesglosePagado: {
    fontSize: 14,
    color: '#3B82F6',
  },
  // Ticket style para Ventas Incluidas (flex-row, sin cajas)
  resumenTicketItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  resumenTicketCliente: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  resumenTicketProductos: {
    fontSize: 14,
    color: '#374151',
    marginBottom: 2,
  },
  resumenTicketFecha: {
    fontSize: 13,
    color: '#9CA3AF',
    marginBottom: 2,
  },
  resumenTicketEnvase: {
    fontSize: 13,
    fontWeight: '600',
  },
  resumenTicketMonto: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  // Tarjeta egreso seleccionada
  egresoCardSelected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1.5,
  },
  // Badges de tipo egreso
  egresoCardBadgeCompra: {
    backgroundColor: '#DBEAFE',
  },
  egresoCardBadgeSueldo: {
    backgroundColor: '#FEF3C7',
  },
  // ── PC layout styles ──
  searchFiltrosRowPC: {
    flexDirection: 'column' as const,
    paddingHorizontal: 0,
    paddingVertical: 0,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchFiltrosInner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  searchFiltrosInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  totalesResumenInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  tabsContainerPC: {
    flexDirection: 'column' as const,
  },
  tabsInner: {
    flex: 1,
    flexDirection: 'row' as const,
  },
  tabsInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  listContentPC: {
    padding: 16,
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  pcGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  pcGridItem: {
    width: '48%',
  },
  paginationContainer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  paginationInner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  paginationInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  // Botón KPI en barra de búsqueda
  kpiBtnCompacto: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#315762',
    backgroundColor: '#F0F9FF',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  // Drawer overlay
  drawerOverlay: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    zIndex: 100,
  },
  // Drawer contenedor
  drawerContainer: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 16,
  },
  // Header del drawer
  drawerHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  drawerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  // Tarjetas KPI dentro del drawer
  drawerKpiCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#374151',
  },
  drawerKpiRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginBottom: 4,
  },
  drawerKpiDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  drawerKpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  drawerKpiValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.5,
  },
  drawerKpiSub: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
});

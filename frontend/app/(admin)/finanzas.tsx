import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  TextInput,
  ScrollView,
  Platform,
  Modal,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import { useFocusEffect } from 'expo-router';
import NuevoEgreso from './nuevo-egreso';

interface Venta {
  id: number;
  fechaVenta: string;
  total: number;
  usuarioId: number;
  usuarioNombre: string;
  clienteId: number;
  clienteNombre: string;
  detalles: DetalleVenta[];
}

interface DetalleVenta {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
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
  tipo: 'COMPRA_PRODUCTOS' | 'SUELDO_EMPLEADO' | 'SERVICIOS' | 'OTROS';
  usuarioRegistroId: number;
  usuarioRegistroNombre: string;
}

type TabType = 'ingresos' | 'egresos';

export default function FinanzasScreen() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('ingresos');
  
  // Datos de ventas
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [ventasSeleccionadas, setVentasSeleccionadas] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // Datos de egresos
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [egresosSeleccionados, setEgresosSeleccionados] = useState<Set<number>>(new Set());
  const [todosLosEgresos, setTodosLosEgresos] = useState<Egreso[]>([]);
  
  // Filtros
  const [fechaInicio, setFechaInicio] = useState<Date | null>(null);
  const [fechaFin, setFechaFin] = useState<Date | null>(null);
  const [searchCliente, setSearchCliente] = useState('');
  const [searchProducto, setSearchProducto] = useState('');
  const [searchDescripcion, setSearchDescripcion] = useState('');
  const [tipoEgreso, setTipoEgreso] = useState<string>('');
  
  // Datos originales sin filtrar
  const [todasLasVentas, setTodasLasVentas] = useState<Venta[]>([]);
  
  // Controles del DatePicker
  const [mostrarPickerInicio, setMostrarPickerInicio] = useState(false);
  const [mostrarPickerFin, setMostrarPickerFin] = useState(false);
  
  // Modal de resumen
  const [mostrarModalResumen, setMostrarModalResumen] = useState(false);
  const [mostrarModalResumenEgresos, setMostrarModalResumenEgresos] = useState(false);
  
  // Modal de registro de egreso
  const [mostrarModalRegistroEgreso, setMostrarModalRegistroEgreso] = useState(false);
  
  // Carga inicial
  useFocusEffect(
    React.useCallback(() => {
      if (activeTab === 'ingresos') {
        cargarVentas();
      } else {
        cargarEgresos();
      }
    }, [activeTab])
  );

  // Aplicar filtros en tiempo real
  useEffect(() => {
    if (activeTab === 'ingresos') {
      aplicarFiltrosLocales();
    }
  }, [searchCliente, searchProducto, fechaInicio, fechaFin, todasLasVentas]);

  useEffect(() => {
    if (activeTab === 'egresos') {
      aplicarFiltrosLocalesEgresos();
    }
  }, [searchDescripcion, tipoEgreso, fechaInicio, fechaFin, todosLosEgresos]);

  const cargarVentas = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.VENTAS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Ordenar por fecha más reciente primero
        const sortedData = data.sort((a: Venta, b: Venta) => {
          const fechaA = a.fechaVenta ? new Date(a.fechaVenta).getTime() : 0;
          const fechaB = b.fechaVenta ? new Date(b.fechaVenta).getTime() : 0;
          return fechaB - fechaA; // Descendente (más reciente primero)
        });
        setTodasLasVentas(sortedData);
        setVentas(sortedData);
      } else {
        Alert.alert('Error', 'No se pudieron cargar las ventas');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const cargarEgresos = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EGRESOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Ordenar por fecha más reciente primero
        const sortedData = data.sort((a: Egreso, b: Egreso) => {
          const fechaA = a.fechaEgreso ? new Date(a.fechaEgreso).getTime() : 0;
          const fechaB = b.fechaEgreso ? new Date(b.fechaEgreso).getTime() : 0;
          return fechaB - fechaA; // Descendente (más reciente primero)
        });
        setTodosLosEgresos(sortedData);
        setEgresos(sortedData);
      } else {
        Alert.alert('Error', 'No se pudieron cargar los egresos');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const aplicarFiltrosLocales = () => {
    let ventasFiltradas = [...todasLasVentas];

    // Filtrar por cliente
    if (searchCliente.trim()) {
      ventasFiltradas = ventasFiltradas.filter(venta =>
        venta.clienteNombre.toLowerCase().includes(searchCliente.toLowerCase())
      );
    }

    // Filtrar por producto 
    if (searchProducto.trim()) {
      ventasFiltradas = ventasFiltradas.filter(venta =>
        venta.detalles.some(detalle =>
          detalle.productoNombre.toLowerCase().includes(searchProducto.toLowerCase())
        )
      );
    }

    // Filtrar por rango de fechas
    if (fechaInicio) {
      ventasFiltradas = ventasFiltradas.filter(venta => {
        const fechaVenta = new Date(venta.fechaVenta);
        const inicio = new Date(fechaInicio);
        inicio.setHours(0, 0, 0, 0);
        return fechaVenta >= inicio;
      });
    }

    if (fechaFin) {
      ventasFiltradas = ventasFiltradas.filter(venta => {
        const fechaVenta = new Date(venta.fechaVenta);
        const fin = new Date(fechaFin);
        fin.setHours(23, 59, 59, 999);
        return fechaVenta <= fin;
      });
    }

    // Ordenar por fecha más reciente primero
    ventasFiltradas.sort((a, b) => {
      const fechaA = a.fechaVenta ? new Date(a.fechaVenta).getTime() : 0;
      const fechaB = b.fechaVenta ? new Date(b.fechaVenta).getTime() : 0;
      return fechaB - fechaA; // Descendente (más reciente primero)
    });

    setVentas(ventasFiltradas);
  };

  const limpiarFiltros = () => {
    setFechaInicio(null);
    setFechaFin(null);
    setSearchCliente('');
    setSearchProducto('');
    setSearchDescripcion('');
    setTipoEgreso('');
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
    if (fechaInicio) {
      egresosFiltrados = egresosFiltrados.filter(egreso => {
        const fechaEgreso = new Date(egreso.fechaEgreso);
        const inicio = new Date(fechaInicio);
        inicio.setHours(0, 0, 0, 0);
        return fechaEgreso >= inicio;
      });
    }

    if (fechaFin) {
      egresosFiltrados = egresosFiltrados.filter(egreso => {
        const fechaEgreso = new Date(egreso.fechaEgreso);
        const fin = new Date(fechaFin);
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

  const toggleSeleccionVenta = (id: number) => {
    const nuevasSeleccionadas = new Set(ventasSeleccionadas);
    if (nuevasSeleccionadas.has(id)) {
      nuevasSeleccionadas.delete(id);
    } else {
      nuevasSeleccionadas.add(id);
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

  const calcularTotalGeneral = () => {
    return ventas.reduce((sum, venta) => sum + venta.total, 0);
  };

  const calcularTotalEgresos = () => {
    return egresos.reduce((sum, egreso) => sum + egreso.monto, 0);
  };

  const calcularTotalSeleccionadas = () => {
    return ventas
      .filter(venta => ventasSeleccionadas.has(venta.id))
      .reduce((sum, venta) => sum + venta.total, 0);
  };

  const calcularTotalEgresosSeleccionados = () => {
    return egresos
      .filter(egreso => egresosSeleccionados.has(egreso.id))
      .reduce((sum, egreso) => sum + egreso.monto, 0);
  };

  const obtenerVentasSeleccionadasDetalle = () => {
    return ventas.filter(venta => ventasSeleccionadas.has(venta.id));
  };

  const obtenerEgresosSeleccionadosDetalle = () => {
    return egresos.filter(egreso => egresosSeleccionados.has(egreso.id));
  };

  const calcularDesglosePorProducto = () => {
    const ventasSelec = obtenerVentasSeleccionadasDetalle();
    const desglose: { [key: string]: { cantidad: number; total: number } } = {};

    ventasSelec.forEach(venta => {
      venta.detalles.forEach(detalle => {
        if (!desglose[detalle.productoNombre]) {
          desglose[detalle.productoNombre] = { cantidad: 0, total: 0 };
        }
        desglose[detalle.productoNombre].cantidad += detalle.cantidad;
        desglose[detalle.productoNombre].total += detalle.subtotal;
      });
    });

    return Object.entries(desglose).map(([nombre, datos]) => ({
      nombre,
      cantidad: datos.cantidad,
      total: datos.total,
    }));
  };

  const calcularDesglosePorTipo = () => {
    const egresosSelec = obtenerEgresosSeleccionadosDetalle();
    const desglose: { [key: string]: { cantidad: number; total: number } } = {};

    const tipoLabels: { [key: string]: string } = {
      'COMPRA_PRODUCTOS': 'Compra de Productos',
      'SUELDO_EMPLEADO': 'Sueldo de Empleado',
      'SERVICIOS': 'Servicios',
      'OTROS': 'Otros'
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

  const renderVentaItem = ({ item }: { item: Venta }) => (
    <View style={styles.ventaCard}>
      <View style={styles.ventaHeader}>
        <TouchableOpacity
          onPress={() => toggleSeleccionVenta(item.id)}
          style={styles.checkbox}
        >
          <Ionicons
            name={ventasSeleccionadas.has(item.id) ? 'checkbox' : 'square-outline'}
            size={24}
            color={ventasSeleccionadas.has(item.id) ? '#315762' : '#9CA3AF'}
          />
        </TouchableOpacity>
        <View style={styles.ventaInfo}>
          <Text style={styles.ventaId}>Venta #{item.id}</Text>
          <Text style={styles.ventaFecha}>{formatearFecha(item.fechaVenta)}</Text>
        </View>
        <Text style={styles.ventaTotal}>S/ {item.total.toFixed(2)}</Text>
      </View>
      
      <View style={styles.ventaDetalles}>
        <View style={styles.ventaDetalle}>
          <Ionicons name="person-outline" size={16} color="#6B7280" />
          <Text style={styles.ventaDetalleText}>Vendedor: {item.usuarioNombre}</Text>
        </View>
        <View style={styles.ventaDetalle}>
          <Ionicons name="people-outline" size={16} color="#6B7280" />
          <Text style={styles.ventaDetalleText}>Cliente: {item.clienteNombre}</Text>
        </View>
        <View style={styles.ventaDetalle}>
          <Ionicons name="cube-outline" size={16} color="#6B7280" />
          <Text style={styles.ventaDetalleText}>
            Productos: {item.detalles.map(d => d.productoNombre).join(', ')}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderEgresoItem = ({ item }: { item: Egreso }) => {
    const tipoLabels = {
      'COMPRA_PRODUCTOS': 'Compra de Productos',
      'SUELDO_EMPLEADO': 'Sueldo de Empleado',
      'SERVICIOS': 'Servicios',
      'OTROS': 'Otros'
    };

    return (
      <View style={styles.ventaCard}>
        <View style={styles.ventaHeader}>
          <TouchableOpacity
            onPress={() => toggleSeleccionEgreso(item.id)}
            style={styles.checkbox}
          >
            <Ionicons
              name={egresosSeleccionados.has(item.id) ? 'checkbox' : 'square-outline'}
              size={24}
              color={egresosSeleccionados.has(item.id) ? '#315762' : '#9CA3AF'}
            />
          </TouchableOpacity>
          <View style={styles.ventaInfo}>
            <Text style={styles.ventaId}>Egreso #{item.id}</Text>
            <Text style={styles.ventaFecha}>{formatearFecha(item.fechaEgreso)}</Text>
          </View>
          <Text style={[styles.ventaTotal, {color: '#EF4444'}]}>-S/ {item.monto.toFixed(2)}</Text>
        </View>
        
        <View style={styles.ventaDetalles}>
          <View style={styles.ventaDetalle}>
            <Ionicons name="document-text-outline" size={16} color="#6B7280" />
            <Text style={styles.ventaDetalleText}>{item.descripcion}</Text>
          </View>
          <View style={styles.ventaDetalle}>
            <Ionicons name="pricetag-outline" size={16} color="#6B7280" />
            <Text style={styles.ventaDetalleText}>Tipo: {tipoLabels[item.tipo]}</Text>
          </View>
          <View style={styles.ventaDetalle}>
            <Ionicons name="person-outline" size={16} color="#6B7280" />
            <Text style={styles.ventaDetalleText}>Registrado por: {item.usuarioRegistroNombre}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Tabs */}
      <View style={styles.tabsContainer}>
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

      {/* Contenido según tab activo */}
      {activeTab === 'egresos' ? (
        <>
          {/* Filtros */}
          <View style={styles.filtrosContainer}>
            <View style={styles.filtrosRow}>
              {/* Selector Fecha Inicio */}
              {Platform.OS === 'web' ? (
                <View style={[styles.filtroChip, fechaInicio && styles.filtroChipActive]}>
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaInicio ? '#FFFFFF' : '#6B7280'} 
                  />
                  <input
                    type="date"
                    value={fechaInicio ? formatearFechaInput(fechaInicio) : ''}
                    onChange={handleFechaInicioWeb}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: fechaInicio ? '#FFFFFF' : '#6B7280',
                      fontSize: '13px',
                      fontWeight: '500',
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                    placeholder="Desde"
                  />
                  {fechaInicio && (
                    <TouchableOpacity onPress={() => setFechaInicio(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <TouchableOpacity 
                  style={[styles.filtroChip, fechaInicio && styles.filtroChipActive]}
                  onPress={() => setMostrarPickerInicio(true)}
                >
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaInicio ? '#FFFFFF' : '#6B7280'} 
                  />
                  <Text style={[styles.filtroChipText, fechaInicio && styles.filtroChipTextActive]}>
                    {fechaInicio ? formatearFechaCorta(fechaInicio) : 'Desde'}
                  </Text>
                  {fechaInicio && (
                    <TouchableOpacity onPress={() => setFechaInicio(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              )}

              {/* Selector Fecha Fin */}
              {Platform.OS === 'web' ? (
                <View style={[styles.filtroChip, fechaFin && styles.filtroChipActive]}>
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaFin ? '#FFFFFF' : '#6B7280'} 
                  />
                  <input
                    type="date"
                    value={fechaFin ? formatearFechaInput(fechaFin) : ''}
                    onChange={handleFechaFinWeb}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: fechaFin ? '#FFFFFF' : '#6B7280',
                      fontSize: '13px',
                      fontWeight: '500',
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                    placeholder="Hasta"
                  />
                  {fechaFin && (
                    <TouchableOpacity onPress={() => setFechaFin(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <TouchableOpacity 
                  style={[styles.filtroChip, fechaFin && styles.filtroChipActive]}
                  onPress={() => setMostrarPickerFin(true)}
                >
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaFin ? '#FFFFFF' : '#6B7280'} 
                  />
                  <Text style={[styles.filtroChipText, fechaFin && styles.filtroChipTextActive]}>
                    {fechaFin ? formatearFechaCorta(fechaFin) : 'Hasta'}
                  </Text>
                  {fechaFin && (
                    <TouchableOpacity onPress={() => setFechaFin(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              )}

              {/* Botón Limpiar */}
              <TouchableOpacity style={styles.btnLimpiar} onPress={limpiarFiltros}>
                <Ionicons name="close-circle-outline" size={20} color="#FFFFFF" />
                <Text style={styles.btnLimpiarText}>Limpiar</Text>
              </TouchableOpacity>
            </View>

            {/* Campo de Búsqueda por Descripción */}
            <View style={styles.filtrosRowBusqueda}>
              <TextInput
                style={[styles.btnLimpiar, {backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#D1D5DB'}]}
                value={searchDescripcion}
                onChangeText={setSearchDescripcion}
                placeholder="Buscar descripción del egreso..."
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Filtros de Tipo de Egreso */}
            <View style={styles.separadorFiltros} />
            
            <View style={styles.filtrosRow}>
              <TouchableOpacity 
                style={[styles.filtroChip, tipoEgreso === '' && styles.filtroChipActive]}
                onPress={() => setTipoEgreso('')}
              >
                <Ionicons 
                  name="apps-outline" 
                  size={18} 
                  color={tipoEgreso === '' ? '#FFFFFF' : '#6B7280'} 
                />
                <Text style={[styles.filtroChipText, tipoEgreso === '' && styles.filtroChipTextActive]}>
                  Todos
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.filtroChip, tipoEgreso === 'COMPRA_PRODUCTOS' && styles.filtroChipActive]}
                onPress={() => setTipoEgreso('COMPRA_PRODUCTOS')}
              >
                <Ionicons 
                  name="cart-outline" 
                  size={18} 
                  color={tipoEgreso === 'COMPRA_PRODUCTOS' ? '#FFFFFF' : '#6B7280'} 
                />
                <Text style={[styles.filtroChipText, tipoEgreso === 'COMPRA_PRODUCTOS' && styles.filtroChipTextActive]}>
                  Compras
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.filtroChip, tipoEgreso === 'SUELDO_EMPLEADO' && styles.filtroChipActive]}
                onPress={() => setTipoEgreso('SUELDO_EMPLEADO')}
              >
                <Ionicons 
                  name="cash-outline" 
                  size={18} 
                  color={tipoEgreso === 'SUELDO_EMPLEADO' ? '#FFFFFF' : '#6B7280'} 
                />
                <Text style={[styles.filtroChipText, tipoEgreso === 'SUELDO_EMPLEADO' && styles.filtroChipTextActive]}>
                  Sueldos
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.filtroChip, tipoEgreso === 'SERVICIOS' && styles.filtroChipActive]}
                onPress={() => setTipoEgreso('SERVICIOS')}
              >
                <Ionicons 
                  name="build-outline" 
                  size={18} 
                  color={tipoEgreso === 'SERVICIOS' ? '#FFFFFF' : '#6B7280'} 
                />
                <Text style={[styles.filtroChipText, tipoEgreso === 'SERVICIOS' && styles.filtroChipTextActive]}>
                  Servicios
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.filtroChip, tipoEgreso === 'OTROS' && styles.filtroChipActive]}
                onPress={() => setTipoEgreso('OTROS')}
              >
                <Ionicons 
                  name="ellipsis-horizontal-outline" 
                  size={18} 
                  color={tipoEgreso === 'OTROS' ? '#FFFFFF' : '#6B7280'} 
                />
                <Text style={[styles.filtroChipText, tipoEgreso === 'OTROS' && styles.filtroChipTextActive]}>
                  Otros
                </Text>
              </TouchableOpacity>

              {/* Botón Registrar Egreso */}
              <TouchableOpacity 
                style={styles.btnRegistrarEgreso}
                onPress={() => setMostrarModalRegistroEgreso(true)}
              >
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.btnRegistrarEgresoText}>Registrar</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* DatePicker Fecha Inicio (solo móvil) */}
          {Platform.OS !== 'web' && mostrarPickerInicio && (
            <DateTimePicker
              value={fechaInicio || new Date()}
              mode="date"
              display="default"
              onChange={onChangeFechaInicio}
            />
          )}

          {/* DatePicker Fecha Fin (solo móvil) */}
          {Platform.OS !== 'web' && mostrarPickerFin && (
            <DateTimePicker
              value={fechaFin || new Date()}
              mode="date"
              display="default"
              onChange={onChangeFechaFin}
            />
          )}

          {/* Totales */}
          <View style={styles.totalesContainer}>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>Total Gastado:</Text>
              <Text style={[styles.totalValue, {color: '#EF4444'}]}>-S/ {calcularTotalEgresos().toFixed(2)}</Text>
            </View>
            {egresosSeleccionados.size > 0 && (
              <View style={styles.totalItem}>
                <Text style={styles.totalLabel}>
                  Seleccionados ({egresosSeleccionados.size}):
                </Text>
                <Text style={[styles.totalValue, styles.totalValueSelected, {color: '#EF4444'}]}>
                  -S/ {calcularTotalEgresosSeleccionados().toFixed(2)}
                </Text>
              </View>
            )}
          </View>

          {/* Lista de egresos */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#315762" />
            </View>
          ) : (
            <FlatList
              data={egresos}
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
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="wallet-outline" size={80} color="#D1D5DB" />
                  <Text style={styles.emptyText}>No hay egresos registrados</Text>
                </View>
              }
            />
          )}
        </>
      ) : (
        <>
          {/* Filtros */}
          <View style={styles.filtrosContainer}>
            <View style={styles.filtrosRow}>
              {/* Selector Fecha Inicio */}
              {Platform.OS === 'web' ? (
                <View style={[styles.filtroChip, fechaInicio && styles.filtroChipActive]}>
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaInicio ? '#FFFFFF' : '#6B7280'} 
                  />
                  <input
                    type="date"
                    value={fechaInicio ? formatearFechaInput(fechaInicio) : ''}
                    onChange={handleFechaInicioWeb}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: fechaInicio ? '#FFFFFF' : '#6B7280',
                      fontSize: '13px',
                      fontWeight: '500',
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                    placeholder="Desde"
                  />
                  {fechaInicio && (
                    <TouchableOpacity onPress={() => setFechaInicio(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <TouchableOpacity 
                  style={[styles.filtroChip, fechaInicio && styles.filtroChipActive]}
                  onPress={() => setMostrarPickerInicio(true)}
                >
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaInicio ? '#FFFFFF' : '#6B7280'} 
                  />
                  <Text style={[styles.filtroChipText, fechaInicio && styles.filtroChipTextActive]}>
                    {fechaInicio ? formatearFechaCorta(fechaInicio) : 'Desde'}
                  </Text>
                  {fechaInicio && (
                    <TouchableOpacity onPress={() => setFechaInicio(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              )}

              {/* Selector Fecha Fin */}
              {Platform.OS === 'web' ? (
                <View style={[styles.filtroChip, fechaFin && styles.filtroChipActive]}>
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaFin ? '#FFFFFF' : '#6B7280'} 
                  />
                  <input
                    type="date"
                    value={fechaFin ? formatearFechaInput(fechaFin) : ''}
                    onChange={handleFechaFinWeb}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: fechaFin ? '#FFFFFF' : '#6B7280',
                      fontSize: '13px',
                      fontWeight: '500',
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                    placeholder="Hasta"
                  />
                  {fechaFin && (
                    <TouchableOpacity onPress={() => setFechaFin(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <TouchableOpacity 
                  style={[styles.filtroChip, fechaFin && styles.filtroChipActive]}
                  onPress={() => setMostrarPickerFin(true)}
                >
                  <Ionicons 
                    name="calendar-outline" 
                    size={18} 
                    color={fechaFin ? '#FFFFFF' : '#6B7280'} 
                  />
                  <Text style={[styles.filtroChipText, fechaFin && styles.filtroChipTextActive]}>
                    {fechaFin ? formatearFechaCorta(fechaFin) : 'Hasta'}
                  </Text>
                  {fechaFin && (
                    <TouchableOpacity onPress={() => setFechaFin(null)}>
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              )}

              {/* Botón Limpiar */}
              <TouchableOpacity style={styles.btnLimpiar} onPress={limpiarFiltros}>
                <Ionicons name="close-circle-outline" size={20} color="#FFFFFF" />
                <Text style={styles.btnLimpiarText}>Limpiar</Text>
              </TouchableOpacity>

              {/* Campo de Cliente */}
              <TextInput
                style={styles.filtroInputBusqueda}
                value={searchCliente}
                onChangeText={setSearchCliente}
                placeholder="Buscar cliente"
                placeholderTextColor="#9CA3AF"
              />

              {/* Campo de Producto */}
              <TextInput
                style={styles.filtroInputBusqueda}
                value={searchProducto}
                onChangeText={setSearchProducto}
                placeholder="Buscar producto"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          {/* DatePicker Fecha Inicio (solo móvil) */}
          {Platform.OS !== 'web' && mostrarPickerInicio && (
            <DateTimePicker
              value={fechaInicio || new Date()}
              mode="date"
              display="default"
              onChange={onChangeFechaInicio}
            />
          )}

          {/* DatePicker Fecha Fin (solo móvil) */}
          {Platform.OS !== 'web' && mostrarPickerFin && (
            <DateTimePicker
              value={fechaFin || new Date()}
              mode="date"
              display="default"
              onChange={onChangeFechaFin}
            />
          )}

      {/* Totales */}
      <View style={styles.totalesContainer}>
        <View style={styles.totalItem}>
          <Text style={styles.totalLabel}>Total General:</Text>
          <Text style={styles.totalValue}>S/ {calcularTotalGeneral().toFixed(2)}</Text>
        </View>
        {ventasSeleccionadas.size > 0 && (
          <View style={styles.totalItem}>
            <Text style={styles.totalLabel}>
              Seleccionadas ({ventasSeleccionadas.size}):
            </Text>
            <Text style={[styles.totalValue, styles.totalValueSelected]}>
              S/ {calcularTotalSeleccionadas().toFixed(2)}
            </Text>
          </View>
        )}
      </View>

      {/* Lista de ventas */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#315762" />
        </View>
      ) : (
        <FlatList
          data={ventas}
          renderItem={renderVentaItem}
          keyExtractor={(item) => item.id.toString()}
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
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={80} color="#D1D5DB" />
              <Text style={styles.emptyText}>No hay ventas registradas</Text>
            </View>
          }
        />
      )}
        </>
      )}

      {/* Botón flotante de resumen (solo cuando hay selecciones) */}
      {ventasSeleccionadas.size > 0 && activeTab === 'ingresos' && (
        <TouchableOpacity 
          style={styles.btnFlotante}
          onPress={() => setMostrarModalResumen(true)}
        >
          <Ionicons name="stats-chart" size={24} color="#FFFFFF" />
          <View style={styles.badgeFlotante}>
            <Text style={styles.badgeFlotanteText}>{ventasSeleccionadas.size}</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Botón flotante de resumen de egresos */}
      {egresosSeleccionados.size > 0 && activeTab === 'egresos' && (
        <TouchableOpacity 
          style={styles.btnFlotante}
          onPress={() => setMostrarModalResumenEgresos(true)}
        >
          <Ionicons name="wallet" size={24} color="#FFFFFF" />
          <View style={styles.badgeFlotante}>
            <Text style={styles.badgeFlotanteText}>{egresosSeleccionados.size}</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Modal de Resumen de Ventas Seleccionadas */}
      <Modal
        visible={mostrarModalResumen}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarModalResumen(false)}
      >
        <View style={styles.modalOverlay}>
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
                  <Ionicons name="cash" size={24} color="#10B981" />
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
                  <Ionicons name="cube" size={24} color="#3B82F6" />
                  <Text style={styles.resumenCardTitle}>Desglose por Producto</Text>
                </View>
                {calcularDesglosePorProducto().map((producto, index) => (
                  <View key={index} style={styles.resumenProductoItem}>
                    <View style={styles.resumenProductoInfo}>
                      <Text style={styles.resumenProductoNombre}>{producto.nombre}</Text>
                      <Text style={styles.resumenProductoCantidad}>
                        {producto.cantidad} unidad{producto.cantidad !== 1 ? 'es' : ''}
                      </Text>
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
                  <Ionicons name="receipt" size={24} color="#8B5CF6" />
                  <Text style={styles.resumenCardTitle}>Ventas Incluidas</Text>
                </View>
                {obtenerVentasSeleccionadasDetalle().map((venta) => (
                  <View key={venta.id} style={styles.resumenVentaItem}>
                    <View style={styles.resumenVentaInfo}>
                      <Text style={styles.resumenVentaId}>Venta #{venta.id}</Text>
                      <Text style={styles.resumenVentaFecha}>
                        {formatearFecha(venta.fechaVenta)}
                      </Text>
                      <Text style={styles.resumenVentaCliente}>
                        {venta.clienteNombre}
                      </Text>
                    </View>
                    <Text style={styles.resumenVentaTotal}>
                      S/ {venta.total.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            {/* Botón de cerrar */}
            <TouchableOpacity 
              style={styles.modalResumenBtnCerrar}
              onPress={() => setMostrarModalResumen(false)}
            >
              <Text style={styles.modalResumenBtnCerrarText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de Resumen de Egresos Seleccionados */}
      <Modal
        visible={mostrarModalResumenEgresos}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarModalResumenEgresos(false)}
      >
        <View style={styles.modalOverlay}>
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
              {/* Total General */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="wallet" size={24} color="#EF4444" />
                  <Text style={styles.resumenCardTitle}>Total Gastado</Text>
                </View>
                <Text style={[styles.resumenTotalAmount, {color: '#EF4444'}]}>
                  -S/ {calcularTotalEgresosSeleccionados().toFixed(2)}
                </Text>
                <Text style={styles.resumenSubtitle}>
                  De {egresosSeleccionados.size} egreso{egresosSeleccionados.size !== 1 ? 's' : ''} seleccionado{egresosSeleccionados.size !== 1 ? 's' : ''}
                </Text>
              </View>

              {/* Desglose por Tipo */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="pricetag" size={24} color="#F59E0B" />
                  <Text style={styles.resumenCardTitle}>Desglose por Tipo</Text>
                </View>
                {calcularDesglosePorTipo().map((tipo, index) => (
                  <View key={index} style={styles.resumenProductoItem}>
                    <View style={styles.resumenProductoInfo}>
                      <Text style={styles.resumenProductoNombre}>{tipo.nombre}</Text>
                      <Text style={styles.resumenProductoCantidad}>
                        {tipo.cantidad} egreso{tipo.cantidad !== 1 ? 's' : ''}
                      </Text>
                    </View>
                    <Text style={[styles.resumenProductoTotal, {color: '#EF4444'}]}>
                      -S/ {tipo.total.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Lista de Egresos */}
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="list" size={24} color="#8B5CF6" />
                  <Text style={styles.resumenCardTitle}>Egresos Incluidos</Text>
                </View>
                {obtenerEgresosSeleccionadosDetalle().map((egreso) => (
                  <View key={egreso.id} style={styles.resumenVentaItem}>
                    <View style={styles.resumenVentaInfo}>
                      <Text style={styles.resumenVentaId}>Egreso #{egreso.id}</Text>
                      <Text style={styles.resumenVentaFecha}>
                        {formatearFecha(egreso.fechaEgreso)}
                      </Text>
                      <Text style={styles.resumenVentaCliente}>
                        {egreso.descripcion.length > 40 
                          ? egreso.descripcion.substring(0, 40) + '...' 
                          : egreso.descripcion}
                      </Text>
                    </View>
                    <Text style={[styles.resumenVentaTotal, {color: '#EF4444'}]}>
                      -S/ {egreso.monto.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            {/* Botón de cerrar */}
            <TouchableOpacity 
              style={styles.modalResumenBtnCerrar}
              onPress={() => setMostrarModalResumenEgresos(false)}
            >
              <Text style={styles.modalResumenBtnCerrarText}>Cerrar</Text>
            </TouchableOpacity>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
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
  listContainer: {
    padding: 16,
  },
  ventaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  ventaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  checkbox: {
    marginRight: 12,
  },
  ventaInfo: {
    flex: 1,
  },
  ventaId: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  ventaFecha: {
    fontSize: 13,
    color: '#6B7280',
  },
  ventaTotal: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
  },
  ventaDetalles: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 12,
    gap: 6,
  },
  ventaDetalle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    paddingBottom: 100,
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
    fontSize: 18,
    fontWeight: '600',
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
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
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
  modalResumenBtnCerrar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#315762',
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  modalResumenBtnCerrarText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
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
  btnRegistrarEgresoText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});

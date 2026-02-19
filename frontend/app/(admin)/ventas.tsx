import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import FechaPersonalizadaModal from '@/components/productos/FechaPersonalizadaModal';
import { router, useFocusEffect } from 'expo-router';

interface DetalleVenta {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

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

export default function VentasScreen() {
  const { user } = useAuth();
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fechaModalVisible, setFechaModalVisible] = useState(false);
  const [filtroActivo, setFiltroActivo] = useState<'total' | 'hoy' | 'ayer' | 'personalizado'>('total');
  const [fechaPersonalizada, setFechaPersonalizada] = useState<{ inicio?: string; fin?: string }>({});
  
  // Estados para paginación
  const [paginaActual, setPaginaActual] = useState(0);
  const ventasPorPagina = 10;
  
  // Estado para modal de detalles
  const [ventaSeleccionada, setVentaSeleccionada] = useState<Venta | null>(null);
  const [detalleModalVisible, setDetalleModalVisible] = useState(false);

  useEffect(() => {
    fetchVentas();
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Recargar solo si el filtro es 'total' para evitar loops infinitos
      if (filtroActivo === 'total') {
        fetchVentas();
      }
    }, [filtroActivo])
  );

  const obtenerFechaLocal = () => {
    const ahora = new Date();
    const offsetPeru = -5 * 60;
    const offsetLocal = ahora.getTimezoneOffset();
    const diffMinutes = offsetPeru - offsetLocal;
    const fechaPeru = new Date(ahora.getTime() + diffMinutes * 60000);
    return fechaPeru;
  };

  const fetchVentas = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.VENTAS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const sortedData = data.sort((a: Venta, b: Venta) => {
          const fechaA = a.fechaVenta ? new Date(a.fechaVenta).getTime() : 0;
          const fechaB = b.fechaVenta ? new Date(b.fechaVenta).getTime() : 0;
          return fechaB - fechaA;
        });
        setVentas(sortedData);
      }
    } catch (error) {
      console.error('Error al cargar ventas:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const aplicarFiltro = async (tipo: 'total' | 'hoy' | 'ayer' | 'personalizado', fechaInicio?: string, fechaFin?: string) => {
    setFiltroActivo(tipo);
    setLoading(true);
    setPaginaActual(0);

    try {
      if (tipo === 'total') {
        await fetchVentas();
        return;
      }

      const fechaLocal = obtenerFechaLocal();
      let inicio: Date;
      let fin: Date;

      if (tipo === 'hoy') {
        inicio = new Date(fechaLocal.getFullYear(), fechaLocal.getMonth(), fechaLocal.getDate(), 0, 0, 0);
        fin = new Date(fechaLocal.getFullYear(), fechaLocal.getMonth(), fechaLocal.getDate(), 23, 59, 59);
      } else if (tipo === 'ayer') {
        const ayer = new Date(fechaLocal);
        ayer.setDate(ayer.getDate() - 1);
        inicio = new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate(), 0, 0, 0);
        fin = new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate(), 23, 59, 59);
      } else {
        if (!fechaInicio || !fechaFin) return;
        inicio = new Date(fechaInicio + 'T00:00:00');
        fin = new Date(fechaFin + 'T23:59:59');
        setFechaPersonalizada({ inicio: fechaInicio, fin: fechaFin });
      }

      const inicioISO = inicio.toISOString();
      const finISO = fin.toISOString();

      const response = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.VENTAS_PERIODO}?inicio=${inicioISO}&fin=${finISO}`,
        {
          headers: {
            'Authorization': `Bearer ${user?.token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        const sortedData = data.sort((a: Venta, b: Venta) => {
          const fechaA = a.fechaVenta ? new Date(a.fechaVenta).getTime() : 0;
          const fechaB = b.fechaVenta ? new Date(b.fechaVenta).getTime() : 0;
          return fechaB - fechaA;
        });
        setVentas(sortedData);
      }
    } catch (error) {
      console.error('Error al filtrar ventas:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (filtroActivo === 'total') {
      fetchVentas();
    } else if (filtroActivo === 'personalizado') {
      aplicarFiltro('personalizado', fechaPersonalizada.inicio, fechaPersonalizada.fin);
    } else {
      aplicarFiltro(filtroActivo);
    }
  };

  const verDetalleVenta = (venta: Venta) => {
    setVentaSeleccionada(venta);
    setDetalleModalVisible(true);
  };

  // Paginación
  const indiceInicio = paginaActual * ventasPorPagina;
  const indiceFin = indiceInicio + ventasPorPagina;
  const ventasPaginadas = ventas.slice(indiceInicio, indiceFin);
  const totalPaginas = Math.ceil(ventas.length / ventasPorPagina);

  const cambiarPagina = (direccion: 'anterior' | 'siguiente') => {
    if (direccion === 'anterior' && paginaActual > 0) {
      setPaginaActual(paginaActual - 1);
    } else if (direccion === 'siguiente' && paginaActual < totalPaginas - 1) {
      setPaginaActual(paginaActual + 1);
    }
  };

  // Calcular total de ventas mostradas
  const totalVentas = ventas.reduce((sum, venta) => sum + venta.total, 0);

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#315762" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#315762']} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Agregar ventas</Text>
          <TouchableOpacity 
            style={styles.addButton}
            onPress={() => router.push('/(admin)/nueva-venta')}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Filtros de Fecha */}
        <View style={styles.filtrosContainer}>
          <TouchableOpacity
            style={[styles.filtroButton, filtroActivo === 'total' && styles.filtroButtonActive]}
            onPress={() => aplicarFiltro('total')}
          >
            <Ionicons name="albums" size={16} color={filtroActivo === 'total' ? '#FFFFFF' : '#6B7280'} />
            <Text style={[styles.filtroButtonText, filtroActivo === 'total' && styles.filtroButtonTextActive]}>
              Total
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filtroButton, filtroActivo === 'hoy' && styles.filtroButtonActive]}
            onPress={() => aplicarFiltro('hoy')}
          >
            <Ionicons name="today" size={16} color={filtroActivo === 'hoy' ? '#FFFFFF' : '#6B7280'} />
            <Text style={[styles.filtroButtonText, filtroActivo === 'hoy' && styles.filtroButtonTextActive]}>
              Hoy
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filtroButton, filtroActivo === 'ayer' && styles.filtroButtonActive]}
            onPress={() => aplicarFiltro('ayer')}
          >
            <Ionicons name="calendar" size={16} color={filtroActivo === 'ayer' ? '#FFFFFF' : '#6B7280'} />
            <Text style={[styles.filtroButtonText, filtroActivo === 'ayer' && styles.filtroButtonTextActive]}>
              Ayer
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filtroButton, filtroActivo === 'personalizado' && styles.filtroButtonActive]}
            onPress={() => setFechaModalVisible(true)}
          >
            <Ionicons name="calendar-outline" size={16} color={filtroActivo === 'personalizado' ? '#FFFFFF' : '#6B7280'} />
            <Text style={[styles.filtroButtonText, filtroActivo === 'personalizado' && styles.filtroButtonTextActive]}>
              Perso.
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tabla de Ventas */}
        <View style={styles.tablaContainer}>
          <View style={styles.tablaHeader}>
            <Ionicons name="cart" size={20} color="#FFFFFF" />
            <Text style={styles.tablaHeaderText}>VENTAS REALIZADAS</Text>
          </View>

          <View style={styles.tablaTitulos}>
            <Text style={[styles.tablaTituloTexto, { flex: 2 }]}>CLIENTE</Text>
            <Text style={[styles.tablaTituloTexto, { flex: 1.5, textAlign: 'center' }]}>FECHA</Text>
            <Text style={[styles.tablaTituloTexto, { flex: 1, textAlign: 'right' }]}>TOTAL</Text>
            <View style={{ width: 40 }} />
          </View>

          {ventasPaginadas.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>No hay ventas registradas</Text>
            </View>
          ) : (
            ventasPaginadas.map((venta, index) => (
              <View key={venta.id} style={styles.tablaFila}>
                <Text style={[styles.tablaTexto, { flex: 2 }]} numberOfLines={1}>
                  {venta.clienteNombre}
                </Text>
                <Text style={[styles.tablaTexto, { flex: 1.5, textAlign: 'center' }]}>
                  {new Date(venta.fechaVenta).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: '2-digit',
                    year: '2-digit'
                  })}
                </Text>
                <Text style={[styles.tablaTexto, { flex: 1, textAlign: 'right', fontWeight: '600', color: '#10B981' }]}>
                  S/ {venta.total.toFixed(2)}
                </Text>
                <TouchableOpacity
                  style={styles.detalleButton}
                  onPress={() => verDetalleVenta(venta)}
                >
                  <Ionicons name="eye" size={20} color="#315762" />
                </TouchableOpacity>
              </View>
            ))
          )}

          {/* Paginación */}
          {totalPaginas > 1 && (
            <View style={styles.paginacionContainer}>
              <TouchableOpacity
                style={[styles.paginacionButton, paginaActual === 0 && styles.paginacionButtonDisabled]}
                onPress={() => cambiarPagina('anterior')}
                disabled={paginaActual === 0}
              >
                <Ionicons name="chevron-back" size={20} color={paginaActual === 0 ? '#D1D5DB' : '#315762'} />
              </TouchableOpacity>

              <Text style={styles.paginacionTexto}>
                {paginaActual + 1} / {totalPaginas}
              </Text>

              <TouchableOpacity
                style={[styles.paginacionButton, paginaActual === totalPaginas - 1 && styles.paginacionButtonDisabled]}
                onPress={() => cambiarPagina('siguiente')}
                disabled={paginaActual === totalPaginas - 1}
              >
                <Ionicons name="chevron-forward" size={20} color={paginaActual === totalPaginas - 1 ? '#D1D5DB' : '#315762'} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Total General */}
        <View style={styles.totalGeneralContainer}>
          <View style={styles.totalGeneralContent}>
            <Ionicons name="cash" size={24} color="#10B981" />
            <Text style={styles.totalGeneralLabel}>TOTAL GENERAL</Text>
          </View>
          <Text style={styles.totalGeneralValor}>S/ {totalVentas.toFixed(2)}</Text>
        </View>
      </ScrollView>

      {/* Modal Fecha Personalizada */}
      <FechaPersonalizadaModal
        visible={fechaModalVisible}
        onClose={() => setFechaModalVisible(false)}
        onAplicar={(fechaInicio, fechaFin) => aplicarFiltro('personalizado', fechaInicio, fechaFin)}
      />

      {/* Modal Detalle Venta */}
      <Modal
        visible={detalleModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDetalleModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detalleModalContainer}>
            <View style={styles.detalleModalHeader}>
              <Text style={styles.detalleModalTitle}>Detalle de Venta</Text>
              <TouchableOpacity onPress={() => setDetalleModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {ventaSeleccionada && (
              <ScrollView style={styles.detalleModalContent}>
                {/* Información General */}
                <View style={styles.detalleSeccion}>
                  <Text style={styles.detalleSeccionTitulo}>Información General</Text>
                  
                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Cliente:</Text>
                    <Text style={styles.detalleValue}>{ventaSeleccionada.clienteNombre}</Text>
                  </View>

                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Fecha:</Text>
                    <Text style={styles.detalleValue}>
                      {new Date(ventaSeleccionada.fechaVenta).toLocaleDateString('es-PE', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </Text>
                  </View>

                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Vendedor:</Text>
                    <Text style={styles.detalleValue}>{ventaSeleccionada.usuarioNombre}</Text>
                  </View>
                </View>

                {/* Productos Vendidos */}
                <View style={styles.detalleSeccion}>
                  <Text style={styles.detalleSeccionTitulo}>Productos Vendidos</Text>
                  
                  {ventaSeleccionada.detalles.map((detalle, index) => (
                    <View key={detalle.id} style={styles.detalleProductoCard}>
                      <View style={styles.detalleProductoHeader}>
                        <Text style={styles.detalleProductoNombre}>{detalle.productoNombre}</Text>
                        <Text style={styles.detalleProductoCantidad}>x{detalle.cantidad}</Text>
                      </View>
                      <View style={styles.detalleProductoFooter}>
                        <Text style={styles.detalleProductoPrecio}>
                          Precio Unit.: S/ {detalle.precioUnitario.toFixed(2)}
                        </Text>
                        <Text style={styles.detalleProductoSubtotal}>
                          S/ {detalle.subtotal.toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>

                {/* Total */}
                <View style={styles.detalleTotalContainer}>
                  <Text style={styles.detalleTotalLabel}>TOTAL</Text>
                  <Text style={styles.detalleTotalValor}>S/ {ventaSeleccionada.total.toFixed(2)}</Text>
                </View>
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.detalleModalCerrarButton}
              onPress={() => setDetalleModalVisible(false)}
            >
              <Text style={styles.detalleModalCerrarText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EFEFEF',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#EFEFEF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  addButton: {
    backgroundColor: '#315762',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filtrosContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 6,
  },
  filtroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filtroButtonActive: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  filtroButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filtroButtonTextActive: {
    color: '#FFFFFF',
  },
  tablaContainer: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  tablaHeader: {
    backgroundColor: '#315762',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  tablaHeaderText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  tablaTitulos: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F9FAFB',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tablaTituloTexto: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  tablaFila: {
    flexDirection: 'row',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    alignItems: 'center',
  },
  tablaTexto: {
    fontSize: 14,
    color: '#374151',
  },
  detalleButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    marginTop: 12,
    fontSize: 15,
    color: '#9CA3AF',
  },
  paginacionContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  paginacionButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paginacionButtonDisabled: {
    opacity: 0.4,
  },
  paginacionTexto: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  totalGeneralContainer: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 80,
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#10B981',
  },
  totalGeneralContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  totalGeneralLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#374151',
    letterSpacing: 0.5,
  },
  totalGeneralValor: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#10B981',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  detalleModalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
  },
  detalleModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  detalleModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  detalleModalContent: {
    padding: 20,
  },
  detalleSeccion: {
    marginBottom: 24,
  },
  detalleSeccionTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#315762',
    marginBottom: 12,
  },
  detalleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detalleLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  detalleValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  detalleProductoCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  detalleProductoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detalleProductoNombre: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  detalleProductoCantidad: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#315762',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  detalleProductoFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detalleProductoPrecio: {
    fontSize: 13,
    color: '#6B7280',
  },
  detalleProductoSubtotal: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#10B981',
  },
  detalleTotalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  detalleTotalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#374151',
    letterSpacing: 0.5,
  },
  detalleTotalValor: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#10B981',
  },
  detalleModalCerrarButton: {
    margin: 20,
    marginTop: 0,
    padding: 14,
    backgroundColor: '#315762',
    borderRadius: 12,
    alignItems: 'center',
  },
  detalleModalCerrarText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  TextInput,
  ScrollView, 
  TouchableOpacity, 
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Animated
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import AddProductoModal from '@/components/productos/AddProductoModal';
import FechaPersonalizadaModal from '@/components/productos/FechaPersonalizadaModal';

interface Producto {
  id: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  tipo: 'BALON_GAS' | 'BIDON_AGUA';
  estado: 'CARGA' | 'VACIO';
  stockActual: number;
  activo: boolean;
  fechaIngreso?: string;
}

export default function ProductosScreen() {
  const { user } = useAuth();
  const [productos, setProductos] = useState<Producto[]>([]); // Stock filtrado por fecha
  const [productosTodos, setProductosTodos] = useState<Producto[]>([]); // Todos los productos sin filtro de fecha
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [fechaModalVisible, setFechaModalVisible] = useState(false);
  const [filtroActivo, setFiltroActivo] = useState<'total' | 'hoy' | 'ayer' | 'personalizado'>('total');
  const [fechaPersonalizada, setFechaPersonalizada] = useState<{ inicio?: string; fin?: string }>({});
  
  // Estados para paginación del stock
  const [paginaStock, setPaginaStock] = useState(0);
  const productosPorPagina = 5;
  
  // Estados para filtros de productos detallados
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'BALON_GAS' | 'BIDON_AGUA'>('TODOS');
  const [filtroEstado, setFiltroEstado] = useState<'TODOS' | 'CARGA' | 'VACIO'>('TODOS');
  
  // Estados para paginación de productos detallados
  const [paginaDetallada, setPaginaDetallada] = useState(0);
  const [itemsPorPagina, setItemsPorPagina] = useState(5);
  
  // Estado para modal de detalles
  const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null);
  const [detalleModalVisible, setDetalleModalVisible] = useState(false);

  // Estado para toast de éxito
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  // Animación del toast
  useEffect(() => {
    if (showSuccessToast) {
      slideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 20,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.delay(2200),
      ]).start(() => {
        setShowSuccessToast(false);
      });
    }
  }, [showSuccessToast]);

  useEffect(() => {
    cargarTodosProductos(); 
    fetchProductos(); 
  }, []);

  // Cargar TODOS los productos sin filtro de fecha (para tabla detallada)
  const cargarTodosProductos = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PRODUCTOS_ACTIVOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Ordenar por fecha más reciente primero
        const sortedData = data.sort((a: Producto, b: Producto) => {
          const fechaA = a.fechaIngreso ? new Date(a.fechaIngreso).getTime() : 0;
          const fechaB = b.fechaIngreso ? new Date(b.fechaIngreso).getTime() : 0;
          return fechaB - fechaA; // Descendente (más reciente primero)
        });
        setProductosTodos(sortedData);
      }
    } catch (error) {
      console.error('Error al cargar todos los productos:', error);
    }
  };

  // Cargar productos filtrados por fecha (solo para el STOCK)
  const fetchProductos = async (fechaInicio?: string, fechaFin?: string) => {
    try {
      let url = `${API_BASE_URL}${API_ENDPOINTS.PRODUCTOS}/filtrar`;
      const params = new URLSearchParams();
      
      if (fechaInicio) params.append('fechaInicio', fechaInicio);
      if (fechaFin) params.append('fechaFin', fechaFin);
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Ordenar por fecha más reciente primero
        const sortedData = data.sort((a: Producto, b: Producto) => {
          const fechaA = a.fechaIngreso ? new Date(a.fechaIngreso).getTime() : 0;
          const fechaB = b.fechaIngreso ? new Date(b.fechaIngreso).getTime() : 0;
          return fechaB - fechaA; // Descendente (más reciente primero)
        });
        setProductos(sortedData);
      }
    } catch (error) {
      console.error('Error al cargar productos:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Función para obtener fecha local en formato YYYY-MM-DD
  const obtenerFechaLocal = (fecha: Date): string => {
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, '0');
    const day = String(fecha.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const aplicarFiltro = (filtro: 'total' | 'hoy' | 'ayer' | 'personalizado', fechaInicio?: string, fechaFin?: string) => {
    setFiltroActivo(filtro);
    
    switch (filtro) {
      case 'total':
        fetchProductos();
        break;
      case 'hoy':
        const hoy = obtenerFechaLocal(new Date());
        fetchProductos(hoy, hoy);
        break;
      case 'ayer':
        const fechaAyer = new Date();
        fechaAyer.setDate(fechaAyer.getDate() - 1);
        const ayer = obtenerFechaLocal(fechaAyer);
        fetchProductos(ayer, ayer);
        break;
      case 'personalizado':
        if (fechaInicio && fechaFin) {
          setFechaPersonalizada({ inicio: fechaInicio, fin: fechaFin });
          fetchProductos(fechaInicio, fechaFin);
        }
        break;
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    cargarTodosProductos(); // Recargar todos los productos
    if (filtroActivo === 'personalizado' && fechaPersonalizada.inicio && fechaPersonalizada.fin) {
      fetchProductos(fechaPersonalizada.inicio, fechaPersonalizada.fin);
    } else {
      aplicarFiltro(filtroActivo);
    }
  };

  const obtenerTituloStock = () => {
    const formatFecha = (fecha: string) => {
      const [year, month, day] = fecha.split('-');
      return `${day}/${month}/${year}`;
    };

    switch (filtroActivo) {
      case 'hoy':
        const hoy = obtenerFechaLocal(new Date());
        return `STOCK DE HOY (${formatFecha(hoy)})`;
      case 'ayer':
        const fechaAyer = new Date();
        fechaAyer.setDate(fechaAyer.getDate() - 1);
        const ayer = obtenerFechaLocal(fechaAyer);
        return `STOCK DE AYER (${formatFecha(ayer)})`;
      case 'personalizado':
        if (fechaPersonalizada.inicio && fechaPersonalizada.fin) {
          if (fechaPersonalizada.inicio === fechaPersonalizada.fin) {
            return `STOCK DEL ${formatFecha(fechaPersonalizada.inicio)}`;
          }
          return `STOCK DEL ${formatFecha(fechaPersonalizada.inicio)} - ${formatFecha(fechaPersonalizada.fin)}`;
        }
        return 'STOCK PERSONALIZADO';
      default:
        return 'STOCK ACTUAL';
    }
  };

  // Calcular totales
  const totalCargas = productos
    .filter(p => p.tipo === 'BALON_GAS' && p.stockActual > 0)
    .reduce((sum, p) => sum + p.stockActual, 0);

  const totalBidones = productos
    .filter(p => p.tipo === 'BIDON_AGUA')
    .reduce((sum, p) => sum + p.stockActual, 0);

  const totalGeneral = totalCargas + totalBidones;

  // Paginación del stock
  const productosPaginados = productos.slice(
    paginaStock * productosPorPagina,
    (paginaStock + 1) * productosPorPagina
  );
  const totalPaginas = Math.ceil(productos.length / productosPorPagina);

  const irPaginaAnterior = () => {
    if (paginaStock > 0) {
      setPaginaStock(paginaStock - 1);
    }
  };

  const irPaginaSiguiente = () => {
    if (paginaStock < totalPaginas - 1) {
      setPaginaStock(paginaStock + 1);
    }
  };

  // Filtrado de productos para tabla detallada (usa productosTodos, no productos)
  const productosFiltrados = productosTodos.filter(p => {
    const matchBusqueda = p.nombre.toLowerCase().includes(busqueda.toLowerCase());
    const matchTipo = filtroTipo === 'TODOS' || p.tipo === filtroTipo;
    const matchEstado = filtroEstado === 'TODOS' || p.estado === filtroEstado;
    return matchBusqueda && matchTipo && matchEstado;
  });

  // Paginación de productos detallados
  const productosDetalladosPaginados = productosFiltrados.slice(
    paginaDetallada * itemsPorPagina,
    (paginaDetallada + 1) * itemsPorPagina
  );
  const totalPaginasDetalladas = Math.ceil(productosFiltrados.length / itemsPorPagina);

  const irPaginaDetalladaAnterior = () => {
    if (paginaDetallada > 0) {
      setPaginaDetallada(paginaDetallada - 1);
    }
  };

  const irPaginaDetalladaSiguiente = () => {
    if (paginaDetallada < totalPaginasDetalladas - 1) {
      setPaginaDetallada(paginaDetallada + 1);
    }
  };

  const cambiarItemsPorPagina = (cantidad: number) => {
    setItemsPorPagina(cantidad);
    setPaginaDetallada(0); // Resetear a la primera página
  };

  const verDetalleProducto = (producto: Producto) => {
    setProductoSeleccionado(producto);
    setDetalleModalVisible(true);
  };

  const handleProductoAgregado = () => {
    cargarTodosProductos(); // Recargar todos los productos
    fetchProductos(); // Recargar productos filtrados
    setShowSuccessToast(true);
  };

  const getTipoLabel = (tipo: string) => {
    return tipo === 'BALON_GAS' ? 'Balón Gas' : 'Bidón Agua';
  };

  const renderProducto = ({ item }: { item: Producto }) => (
    <View style={styles.productoRow}>
      <View style={[styles.productoNombreCell, styles.cellWithBorder]}>
        <Text style={styles.productoNombre}>{item.nombre}</Text>
      </View>
      <View style={[styles.productoTipoCell, styles.cellWithBorder]}>
        <Text style={styles.tipoText}>{getTipoLabel(item.tipo)}</Text>
      </View>
      <View style={styles.productoCantidadCell}>
        <Text style={styles.cantidadText}>{item.stockActual}</Text>
      </View>
    </View>
  );

  if (loading) {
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header con botón agregar */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Inventario</Text>
          </View>
          <TouchableOpacity 
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add-circle" size={32} color="#315762" />
          </TouchableOpacity>
        </View>

        {/* Filtros de Fecha */}
        <View style={styles.filtrosContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <TouchableOpacity 
              style={[styles.filtroButton, filtroActivo === 'total' && styles.filtroButtonActivo]}
              onPress={() => aplicarFiltro('total')}
            >
              <Ionicons 
                name="albums-outline" 
                size={15} 
                color={filtroActivo === 'total' ? '#FFFFFF' : '#315762'} 
              />
              <Text style={[styles.filtroButtonText, filtroActivo === 'total' && styles.filtroButtonTextActivo]}>
                Total
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.filtroButton, filtroActivo === 'hoy' && styles.filtroButtonActivo]}
              onPress={() => aplicarFiltro('hoy')}
            >
              <Ionicons 
                name="today-outline" 
                size={15} 
                color={filtroActivo === 'hoy' ? '#FFFFFF' : '#315762'} 
              />
              <Text style={[styles.filtroButtonText, filtroActivo === 'hoy' && styles.filtroButtonTextActivo]}>
                Hoy
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.filtroButton, filtroActivo === 'ayer' && styles.filtroButtonActivo]}
              onPress={() => aplicarFiltro('ayer')}
            >
              <Ionicons 
                name="calendar-outline" 
                size={15} 
                color={filtroActivo === 'ayer' ? '#FFFFFF' : '#315762'} 
              />
              <Text style={[styles.filtroButtonText, filtroActivo === 'ayer' && styles.filtroButtonTextActivo]}>
                Ayer
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.filtroButton, filtroActivo === 'personalizado' && styles.filtroButtonActivo]}
              onPress={() => setFechaModalVisible(true)}
            >
              <Ionicons 
                name="calendar-number-outline" 
                size={15} 
                color={filtroActivo === 'personalizado' ? '#FFFFFF' : '#315762'} 
              />
              <Text style={[styles.filtroButtonText, filtroActivo === 'personalizado' && styles.filtroButtonTextActivo]}>
                Perso.
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Stock Actual con Tabla y Resumen */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="cube" size={20} color="#FFFFFF" />
            <Text style={styles.sectionTitle}>{obtenerTituloStock()}</Text>
          </View>
          
          {productos.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>No hay productos registrados</Text>
              <Text style={styles.emptySubtext}>Agrega tu primer producto</Text>
            </View>
          ) : (
            <>
              {/* Tabla de Productos */}
              <View style={styles.tableContainer}>
                {/* Header de tabla */}
                <View style={styles.tableHeader}>
                  <View style={[styles.headerCell, { flex: 2 }]}>
                    <Text style={styles.tableHeaderText}>Marca</Text>
                  </View>
                  <View style={[styles.headerCell, { flex: 1.5 }]}>
                    <Text style={styles.tableHeaderText}>Tipo</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <Text style={styles.tableHeaderText}>Cantidad</Text>
                  </View>
                </View>

                {/* Productos */}
                {productosPaginados.map((item) => (
                  <View key={item.id}>{renderProducto({ item })}</View>
                ))}
                
                {/* Paginación */}
                {totalPaginas > 1 && (
                  <View style={styles.paginacion}>
                    <TouchableOpacity
                      style={[styles.paginacionButton, paginaStock === 0 && styles.paginacionButtonDisabled]}
                      onPress={irPaginaAnterior}
                      disabled={paginaStock === 0}
                    >
                      <Ionicons 
                        name="chevron-back" 
                        size={20} 
                        color={paginaStock === 0 ? '#D1D5DB' : '#315762'} 
                      />
                    </TouchableOpacity>
                    <Text style={styles.paginacionText}>
                      {paginaStock + 1} / {totalPaginas}
                    </Text>
                    <TouchableOpacity
                      style={[styles.paginacionButton, paginaStock === totalPaginas - 1 && styles.paginacionButtonDisabled]}
                      onPress={irPaginaSiguiente}
                      disabled={paginaStock === totalPaginas - 1}
                    >
                      <Ionicons 
                        name="chevron-forward" 
                        size={20} 
                        color={paginaStock === totalPaginas - 1 ? '#D1D5DB' : '#315762'} 
                      />
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Resumen Total Integrado */}
              <View style={styles.resumenIntegrado}>
                <View style={styles.resumenTotalRow}>
                  <View style={styles.resumenIconLabel}>
                    <Ionicons name="checkmark-circle" size={20} color="#315762" />
                    <Text style={styles.resumenTotalLabel}>TOTAL GENERAL</Text>
                  </View>
                  <Text style={styles.resumenTotalValue}>{totalGeneral}</Text>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Sección Productos Detallados */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="list" size={20} color="#FFFFFF" />
            <Text style={styles.sectionTitle}>PRODUCTOS DETALLADOS</Text>
          </View>

          {/* Filtros */}
          <View style={styles.filtrosDetallados}>
            {/* Búsqueda */}
            <View style={styles.busquedaContainer}>
              <Ionicons name="search" size={20} color="#6B7280" />
              <TextInput
                placeholder="Buscar por marca..."
                value={busqueda}
                onChangeText={setBusqueda}
                style={styles.busquedaInput}
              />
            </View>

            {/* Filtros en línea con etiquetas */}
            <View style={styles.filtrosInline}>
              {/* Tipo */}
              <View style={styles.filtroGroup}>
                <Text style={styles.filtroLabel}>Tipo:</Text>
                <View style={styles.filtroChipsContainer}>
                  <TouchableOpacity
                    style={[styles.chipPequeno, filtroTipo === 'TODOS' && styles.chipPequenoActivo]}
                    onPress={() => setFiltroTipo('TODOS')}
                  >
                    <Text style={[styles.chipPequenoText, filtroTipo === 'TODOS' && styles.chipPequenoTextActivo]}>
                      Todos
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.chipPequeno, filtroTipo === 'BALON_GAS' && styles.chipPequenoActivo]}
                    onPress={() => setFiltroTipo('BALON_GAS')}
                  >
                    <Ionicons name="flame" size={12} color={filtroTipo === 'BALON_GAS' ? '#FFFFFF' : '#EF4444'} />
                    <Text style={[styles.chipPequenoText, filtroTipo === 'BALON_GAS' && styles.chipPequenoTextActivo]}>
                      Gas
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.chipPequeno, filtroTipo === 'BIDON_AGUA' && styles.chipPequenoActivo]}
                    onPress={() => setFiltroTipo('BIDON_AGUA')}
                  >
                    <Ionicons name="water" size={12} color={filtroTipo === 'BIDON_AGUA' ? '#FFFFFF' : '#3B82F6'} />
                    <Text style={[styles.chipPequenoText, filtroTipo === 'BIDON_AGUA' && styles.chipPequenoTextActivo]}>
                      Agua
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Estado */}
              <View style={styles.filtroGroup}>
                <Text style={styles.filtroLabel}>Estado:</Text>
                <View style={styles.filtroChipsContainer}>
                  <TouchableOpacity
                    style={[styles.chipPequeno, filtroEstado === 'TODOS' && styles.chipPequenoActivo]}
                    onPress={() => setFiltroEstado('TODOS')}
                  >
                    <Text style={[styles.chipPequenoText, filtroEstado === 'TODOS' && styles.chipPequenoTextActivo]}>
                      Todos
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.chipPequeno, filtroEstado === 'CARGA' && styles.chipPequenoActivo]}
                    onPress={() => setFiltroEstado('CARGA')}
                  >
                    <Ionicons name="checkmark-circle" size={12} color={filtroEstado === 'CARGA' ? '#FFFFFF' : '#10B981'} />
                    <Text style={[styles.chipPequenoText, filtroEstado === 'CARGA' && styles.chipPequenoTextActivo]}>
                      Carga
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.chipPequeno, filtroEstado === 'VACIO' && styles.chipPequenoActivo]}
                    onPress={() => setFiltroEstado('VACIO')}
                  >
                    <Ionicons name="close-circle" size={12} color={filtroEstado === 'VACIO' ? '#FFFFFF' : '#EF4444'} />
                    <Text style={[styles.chipPequenoText, filtroEstado === 'VACIO' && styles.chipPequenoTextActivo]}>
                      Vacío
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>

          {/* Tabla Detallada */}
          <View style={styles.tablaDetalladaContainer}>
            {/* Header */}
            <View style={styles.tablaDetalladaHeader}>
              <Text style={[styles.tablaDetalladaHeaderText, { flex: 2 }]}>Marca</Text>
              <Text style={[styles.tablaDetalladaHeaderText, { flex: 0.8, textAlign: 'center' }]}>Cant.</Text>
              <Text style={[styles.tablaDetalladaHeaderText, { flex: 1, textAlign: 'right' }]}>Precio</Text>
              <Text style={[styles.tablaDetalladaHeaderText, { flex: 0.6, textAlign: 'center' }]}>Ver</Text>
            </View>

            {/* Filas */}
            {productosFiltrados.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="filter-outline" size={48} color="#9CA3AF" />
                <Text style={styles.emptyText}>No se encontraron productos</Text>
                <Text style={styles.emptySubtext}>Intenta con otros filtros</Text>
              </View>
            ) : (
              productosDetalladosPaginados.map((item) => (
                <View key={item.id} style={styles.tablaDetalladaRow}>
                  <Text style={[styles.tablaDetalladaCellText, { flex: 2, fontWeight: '600' }]}>
                    {item.nombre}
                  </Text>
                  <Text style={[styles.tablaDetalladaCellText, { flex: 0.8, textAlign: 'center', fontWeight: 'bold' }]}>
                    {item.stockActual}
                  </Text>
                  <Text style={[styles.tablaDetalladaCellText, { flex: 1, textAlign: 'right', color: '#10B981', fontWeight: '600' }]}>
                    S/ {item.precio.toFixed(2)}
                  </Text>
                  <TouchableOpacity 
                    style={{ flex: 0.6, alignItems: 'center' }}
                    onPress={() => verDetalleProducto(item)}
                  >
                    <Ionicons name="eye-outline" size={20} color="#315762" />
                  </TouchableOpacity>
                </View>
              ))
            )}

            {/* Controles de paginación y selector */}
            {productosFiltrados.length > 0 && (
              <View style={styles.paginacionDetalladaWrapper}>
                {/* Paginación a la izquierda */}
                {totalPaginasDetalladas > 1 && (
                  <View style={styles.paginacion}>
                    <TouchableOpacity
                      style={[
                        styles.paginacionButton,
                        paginaDetallada === 0 && styles.paginacionButtonDisabled
                      ]}
                      onPress={irPaginaDetalladaAnterior}
                      disabled={paginaDetallada === 0}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={20}
                        color={paginaDetallada === 0 ? '#D1D5DB' : '#6B7280'}
                      />
                    </TouchableOpacity>
                    <Text style={styles.paginacionText}>
                      {paginaDetallada + 1} / {totalPaginasDetalladas}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.paginacionButton,
                        paginaDetallada === totalPaginasDetalladas - 1 && styles.paginacionButtonDisabled
                      ]}
                      onPress={irPaginaDetalladaSiguiente}
                      disabled={paginaDetallada === totalPaginasDetalladas - 1}
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={paginaDetallada === totalPaginasDetalladas - 1 ? '#D1D5DB' : '#6B7280'}
                      />
                    </TouchableOpacity>
                  </View>
                )}

                {/* Selector de items por página a la derecha */}
                <View style={styles.itemsPorPaginaContainer}>
                  <Text style={styles.itemsPorPaginaLabel}>Mostrar:</Text>
                  <View style={styles.selectorCombobox}>
                    {[5, 10, 15].map((cantidad, index) => (
                      <TouchableOpacity
                        key={cantidad}
                        style={[
                          styles.comboboxOption,
                          index === 2 && { borderRightWidth: 0 },
                          itemsPorPagina === cantidad && styles.comboboxOptionActiva
                        ]}
                        onPress={() => cambiarItemsPorPagina(cantidad)}
                      >
                        <Text
                          style={[
                            styles.comboboxOptionText,
                            itemsPorPagina === cantidad && styles.comboboxOptionTextActiva
                          ]}
                        >
                          {cantidad}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modal Agregar Producto */}
      <AddProductoModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSuccess={handleProductoAgregado}
      />

      {/* Modal Fecha Personalizada */}
      <FechaPersonalizadaModal
        visible={fechaModalVisible}
        onClose={() => setFechaModalVisible(false)}
        onAplicar={(fechaInicio, fechaFin) => aplicarFiltro('personalizado', fechaInicio, fechaFin)}
      />

      {/* Modal Detalle Producto */}
      <Modal
        visible={detalleModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDetalleModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detalleModalContainer}>
            <View style={styles.detalleModalHeader}>
              <Text style={styles.detalleModalTitle}>Detalle del Producto</Text>
              <TouchableOpacity onPress={() => setDetalleModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {productoSeleccionado && (
              <View style={styles.detalleModalContent}>
                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Marca:</Text>
                  <Text style={styles.detalleValue}>{productoSeleccionado.nombre}</Text>
                </View>

                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Descripción:</Text>
                  <Text style={styles.detalleValue}>
                    {productoSeleccionado.descripcion || 'Sin descripción'}
                  </Text>
                </View>

                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Tipo:</Text>
                  <View style={styles.detalleBadgeContainer}>
                    <View style={[
                      styles.badge, 
                      productoSeleccionado.tipo === 'BALON_GAS' ? styles.badgeGas : styles.badgeAgua
                    ]}>
                      <Ionicons 
                        name={productoSeleccionado.tipo === 'BALON_GAS' ? 'flame' : 'water'} 
                        size={14} 
                        color={productoSeleccionado.tipo === 'BALON_GAS' ? '#EF4444' : '#3B82F6'} 
                      />
                      <Text style={styles.badgeText}>
                        {productoSeleccionado.tipo === 'BALON_GAS' ? 'Balón de Gas' : 'Bidón de Agua'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Estado:</Text>
                  <View style={styles.detalleBadgeContainer}>
                    <View style={[
                      styles.badge, 
                      productoSeleccionado.estado === 'CARGA' ? styles.badgeCarga : styles.badgeVacio
                    ]}>
                      <Ionicons 
                        name={productoSeleccionado.estado === 'CARGA' ? 'checkmark-circle' : 'close-circle'} 
                        size={14} 
                        color={productoSeleccionado.estado === 'CARGA' ? '#10B981' : '#EF4444'} 
                      />
                      <Text style={styles.badgeText}>
                        {productoSeleccionado.estado === 'CARGA' ? 'Carga' : 'Vacío'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Cantidad en Stock:</Text>
                  <Text style={[styles.detalleValue, styles.detalleValueDestacado]}>
                    {productoSeleccionado.stockActual} unidades
                  </Text>
                </View>

                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Precio:</Text>
                  <Text style={[styles.detalleValue, styles.detallePrecio]}>
                    S/ {productoSeleccionado.precio.toFixed(2)}
                  </Text>
                </View>

                {productoSeleccionado.fechaIngreso && (
                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Fecha de Ingreso:</Text>
                    <Text style={styles.detalleValue}>
                      {new Date(productoSeleccionado.fechaIngreso).toLocaleDateString('es-PE')}
                    </Text>
                  </View>
                )}
              </View>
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

      {/* Toast de éxito */}
      {showSuccessToast && (
        <Animated.View style={[styles.successToast, { transform: [{ translateY: slideAnim }] }]}>
          <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
          <Text style={styles.successToastText}>Producto agregado correctamente</Text>
        </Animated.View>
      )}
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
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  addButton: {
    padding: 4,
  },
  filtrosContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  filtroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginRight: 3,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filtroButtonActivo: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  filtroButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#315762',
  },
  filtroButtonTextActivo: {
    color: '#FFFFFF',
  },
  section: {
    marginTop: 16,
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeader: {
    backgroundColor: '#315762',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
  tableContainer: {
    padding: 16,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#E5E7EB',
    marginBottom: 8,
  },
  headerCell: {
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
    paddingRight: 12,
    marginRight: 12,
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  cellWithBorder: {
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
    paddingRight: 12,
    marginRight: 12,
  },
  productoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  productoNombreCell: {
    flex: 2,
  },
  productoNombre: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  productoTipoCell: {
    flex: 1.5,
  },
  tipoText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
  productoCantidadCell: {
    flex: 1,
    alignItems: 'center',
  },
  cantidadText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#315762',
  },
  resumenIntegrado: {
    backgroundColor: '#FEFCE8',
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 2,
    borderTopColor: '#E5E7EB',
  },
  resumenIconLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resumenTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
  },
  resumenTotalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#315762',
  },
  resumenTotalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#315762',
  },
  paginacion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 16,
  },
  paginacionButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginacionButtonDisabled: {
    backgroundColor: '#F9FAFB',
  },
  paginacionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filtrosDetallados: {
    padding: 16,
    gap: 12,
    backgroundColor: '#F9FAFB',
  },
  busquedaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  busquedaInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
    color: '#111827',
  },
  filtrosInline: {
    gap: 12,
  },
  filtroGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filtroLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    minWidth: 50,
  },
  filtroChipsContainer: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap',
  },
  chipPequeno: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipPequenoActivo: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  chipPequenoText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  chipPequenoTextActivo: {
    color: '#FFFFFF',
  },
  tablaDetalladaContainer: {
    padding: 16,
    marginBottom: 10,
  },
  tablaDetalladaHeader: {
    flexDirection: 'row',
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#E5E7EB',
    marginBottom: 8,
  },
  tablaDetalladaHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  tablaDetalladaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  tablaDetalladaCellText: {
    fontSize: 14,
    color: '#111827',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  badgeGas: {
    backgroundColor: '#FEE2E2',
  },
  badgeAgua: {
    backgroundColor: '#DBEAFE',
  },
  badgeCarga: {
    backgroundColor: '#D1FAE5',
  },
  badgeVacio: {
    backgroundColor: '#FEE2E2',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  paginacionDetalladaWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  itemsPorPaginaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemsPorPaginaLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  selectorCombobox: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    overflow: 'hidden',
  },
  comboboxOption: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
  },
  comboboxOptionActiva: {
    backgroundColor: '#315762',
  },
  comboboxOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  comboboxOptionTextActiva: {
    color: '#FFFFFF',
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
    maxWidth: 400,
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
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  detalleModalContent: {
    padding: 20,
  },
  detalleRow: {
    marginBottom: 16,
  },
  detalleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 4,
  },
  detalleValue: {
    fontSize: 15,
    color: '#111827',
  },
  detalleValueDestacado: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#315762',
  },
  detallePrecio: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10B981',
  },
  detalleBadgeContainer: {
    flexDirection: 'row',
    marginTop: 4,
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
  successToast: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    backgroundColor: '#10B981',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 9999,
  },
  successToastText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});

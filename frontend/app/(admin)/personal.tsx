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
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import { useFocusEffect } from 'expo-router';

interface Cliente {
  id: number;
  dni: string;
  nombreCompleto: string;
  telefono: string;
  fechaRegistro: string;
  totalCompras: number;
  activo: boolean;
}

interface ClienteCredito {
  id: number;
  nombre: string;
  telefono: string;
  activo: boolean;
  fechaRegistro: string;
}

// Interfaz unificada para mostrar ambos tipos
interface ClienteDisplay {
  id: number;
  dni: string;
  nombreCompleto: string;
  telefono: string;
  fechaRegistro: string;
  totalCompras?: number;
  activo: boolean;
  tipo: 'NORMAL' | 'CREDITO';
}

interface Empleado {
  id: number;
  dni: string;
  nombreCompleto: string;
  telefono: string;
  sueldo: number;
  activo: boolean;
}

type TabType = 'clientes' | 'empleados';

export default function PersonalScreen() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('clientes');
  const [clientes, setClientes] = useState<ClienteDisplay[]>([]);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dataLoaded, setDataLoaded] = useState({ clientes: false, empleados: false });
  
  // Modales
  const [modalEstadoVisible, setModalEstadoVisible] = useState(false);
  const [itemSeleccionado, setItemSeleccionado] = useState<any>(null);
  const [modalSueldoVisible, setModalSueldoVisible] = useState(false);
  const [nuevoSueldo, setNuevoSueldo] = useState('');
  
  // Modal de éxito
  const [modalExitoVisible, setModalExitoVisible] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('');
  
  // Menú desplegable de 3 puntos
  const [menuAbiertoId, setMenuAbiertoId] = useState<number | null>(null);
  
  // Modales de nuevo cliente/empleado
  const [modalNuevoClienteVisible, setModalNuevoClienteVisible] = useState(false);
  const [modalNuevoEmpleadoVisible, setModalNuevoEmpleadoVisible] = useState(false);
  
  // Formulario nuevo cliente
  const [tipoClienteNuevo, setTipoClienteNuevo] = useState<'NORMAL' | 'CREDITO'>('NORMAL');
  const [clienteDni, setClienteDni] = useState('');
  const [clienteNombres, setClienteNombres] = useState('');
  const [clienteApellidoPaterno, setClienteApellidoPaterno] = useState('');
  const [clienteApellidoMaterno, setClienteApellidoMaterno] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  
  // Formulario cliente a crédito
  const [clienteCreditoNombre, setClienteCreditoNombre] = useState('');
  const [clienteCreditoTelefono, setClienteCreditoTelefono] = useState('+51');
  
  // Formulario nuevo empleado
  const [empleadoDni, setEmpleadoDni] = useState('');
  const [empleadoNombres, setEmpleadoNombres] = useState('');
  const [empleadoApellidoPaterno, setEmpleadoApellidoPaterno] = useState('');
  const [empleadoApellidoMaterno, setEmpleadoApellidoMaterno] = useState('');
  const [empleadoTelefono, setEmpleadoTelefono] = useState('');
  const [empleadoSueldo, setEmpleadoSueldo] = useState('');
  const [guardando, setGuardando] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      // Cargar clientes al entrar por primera vez
      if (!dataLoaded.clientes) {
        cargarClientes();
      }
    }, [])
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.length >= 2) {
        buscarDatos();
      } else if (searchQuery.length === 0) {
        // CORREGIDO: Siempre recargar cuando el buscador está vacío
        cargarDatos();
      }
    }, 300); // Debounce de 300ms

    return () => clearTimeout(timer);
  }, [searchQuery, activeTab]);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      if (activeTab === 'clientes') {
        await cargarClientes();
      } else {
        await cargarEmpleados();
      }
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  const buscarDatos = async () => {
    try {
      if (activeTab === 'clientes') {
        await buscarClientes(searchQuery);
      } else {
        await buscarEmpleados(searchQuery);
      }
    } catch (error) {
      console.error('Error al buscar:', error);
    }
  };

  const cargarClientes = async () => {
    setLoading(true);
    try {
      // Cargar clientes normales
      const responseNormales = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      // Cargar clientes a crédito
      const responseCredito = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (responseNormales.ok && responseCredito.ok) {
        const dataNormales: Cliente[] = await responseNormales.json();
        const dataCredito: ClienteCredito[] = await responseCredito.json();
        
        // Adaptar clientes normales al formato Display
        const clientesNormales: ClienteDisplay[] = dataNormales.map(c => ({
          id: c.id,
          dni: c.dni,
          nombreCompleto: c.nombreCompleto,
          telefono: c.telefono,
          fechaRegistro: c.fechaRegistro,
          totalCompras: c.totalCompras,
          activo: c.activo,
          tipo: 'NORMAL' as const,
        }));
        
        // Adaptar clientes a crédito al formato Display
        const clientesCredito: ClienteDisplay[] = dataCredito.map(c => ({
          id: c.id,
          dni: 'N/A',
          nombreCompleto: c.nombre,
          telefono: c.telefono,
          fechaRegistro: c.fechaRegistro,
          totalCompras: 0,
          activo: c.activo,
          tipo: 'CREDITO' as const,
        }));
        
        // Combinar y ordenar por fecha más reciente
        const todosClientes = [...clientesNormales, ...clientesCredito];
        const sortedData = todosClientes.sort((a, b) => {
          const fechaA = a.fechaRegistro ? new Date(a.fechaRegistro).getTime() : 0;
          const fechaB = b.fechaRegistro ? new Date(b.fechaRegistro).getTime() : 0;
          return fechaB - fechaA;
        });
        
        setClientes(sortedData);
        setDataLoaded(prev => ({ ...prev, clientes: true }));
      } else {
        Alert.alert('Error', 'No se pudieron cargar los clientes');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const cargarEmpleados = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setEmpleados(data);
        setDataLoaded(prev => ({ ...prev, empleados: true }));
      } else {
        Alert.alert('Error', 'No se pudieron cargar los empleados');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const buscarClientes = async (term: string) => {
    setLoading(true);
    try {
      // Buscar en clientes normales
      const responseNormales = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.CLIENTES_BUSCAR}?term=${encodeURIComponent(term)}`,
        {
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      // Buscar en clientes a crédito
      const responseCredito = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO_BUSCAR}?term=${encodeURIComponent(term)}`,
        {
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (responseNormales.ok && responseCredito.ok) {
        const dataNormales: Cliente[] = await responseNormales.json();
        const dataCredito: ClienteCredito[] = await responseCredito.json();
        
        // Adaptar clientes normales
        const clientesNormales: ClienteDisplay[] = dataNormales.map(c => ({
          id: c.id,
          dni: c.dni,
          nombreCompleto: c.nombreCompleto,
          telefono: c.telefono,
          fechaRegistro: c.fechaRegistro,
          totalCompras: c.totalCompras,
          activo: c.activo,
          tipo: 'NORMAL' as const,
        }));
        
        // Adaptar clientes a crédito
        const clientesCredito: ClienteDisplay[] = dataCredito.map(c => ({
          id: c.id,
          dni: 'N/A',
          nombreCompleto: c.nombre,
          telefono: c.telefono,
          fechaRegistro: c.fechaRegistro,
          totalCompras: 0,
          activo: c.activo,
          tipo: 'CREDITO' as const,
        }));
        
        // Combinar y ordenar
        const todosClientes = [...clientesNormales, ...clientesCredito];
        const sortedData = todosClientes.sort((a, b) => {
          const fechaA = a.fechaRegistro ? new Date(a.fechaRegistro).getTime() : 0;
          const fechaB = b.fechaRegistro ? new Date(b.fechaRegistro).getTime() : 0;
          return fechaB - fechaA;
        });
        
        setClientes(sortedData);
      }
    } catch (error) {
      console.error('Error al buscar clientes:', error);
    } finally {
      setLoading(false);
    }
  };

  const buscarEmpleados = async (term: string) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_BUSCAR}?term=${encodeURIComponent(term)}`,
        {
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setEmpleados(data);
      }
    } catch (error) {
      console.error('Error al buscar empleados:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setSearchQuery('');
    setMenuAbiertoId(null);
    await cargarDatos();
    setRefreshing(false);
  };

  const abrirModalEstado = (item: any) => {
    setItemSeleccionado(item);
    setModalEstadoVisible(true);
  };

  const cambiarEstado = async () => {
    if (!itemSeleccionado) return;

    try {
      let endpoint = '';
      
      if (activeTab === 'clientes') {
        // Verificar si es cliente normal o a crédito
        if (itemSeleccionado.tipo === 'CREDITO') {
          endpoint = `${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO_ESTADO}/${itemSeleccionado.id}/estado`;
        } else {
          endpoint = `${API_BASE_URL}${API_ENDPOINTS.CLIENTES_ESTADO}/${itemSeleccionado.id}/estado`;
        }
      } else {
        endpoint = `${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_ESTADO}/${itemSeleccionado.id}/estado`;
      }

      const response = await fetch(
        `${endpoint}?activo=${!itemSeleccionado.activo}`,
        {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.ok) {
        setModalEstadoVisible(false);
        setItemSeleccionado(null);
        await cargarDatos();
        
        // Mostrar modal de éxito
        setMensajeExito(
          itemSeleccionado.activo 
            ? `${itemSeleccionado.nombreCompleto} ha sido desactivado correctamente`
            : `${itemSeleccionado.nombreCompleto} ha sido activado correctamente`
        );
        setModalExitoVisible(true);
        
        // Cerrar automáticamente después de 2 segundos
        setTimeout(() => {
          setModalExitoVisible(false);
        }, 2000);
      } else {
        Alert.alert('Error', 'No se pudo cambiar el estado');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    }
  };

  const abrirModalSueldo = (empleado: Empleado) => {
    setItemSeleccionado(empleado);
    setNuevoSueldo(empleado.sueldo.toString());
    setModalSueldoVisible(true);
  };

  const cambiarSueldo = async () => {
    if (!itemSeleccionado || !nuevoSueldo) return;

    const sueldo = parseFloat(nuevoSueldo);
    if (isNaN(sueldo) || sueldo <= 0) {
      Alert.alert('Error', 'Ingresa un sueldo válido mayor a 0');
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_SUELDO}/${itemSeleccionado.id}/sueldo?sueldo=${sueldo}`,
        {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.ok) {
        setModalSueldoVisible(false);
        setItemSeleccionado(null);
        setNuevoSueldo('');
        await cargarDatos();
        
        // Mostrar modal de éxito
        setMensajeExito(`Sueldo actualizado a S/ ${sueldo.toFixed(2)} correctamente`);
        setModalExitoVisible(true);
        
        // Cerrar automáticamente después de 2 segundos
        setTimeout(() => {
          setModalExitoVisible(false);
        }, 2000);
      } else {
        Alert.alert('Error', 'No se pudo actualizar el sueldo');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    }
  };

  const limpiarFormularioCliente = () => {
    setTipoClienteNuevo('NORMAL');
    setClienteDni('');
    setClienteNombres('');
    setClienteApellidoPaterno('');
    setClienteApellidoMaterno('');
    setClienteTelefono('');
    setClienteCreditoNombre('');
    setClienteCreditoTelefono('+51');
  };

  const limpiarFormularioEmpleado = () => {
    setEmpleadoDni('');
    setEmpleadoNombres('');
    setEmpleadoApellidoPaterno('');
    setEmpleadoApellidoMaterno('');
    setEmpleadoTelefono('');
    setEmpleadoSueldo('');
  };

  const crearCliente = async () => {
    // Validaciones para cliente a crédito
    if (tipoClienteNuevo === 'CREDITO') {
      if (!clienteCreditoNombre.trim()) {
        Alert.alert('Error', 'El nombre es obligatorio');
        return;
      }

      const telefonoRegex = /^\+51\d{9}$/;
      if (!telefonoRegex.test(clienteCreditoTelefono)) {
        Alert.alert('Error', 'Teléfono debe ser: +51 seguido de 9 dígitos');
        return;
      }

      setGuardando(true);
      try {
        const clienteCreditoData = {
          nombre: clienteCreditoNombre.trim(),
          telefono: clienteCreditoTelefono.trim(),
        };

        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(clienteCreditoData),
        });

        if (response.ok) {
          setModalNuevoClienteVisible(false);
          limpiarFormularioCliente();
          await cargarClientes(); // Recargar clientes (normales + crédito)
          
          setMensajeExito('Cliente a crédito registrado correctamente');
          setModalExitoVisible(true);
          
          setTimeout(() => {
            setModalExitoVisible(false);
          }, 2000);
        } else {
          const error = await response.json();
          Alert.alert('Error', error.message || 'No se pudo registrar el cliente a crédito');
        }
      } catch (error) {
        Alert.alert('Error', 'No se pudo conectar con el servidor');
      } finally {
        setGuardando(false);
      }
      return;
    }

    // Validaciones para cliente normal
    if (!clienteDni || !clienteNombres || !clienteApellidoPaterno) {
      Alert.alert('Error', 'DNI, nombres y apellido paterno son obligatorios');
      return;
    }

    if (clienteDni.length !== 8) {
      Alert.alert('Error', 'El DNI debe tener 8 dígitos');
      return;
    }

    if (clienteTelefono && clienteTelefono.length !== 9) {
      Alert.alert('Error', 'El teléfono debe tener 9 dígitos');
      return;
    }

    setGuardando(true);
    try {
      const clienteData = {
        dni: clienteDni,
        nombres: clienteNombres,
        apellidoPaterno: clienteApellidoPaterno,
        apellidoMaterno: clienteApellidoMaterno || null,
        telefono: clienteTelefono || null,
      };

      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(clienteData),
      });

      if (response.ok) {
        setModalNuevoClienteVisible(false);
        limpiarFormularioCliente();
        await cargarClientes();
        
        // Mostrar modal de éxito
        setMensajeExito('Cliente registrado correctamente');
        setModalExitoVisible(true);
        
        setTimeout(() => {
          setModalExitoVisible(false);
        }, 2000);
      } else {
        const error = await response.json();
        Alert.alert('Error', error.message || 'No se pudo registrar el cliente');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setGuardando(false);
    }
  };

  const crearEmpleado = async () => {
    // Validaciones
    if (!empleadoDni || !empleadoNombres || !empleadoApellidoPaterno || !empleadoSueldo) {
      Alert.alert('Error', 'DNI, nombres, apellido paterno y sueldo son obligatorios');
      return;
    }

    if (empleadoDni.length !== 8) {
      Alert.alert('Error', 'El DNI debe tener 8 dígitos');
      return;
    }

    if (empleadoTelefono && empleadoTelefono.length !== 9) {
      Alert.alert('Error', 'El teléfono debe tener 9 dígitos');
      return;
    }

    const sueldo = parseFloat(empleadoSueldo);
    if (isNaN(sueldo) || sueldo <= 0) {
      Alert.alert('Error', 'Ingresa un sueldo válido mayor a 0');
      return;
    }

    setGuardando(true);
    try {
      const empleadoData = {
        dni: empleadoDni,
        nombres: empleadoNombres,
        apellidoPaterno: empleadoApellidoPaterno,
        apellidoMaterno: empleadoApellidoMaterno || null,
        telefono: empleadoTelefono || null,
        sueldo: sueldo,
      };

      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(empleadoData),
      });

      if (response.ok) {
        setModalNuevoEmpleadoVisible(false);
        limpiarFormularioEmpleado();
        await cargarEmpleados();
        
        // Mostrar modal de éxito
        setMensajeExito('Empleado registrado correctamente');
        setModalExitoVisible(true);
        
        setTimeout(() => {
          setModalExitoVisible(false);
        }, 2000);
      } else {
        const error = await response.json();
        Alert.alert('Error', error.message || 'No se pudo registrar el empleado');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setGuardando(false);
    }
  };

  const renderClienteItem = ({ item }: { item: ClienteDisplay }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.cardTitle}>{item.nombreCompleto}</Text>
          <Text style={styles.cardSubtitle}>DNI: {item.dni}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {/* Badge tipo de cliente */}
          {item.tipo === 'CREDITO' && (
            <View style={[styles.badge, { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.badgeText, { color: '#92400E' }]}>
                Crédito
              </Text>
            </View>
          )}
          {/* Badge activo/inactivo */}
          <View style={[styles.badge, { backgroundColor: item.activo ? '#DEF7EC' : '#FEE2E2' }]}>
            <Text style={[styles.badgeText, { color: item.activo ? '#03543F' : '#991B1B' }]}>
              {item.activo ? 'Activo' : 'Inactivo'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setMenuAbiertoId(menuAbiertoId === item.id ? null : item.id)}
          >
            <Ionicons name="ellipsis-vertical" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </View>
      
      <View style={styles.cardBody}>
        {item.telefono && (
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.telefono}</Text>
          </View>
        )}
        
        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>
            Registro: {new Date(item.fechaRegistro).toLocaleDateString('es-ES')}
          </Text>
        </View>
        
        {/* Solo mostrar total compras para clientes normales */}
        {item.tipo === 'NORMAL' && (
          <View style={styles.infoRow}>
            <Ionicons name="cash-outline" size={16} color="#6B7280" />
            <Text style={styles.infoText}>Total compras: S/ {item.totalCompras?.toFixed(2) || '0.00'}</Text>
          </View>
        )}
      </View>

      {/* Menú desplegable */}
      {menuAbiertoId === item.id && (
        <View style={styles.menuDropdown}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setMenuAbiertoId(null);
              abrirModalEstado(item);
            }}
          >
            <Ionicons
              name={item.activo ? 'close-circle-outline' : 'checkmark-circle-outline'}
              size={20}
              color={item.activo ? '#DC2626' : '#059669'}
            />
            <Text style={[styles.menuItemText, { color: item.activo ? '#DC2626' : '#059669' }]}>
              {item.activo ? 'Desactivar' : 'Activar'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderEmpleadoItem = ({ item }: { item: Empleado }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.cardTitle}>{item.nombreCompleto}</Text>
          <Text style={styles.cardSubtitle}>DNI: {item.dni}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={[styles.badge, { backgroundColor: item.activo ? '#DEF7EC' : '#FEE2E2' }]}>
            <Text style={[styles.badgeText, { color: item.activo ? '#03543F' : '#991B1B' }]}>
              {item.activo ? 'Activo' : 'Inactivo'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setMenuAbiertoId(menuAbiertoId === item.id ? null : item.id)}
          >
            <Ionicons name="ellipsis-vertical" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </View>
      
      <View style={styles.cardBody}>
        {item.telefono && (
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.telefono}</Text>
          </View>
        )}
        
        <View style={styles.infoRow}>
          <Ionicons name="wallet-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>Sueldo: S/ {item.sueldo.toFixed(2)}</Text>
        </View>
      </View>

      {/* Menú desplegable */}
      {menuAbiertoId === item.id && (
        <View style={styles.menuDropdown}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setMenuAbiertoId(null);
              abrirModalSueldo(item);
            }}
          >
            <Ionicons name="create-outline" size={20} color="#2563EB" />
            <Text style={[styles.menuItemText, { color: '#2563EB' }]}>
              Cambiar Sueldo
            </Text>
          </TouchableOpacity>
          
          <View style={styles.menuDivider} />
          
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setMenuAbiertoId(null);
              abrirModalEstado(item);
            }}
          >
            <Ionicons
              name={item.activo ? 'close-circle-outline' : 'checkmark-circle-outline'}
              size={20}
              color={item.activo ? '#DC2626' : '#059669'}
            />
            <Text style={[styles.menuItemText, { color: item.activo ? '#DC2626' : '#059669' }]}>
              {item.activo ? 'Desactivar' : 'Activar'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'clientes' && styles.tabActive]}
          onPress={() => {
            if (activeTab !== 'clientes') {
              setActiveTab('clientes');
              setSearchQuery('');
              setMenuAbiertoId(null);
            }
          }}
        >
          <Ionicons
            name="person-outline"
            size={20}
            color={activeTab === 'clientes' ? '#315762' : '#9CA3AF'}
          />
          <Text style={[styles.tabText, activeTab === 'clientes' && styles.tabTextActive]}>
            Clientes
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'empleados' && styles.tabActive]}
          onPress={() => {
            if (activeTab !== 'empleados') {
              setActiveTab('empleados');
              setSearchQuery('');
              setMenuAbiertoId(null);
              // Cargar empleados si no se han cargado
              if (!dataLoaded.empleados) {
                cargarEmpleados();
              }
            }
          }}
        >
          <Ionicons
            name="briefcase-outline"
            size={20}
            color={activeTab === 'empleados' ? '#315762' : '#9CA3AF'}
          />
          <Text style={[styles.tabText, activeTab === 'empleados' && styles.tabTextActive]}>
            Empleados
          </Text>
        </TouchableOpacity>
      </View>

      {/* Barra de búsqueda */}
      <View style={styles.searchContainerRow}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nombre, apellido o DNI"
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setMenuAbiertoId(null);
            }}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
        
        {/* Botón agregar */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            if (activeTab === 'clientes') {
              setModalNuevoClienteVisible(true);
            } else {
              setModalNuevoEmpleadoVisible(true);
            }
          }}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Contenido */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#315762" />
        </View>
      ) : (
        <>
          {activeTab === 'clientes' ? (
            <FlatList
              data={clientes}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderClienteItem}
              contentContainerStyle={styles.listContent}
              onScrollBeginDrag={() => setMenuAbiertoId(null)}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={['#315762']}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="person-outline" size={64} color="#D1D5DB" />
                  <Text style={styles.emptyText}>
                    {searchQuery ? 'No se encontraron clientes' : 'No hay clientes registrados'}
                  </Text>
                </View>
              }
            />
          ) : (
            <FlatList
              data={empleados}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderEmpleadoItem}
              contentContainerStyle={styles.listContent}
              onScrollBeginDrag={() => setMenuAbiertoId(null)}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={['#315762']}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="briefcase-outline" size={64} color="#D1D5DB" />
                  <Text style={styles.emptyText}>
                    {searchQuery ? 'No se encontraron empleados' : 'No hay empleados registrados'}
                  </Text>
                </View>
              }
            />
          )}
        </>
      )}

      {/* Modal Cambiar Estado */}
      <Modal
        visible={modalEstadoVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalEstadoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>¿Estás seguro?</Text>
            <Text style={styles.modalMessage}>
              ¿Deseas {itemSeleccionado?.activo ? 'desactivar' : 'activar'} a{' '}
              {itemSeleccionado?.nombreCompleto}?
            </Text>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setModalEstadoVisible(false);
                  setItemSeleccionado(null);
                }}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={cambiarEstado}
              >
                <Text style={styles.modalButtonConfirmText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Cambiar Sueldo */}
      <Modal
        visible={modalSueldoVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalSueldoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cambiar Sueldo</Text>
            <Text style={styles.modalMessage}>
              Empleado: {itemSeleccionado?.nombreCompleto}
            </Text>
            <Text style={styles.modalSubMessage}>
              Sueldo actual: S/ {itemSeleccionado?.sueldo?.toFixed(2)}
            </Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Nuevo Sueldo (S/)</Text>
              <TextInput
                style={styles.modalInput}
                value={nuevoSueldo}
                onChangeText={(text) => setNuevoSueldo(text.replace(/[^0-9.]/g, ''))}
                placeholder="0.00"
                keyboardType="decimal-pad"
                placeholderTextColor="#9CA3AF"
              />
            </View>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setModalSueldoVisible(false);
                  setItemSeleccionado(null);
                  setNuevoSueldo('');
                }}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={cambiarSueldo}
              >
                <Text style={styles.modalButtonConfirmText}>Aceptar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Éxito */}
      <Modal
        visible={modalExitoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalExitoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentExito}>
            <Ionicons name="checkmark-circle" size={80} color="#10B981" />
            <Text style={styles.modalExitoTitle}>¡Operación Exitosa!</Text>
            <Text style={styles.modalExitoMessage}>{mensajeExito}</Text>
          </View>
        </View>
      </Modal>

      {/* Modal Nuevo Cliente */}
      <Modal
        visible={modalNuevoClienteVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setModalNuevoClienteVisible(false);
          limpiarFormularioCliente();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalFormContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalFormTitle}>Nuevo Cliente</Text>
              <TouchableOpacity
                onPress={() => {
                  setModalNuevoClienteVisible(false);
                  limpiarFormularioCliente();
                }}
              >
                <Ionicons name="close" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Toggle Tipo de Cliente */}
            <View style={styles.tipoClienteContainer}>
              <Text style={styles.tipoClienteLabel}>Tipo de Cliente:</Text>
              <View style={styles.tipoClienteButtons}>
                <TouchableOpacity
                  style={[
                    styles.tipoClienteButton,
                    tipoClienteNuevo === 'NORMAL' && styles.tipoClienteButtonActive
                  ]}
                  onPress={() => setTipoClienteNuevo('NORMAL')}
                  disabled={guardando}
                >
                  <Ionicons 
                    name="person-outline" 
                    size={18} 
                    color={tipoClienteNuevo === 'NORMAL' ? '#fff' : '#315762'} 
                  />
                  <Text style={[
                    styles.tipoClienteButtonText,
                    tipoClienteNuevo === 'NORMAL' && styles.tipoClienteButtonTextActive
                  ]}>
                    Normal
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tipoClienteButton,
                    tipoClienteNuevo === 'CREDITO' && styles.tipoClienteButtonActive
                  ]}
                  onPress={() => setTipoClienteNuevo('CREDITO')}
                  disabled={guardando}
                >
                  <Ionicons 
                    name="card-outline" 
                    size={18} 
                    color={tipoClienteNuevo === 'CREDITO' ? '#fff' : '#315762'} 
                  />
                  <Text style={[
                    styles.tipoClienteButtonText,
                    tipoClienteNuevo === 'CREDITO' && styles.tipoClienteButtonTextActive
                  ]}>
                    A Crédito
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Formulario Cliente Normal */}
            {tipoClienteNuevo === 'NORMAL' && (
              <View style={styles.formContainer}>
                <View style={styles.formRow}>
                  <View style={styles.formFieldHalf}>
                    <Text style={styles.formLabel}>DNI *</Text>
                    <TextInput
                      style={styles.formInput}
                      value={clienteDni}
                      onChangeText={(text) => setClienteDni(text.replace(/[^0-9]/g, ''))}
                      placeholder="8 dígitos"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      maxLength={8}
                      editable={!guardando}
                    />
                  </View>

                  <View style={styles.formFieldHalf}>
                    <Text style={styles.formLabel}>Nombres *</Text>
                    <TextInput
                      style={styles.formInput}
                      value={clienteNombres}
                      onChangeText={setClienteNombres}
                      placeholder="Nombres"
                      placeholderTextColor="#9CA3AF"
                      editable={!guardando}
                    />
                  </View>
                </View>

                <View style={styles.formRow}>
                  <View style={styles.formFieldHalf}>
                    <Text style={styles.formLabel}>Apellido Paterno *</Text>
                    <TextInput
                      style={styles.formInput}
                      value={clienteApellidoPaterno}
                      onChangeText={setClienteApellidoPaterno}
                      placeholder="Apellido paterno"
                      placeholderTextColor="#9CA3AF"
                      editable={!guardando}
                    />
                  </View>

                  <View style={styles.formFieldHalf}>
                    <Text style={styles.formLabel}>Apellido Materno</Text>
                    <TextInput
                      style={styles.formInput}
                      value={clienteApellidoMaterno}
                      onChangeText={setClienteApellidoMaterno}
                      placeholder="(Opcional)"
                      placeholderTextColor="#9CA3AF"
                      editable={!guardando}
                    />
                  </View>
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>Teléfono (9 dígitos)</Text>
                  <TextInput
                    style={styles.formInput}
                    value={clienteTelefono}
                    onChangeText={(text) => setClienteTelefono(text.replace(/[^0-9]/g, ''))}
                    placeholder="(Opcional)"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="phone-pad"
                    maxLength={9}
                    editable={!guardando}
                  />
                </View>
              </View>
            )}

            {/* Formulario Cliente a Crédito */}
            {tipoClienteNuevo === 'CREDITO' && (
              <View style={styles.formContainer}>
                <View style={styles.formField}>
                  <Text style={styles.formLabel}>Nombre / Entidad *</Text>
                  <TextInput
                    style={styles.formInput}
                    value={clienteCreditoNombre}
                    onChangeText={setClienteCreditoNombre}
                    placeholder="Ej: Restaurante Bitel, Juan Pérez, etc."
                    placeholderTextColor="#9CA3AF"
                    editable={!guardando}
                  />
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>Teléfono (WhatsApp) *</Text>
                  <TextInput
                    style={styles.formInput}
                    value={clienteCreditoTelefono}
                    onChangeText={(text) => {
                      if (text.startsWith('+51')) {
                        const numeros = text.slice(3).replace(/[^0-9]/g, '');
                        setClienteCreditoTelefono('+51' + numeros);
                      } else if (text === '+5' || text === '+') {
                        setClienteCreditoTelefono('+51');
                      }
                    }}
                    placeholder="+51997207410"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="phone-pad"
                    maxLength={12}
                    editable={!guardando}
                  />
                  <Text style={styles.helpText}>Formato: +51 seguido de 9 dígitos</Text>
                </View>
              </View>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setModalNuevoClienteVisible(false);
                  limpiarFormularioCliente();
                }}
                disabled={guardando}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={crearCliente}
                disabled={guardando}
              >
                {guardando ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalButtonConfirmText}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Nuevo Empleado */}
      <Modal
        visible={modalNuevoEmpleadoVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setModalNuevoEmpleadoVisible(false);
          limpiarFormularioEmpleado();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalFormContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalFormTitle}>Nuevo Empleado</Text>
              <TouchableOpacity
                onPress={() => {
                  setModalNuevoEmpleadoVisible(false);
                  limpiarFormularioEmpleado();
                }}
              >
                <Ionicons name="close" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Formulario */}
            <View style={styles.formContainer}>
              <View style={styles.formRow}>
                <View style={styles.formFieldHalf}>
                  <Text style={styles.formLabel}>DNI *</Text>
                  <TextInput
                    style={styles.formInput}
                    value={empleadoDni}
                    onChangeText={(text) => setEmpleadoDni(text.replace(/[^0-9]/g, ''))}
                    placeholder="8 dígitos"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    maxLength={8}
                    editable={!guardando}
                  />
                </View>

                <View style={styles.formFieldHalf}>
                  <Text style={styles.formLabel}>Nombres *</Text>
                  <TextInput
                    style={styles.formInput}
                    value={empleadoNombres}
                    onChangeText={setEmpleadoNombres}
                    placeholder="Nombres"
                    placeholderTextColor="#9CA3AF"
                    editable={!guardando}
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={styles.formFieldHalf}>
                  <Text style={styles.formLabel}>Apellido Paterno *</Text>
                  <TextInput
                    style={styles.formInput}
                    value={empleadoApellidoPaterno}
                    onChangeText={setEmpleadoApellidoPaterno}
                    placeholder="Apellido paterno"
                    placeholderTextColor="#9CA3AF"
                    editable={!guardando}
                  />
                </View>

                <View style={styles.formFieldHalf}>
                  <Text style={styles.formLabel}>Apellido Materno</Text>
                  <TextInput
                    style={styles.formInput}
                    value={empleadoApellidoMaterno}
                    onChangeText={setEmpleadoApellidoMaterno}
                    placeholder="(Opcional)"
                    placeholderTextColor="#9CA3AF"
                    editable={!guardando}
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={styles.formFieldHalf}>
                  <Text style={styles.formLabel}>Teléfono (9 dígitos)</Text>
                  <TextInput
                    style={styles.formInput}
                    value={empleadoTelefono}
                    onChangeText={(text) => setEmpleadoTelefono(text.replace(/[^0-9]/g, ''))}
                    placeholder="(Opcional)"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="phone-pad"
                    maxLength={9}
                    editable={!guardando}
                  />
                </View>

                <View style={styles.formFieldHalf}>
                  <Text style={styles.formLabel}>Sueldo (S/) *</Text>
                  <TextInput
                    style={styles.formInput}
                    value={empleadoSueldo}
                    onChangeText={(text) => setEmpleadoSueldo(text.replace(/[^0-9.]/g, ''))}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="decimal-pad"
                    editable={!guardando}
                  />
                </View>
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setModalNuevoEmpleadoVisible(false);
                  limpiarFormularioEmpleado();
                }}
                disabled={guardando}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={crearEmpleado}
                disabled={guardando}
              >
                {guardando ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalButtonConfirmText}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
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
  searchContainerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginVertical: 12,
    gap: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  addButton: {
    backgroundColor: '#315762',
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardBody: {
    gap: 8,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#374151',
  },
  menuButton: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
  },
  menuDropdown: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  menuItemText: {
    fontSize: 15,
    fontWeight: '500',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    marginTop: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 16,
    color: '#374151',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubMessage: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#F3F4F6',
  },
  modalButtonCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  modalButtonConfirm: {
    backgroundColor: '#315762',
  },
  modalButtonConfirmText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Estilos para modal de éxito
  modalContentExito: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    maxWidth: 320,
    width: '85%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalExitoTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#10B981',
    marginTop: 16,
    marginBottom: 8,
  },
  modalExitoMessage: {
    fontSize: 16,
    color: '#374151',
    textAlign: 'center',
    lineHeight: 22,
  },
  // Estilos para modales de formulario
  modalFormContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    maxWidth: 500,
    width: '90%',
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalFormTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#315762',
  },
  formContainer: {
    marginBottom: 20,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  formField: {
    marginBottom: 16,
  },
  formFieldHalf: {
    flex: 1,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  formInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  tipoClienteContainer: {
    marginBottom: 20,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  tipoClienteLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  tipoClienteButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  tipoClienteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#315762',
    backgroundColor: '#FFFFFF',
  },
  tipoClienteButtonActive: {
    backgroundColor: '#315762',
  },
  tipoClienteButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#315762',
  },
  tipoClienteButtonTextActive: {
    color: '#FFFFFF',
  },
  helpText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
});


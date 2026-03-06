import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Switch,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  GgPhoneIcon,
  FaSolidUsersCogIcon,
  HealthiconsHealthWorkerFormIcon,
  MingcuteUserAdd2LineIcon,
  FluentCreditCardPerson20FilledIcon,
  MaterialSymbolsIdCardIcon,
} from '@/components/ui/custom-icons';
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

// Limpia nombres que contengan 'NA', '-' o 'null' (apellidos placeholder del backend)
const limpiarNombreDisplay = (nombre: string): string =>
  (nombre || '')
    .split(' ')
    .filter(p => p !== '-' && p.toLowerCase() !== 'na' && p.toLowerCase() !== 'null')
    .join(' ')
    .trim();

export default function PersonalScreen() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const esPC = width > 768;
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
  
  // Modal de éxito
  const [modalExitoVisible, setModalExitoVisible] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('');

  // Modal confirmación cambio estado cliente
  const [modalConfirmClienteVisible, setModalConfirmClienteVisible] = useState(false);
  const [clienteParaConfirmar, setClienteParaConfirmar] = useState<ClienteDisplay | null>(null);
  
  // Menú desplegable de 3 puntos
  const [menuAbiertoId, setMenuAbiertoId] = useState<number | null>(null);
  
  // Modales de nuevo cliente/empleado
  const [modalNuevoClienteVisible, setModalNuevoClienteVisible] = useState(false);
  const [modalNuevoEmpleadoVisible, setModalNuevoEmpleadoVisible] = useState(false);
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState(false);
  
  // Formulario nuevo cliente
  const [tipoClienteNuevo, setTipoClienteNuevo] = useState<'CONTADO' | 'CREDITO'>('CONTADO');
  const [clienteDni, setClienteDni] = useState('');
  const [clienteNombres, setClienteNombres] = useState('');
  const [clienteApellidoPaterno, setClienteApellidoPaterno] = useState('');
  const [clienteApellidoMaterno, setClienteApellidoMaterno] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteNombreCompleto, setClienteNombreCompleto] = useState('');

  // Filtros listado clientes
  const [filtroTipoCliente, setFiltroTipoCliente] = useState<'TODOS' | 'CONTADO' | 'CREDITO'>('TODOS');
  const [filtroEstadoCliente, setFiltroEstadoCliente] = useState<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('TODOS');

  // Paginación clientes
  const [currentPageClientes, setCurrentPageClientes] = useState(1);
  const CLIENTES_PAGE_SIZE = 10;
  
  // Formulario cliente a crédito
  const [clienteCreditoNombre, setClienteCreditoNombre] = useState('');
  const [clienteCreditoTelefono, setClienteCreditoTelefono] = useState('');
  
  // Formulario nuevo empleado
  const [empleadoNombreCompleto, setEmpleadoNombreCompleto] = useState('');
  const [empleadoDni, setEmpleadoDni] = useState('');
  const [empleadoTelefono, setEmpleadoTelefono] = useState('');
  const [empleadoSueldo, setEmpleadoSueldo] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Filtros y modal confirmación empleados
  const [filtroEstadoEmpleado, setFiltroEstadoEmpleado] = useState<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('TODOS');
  const [modalConfirmEmpleadoVisible, setModalConfirmEmpleadoVisible] = useState(false);
  const [empleadoParaConfirmar, setEmpleadoParaConfirmar] = useState<Empleado | null>(null);

  // Modal edición sueldo
  const [modalSueldoVisible, setModalSueldoVisible] = useState(false);
  const [nuevoSueldo, setNuevoSueldo] = useState('');
  const [empleadoParaSueldo, setEmpleadoParaSueldo] = useState<Empleado | null>(null);

  // Silent-fetch refs: evitan closure obsoleto de dataLoaded
  const hasClientesRef = useRef(false);
  // Cleanup ref: evita setState en componente que perdió foco
  const isActiveRef = useRef(true);

  useFocusEffect(
    React.useCallback(() => {
      isActiveRef.current = true;
      cargarClientes(hasClientesRef.current);
      return () => {
        isActiveRef.current = false;
      };
    }, [])  // [] correcto: sin estado como dep → sin bucle
  );

  // El filtrado se realiza en los memos — no se necesita llamada API por búsqueda
  useEffect(() => {
    setCurrentPageClientes(1);
  }, [searchQuery, filtroTipoCliente, filtroEstadoCliente]);

  // Clientes filtrados con búsqueda client-side (memo)
  const clientesFiltrados = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hayNumeros = q.length > 0 && /\d/.test(q);
    return clientes
      .filter(c => {
        const tipoInterno = filtroTipoCliente === 'CONTADO' ? 'NORMAL' : filtroTipoCliente;
        const matchTipo = filtroTipoCliente === 'TODOS' || c.tipo === tipoInterno;
        const matchEstado =
          filtroEstadoCliente === 'TODOS' ||
          (filtroEstadoCliente === 'ACTIVOS' ? c.activo : !c.activo);
        if (!q) return matchTipo && matchEstado;
        const nombre = limpiarNombreDisplay(c.nombreCompleto).toLowerCase();
        const tel = (c.telefono || '').toLowerCase();
        return matchTipo && matchEstado && (nombre.includes(q) || tel.includes(q));
      })
      .sort((a, b) => {
        if (hayNumeros) {
          return limpiarNombreDisplay(a.nombreCompleto)
            .localeCompare(limpiarNombreDisplay(b.nombreCompleto));
        }
        const fechaA = a.fechaRegistro ? new Date(a.fechaRegistro).getTime() : 0;
        const fechaB = b.fechaRegistro ? new Date(b.fechaRegistro).getTime() : 0;
        return fechaB - fechaA;
      });
  }, [clientes, filtroTipoCliente, filtroEstadoCliente, searchQuery]);

  const totalPagesClientes = Math.ceil(clientesFiltrados.length / CLIENTES_PAGE_SIZE);

  const clientesPaginados = useMemo(
    () => clientesFiltrados.slice(
      (currentPageClientes - 1) * CLIENTES_PAGE_SIZE,
      currentPageClientes * CLIENTES_PAGE_SIZE
    ),
    [clientesFiltrados, currentPageClientes]
  );

  // Detección de cliente duplicado en tiempo real
  const nombreDuplicado = useMemo(() => {
    if (!modalNuevoClienteVisible) return false;
    const nombre = tipoClienteNuevo === 'CREDITO' ? clienteCreditoNombre : clienteNombreCompleto;
    const trimmed = nombre.trim();
    if (!trimmed) return false;
    // Normaliza: sin espacios, sin guiones de relleno, sin 'na', minúsculas
    const norm = (s: string) =>
      (s || '')
        .split(' ')
        .filter(p => p !== '-' && p.toLowerCase() !== 'na')
        .join('')
        .toLowerCase();
    const normInput = norm(trimmed);
    return clientes.some(c => {
      if (c.tipo === 'CREDITO') {
        return norm(c.nombreCompleto) === normInput;
      }
      // Para NORMAL: normalizar nombreCompleto (que puede contener '-')
      return norm(c.nombreCompleto) === normInput;
    });
  }, [clienteNombreCompleto, clienteCreditoNombre, tipoClienteNuevo, clientes, modalNuevoClienteVisible]);

  // Habilitar botón Guardar cliente según tipo y campos
  const puedeGuardarCliente = useMemo(() => {
    if (!modalNuevoClienteVisible) return false;
    if (nombreDuplicado) return false;
    if (tipoClienteNuevo === 'CREDITO') {
      return clienteCreditoNombre.trim().length > 0 && clienteCreditoTelefono.length === 9;
    }
    // CONTADO: nombre obligatorio, teléfono opcional (si se escribe debe tener 9 dígitos)
    return (
      clienteNombreCompleto.trim().length > 0 &&
      (clienteTelefono === '' || clienteTelefono.length === 9)
    );
  }, [tipoClienteNuevo, clienteCreditoNombre, clienteCreditoTelefono, clienteNombreCompleto, clienteTelefono, nombreDuplicado, modalNuevoClienteVisible]);

  // Detección de empleado duplicado en tiempo real
  const empleadoNombreDuplicado = useMemo(() => {
    if (!modalNuevoEmpleadoVisible) return false;
    const trimmed = empleadoNombreCompleto.trim();
    if (!trimmed) return false;
    const norm = (s: string) =>
      limpiarNombreDisplay(s).toLowerCase().replace(/\s+/g, '');
    const normInput = norm(trimmed);
    return empleados.some(e => norm(e.nombreCompleto) === normInput);
  }, [empleadoNombreCompleto, empleados, modalNuevoEmpleadoVisible]);

  // Detección de DNI duplicado en tiempo real
  const empleadoDniDuplicado = useMemo(() => {
    if (!modalNuevoEmpleadoVisible) return false;
    const dni = empleadoDni.trim();
    if (!dni || dni.length !== 8) return false;
    return empleados.some(e => e.dni === dni);
  }, [empleadoDni, empleados, modalNuevoEmpleadoVisible]);

  // Empleados filtrados con búsqueda client-side (memo)
  const empleadosFiltrados = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hayNumeros = q.length > 0 && /\d/.test(q);
    return empleados
      .filter(e => {
        const matchEstado =
          filtroEstadoEmpleado === 'TODOS' ||
          (filtroEstadoEmpleado === 'ACTIVOS' ? e.activo : !e.activo);
        if (!q) return matchEstado;
        const nombre = limpiarNombreDisplay(e.nombreCompleto).toLowerCase();
        const tel = (e.telefono || '').toLowerCase();
        return matchEstado && (nombre.includes(q) || tel.includes(q));
      })
      .sort((a, b) => {
        if (hayNumeros) {
          return limpiarNombreDisplay(a.nombreCompleto)
            .localeCompare(limpiarNombreDisplay(b.nombreCompleto));
        }
        return 0;
      });
  }, [empleados, filtroEstadoEmpleado, searchQuery]);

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

  const cargarClientes = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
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
        
        if (!isActiveRef.current) return;
        setClientes(sortedData);
        setDataLoaded(prev => ({ ...prev, clientes: true }));
        hasClientesRef.current = true;
      } else {
        if (isActiveRef.current) Alert.alert('Error', 'No se pudieron cargar los clientes');
      }
    } catch (error) {
      if (isActiveRef.current) Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      if (isActiveRef.current) setLoading(false);
    }
  };

  const cargarEmpleados = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (!isActiveRef.current) return;
        setEmpleados(data);
        setDataLoaded(prev => ({ ...prev, empleados: true }));
      } else {
        if (isActiveRef.current) Alert.alert('Error', 'No se pudieron cargar los empleados');
      }
    } catch (error) {
      if (isActiveRef.current) Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      if (isActiveRef.current) setLoading(false);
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

  const toggleEstadoCliente = (item: ClienteDisplay) => {
    setClienteParaConfirmar(item);
    setModalConfirmClienteVisible(true);
  };

  const cerrarModalConfirm = () => {
    setModalConfirmClienteVisible(false);
    // Limpiar después de la animación de salida para evitar flash de ícono
    setTimeout(() => setClienteParaConfirmar(null), 300);
  };

  const ejecutarToggleEstadoCliente = async () => {
    if (!clienteParaConfirmar) return;
    const item = clienteParaConfirmar;
    cerrarModalConfirm();
    // Actualizar estado local
    setClientes(prev =>
      prev.map(c =>
        c.id === item.id && c.tipo === item.tipo ? { ...c, activo: !c.activo } : c
      )
    );
    try {
      const endpoint =
        item.tipo === 'CREDITO'
          ? `${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO_ESTADO}/${item.id}/estado`
          : `${API_BASE_URL}${API_ENDPOINTS.CLIENTES_ESTADO}/${item.id}/estado`;
      const response = await fetch(`${endpoint}?activo=${!item.activo}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });
      if (response.ok) {
        setMensajeExito(
          !item.activo
            ? `${limpiarNombreDisplay(item.nombreCompleto)} activado correctamente`
            : `${limpiarNombreDisplay(item.nombreCompleto)} desactivado correctamente`
        );
        setModalExitoVisible(true);
        setTimeout(() => setModalExitoVisible(false), 2000);
      } else {
        // Revertir
        setClientes(prev =>
          prev.map(c =>
            c.id === item.id && c.tipo === item.tipo ? { ...c, activo: item.activo } : c
          )
        );
        Alert.alert('Error', 'No se pudo cambiar el estado');
      }
    } catch {
      setClientes(prev =>
        prev.map(c =>
          c.id === item.id && c.tipo === item.tipo ? { ...c, activo: item.activo } : c
        )
      );
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    }
  };

  const toggleEstadoEmpleado = (item: Empleado) => {
    setEmpleadoParaConfirmar(item);
    setModalConfirmEmpleadoVisible(true);
  };

  const cerrarModalConfirmEmpleado = () => {
    setModalConfirmEmpleadoVisible(false);
    setTimeout(() => setEmpleadoParaConfirmar(null), 300);
  };

  const ejecutarToggleEstadoEmpleado = async () => {
    if (!empleadoParaConfirmar) return;
    const item = empleadoParaConfirmar;
    cerrarModalConfirmEmpleado();
    setEmpleados(prev => prev.map(e => e.id === item.id ? { ...e, activo: !e.activo } : e));
    try {
      const response = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_ESTADO}/${item.id}/estado?activo=${!item.activo}`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' },
        }
      );
      if (response.ok) {
        setMensajeExito(
          !item.activo
            ? `${limpiarNombreDisplay(item.nombreCompleto)} activado correctamente`
            : `${limpiarNombreDisplay(item.nombreCompleto)} desactivado correctamente`
        );
        setModalExitoVisible(true);
        setTimeout(() => setModalExitoVisible(false), 2000);
      } else {
        setEmpleados(prev => prev.map(e => e.id === item.id ? { ...e, activo: item.activo } : e));
        Alert.alert('Error', 'No se pudo cambiar el estado');
      }
    } catch {
      setEmpleados(prev => prev.map(e => e.id === item.id ? { ...e, activo: item.activo } : e));
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    }
  };

  const cambiarEstado = async () => {
    // Legacy — usado por modal generico únicamente
  };

  const abrirModalSueldo = (empleado: Empleado) => {
    setEmpleadoParaSueldo(empleado);
    setNuevoSueldo(empleado.sueldo.toString());
    setModalSueldoVisible(true);
  };

  const guardarSueldo = async () => {
    if (!empleadoParaSueldo) return;
    const sueldo = parseFloat(nuevoSueldo);
    if (isNaN(sueldo) || sueldo <= 0) {
      Alert.alert('Error', 'Ingresa un sueldo válido mayor a 0');
      return;
    }
    setModalSueldoVisible(false);
    // Actualizar optimistamente
    setEmpleados(prev =>
      prev.map(e => e.id === empleadoParaSueldo.id ? { ...e, sueldo } : e)
    );
    setEmpleadoParaSueldo(null);
    try {
      const response = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_SUELDO}/${empleadoParaSueldo.id}/sueldo?sueldo=${sueldo}`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' },
        }
      );
      if (response.ok) {
        setMensajeExito(`Sueldo actualizado a S/ ${sueldo.toFixed(2)} correctamente`);
        setModalExitoVisible(true);
        setTimeout(() => setModalExitoVisible(false), 2000);
      } else {
        // Revertir
        setEmpleados(prev =>
          prev.map(e => e.id === empleadoParaSueldo.id ? { ...e, sueldo: empleadoParaSueldo.sueldo } : e)
        );
        Alert.alert('Error', 'No se pudo actualizar el sueldo');
      }
    } catch {
      setEmpleados(prev =>
        prev.map(e => e.id === empleadoParaSueldo.id ? { ...e, sueldo: empleadoParaSueldo.sueldo } : e)
      );
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    }
  };

  const limpiarFormularioCliente = () => {
    setTipoClienteNuevo('CONTADO');
    setClienteDni('');
    setClienteNombres('');
    setClienteApellidoPaterno('');
    setClienteApellidoMaterno('');
    setClienteNombreCompleto('');
    setClienteTelefono('');
    setClienteCreditoNombre('');
    setClienteCreditoTelefono('');
  };

  const limpiarFormularioEmpleado = () => {
    setEmpleadoNombreCompleto('');
    setEmpleadoDni('');
    setEmpleadoTelefono('');
    setEmpleadoSueldo('');
  };

  const crearCliente = async () => {
    // Validaciones para cliente a crédito
    if (tipoClienteNuevo === 'CREDITO') {
      if (!clienteCreditoNombre.trim() || clienteCreditoTelefono.length !== 9) return;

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

    // Validaciones para cliente contado (solo nombre obligatorio)
    if (!clienteNombreCompleto.trim()) return;

    setGuardando(true);
    try {
      // Nombre completo en el campo 'nombres'; apellidos con 'NA' para cumplir validaciones backend
      const nombres = clienteNombreCompleto.trim();
      const apellidoPaterno = 'NA';
      const apellidoMaterno = 'NA';

      const clienteData = {
        dni: null,
        nombres,
        apellidoPaterno,
        apellidoMaterno,
        telefono: clienteTelefono || '000000000',  // comodín si vacío: el backend exige @NotBlank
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
    if (!empleadoNombreCompleto.trim()) {
      Alert.alert('Error', 'El nombre es obligatorio');
      return;
    }
    if (!empleadoDni || empleadoDni.length !== 8) {
      Alert.alert('Error', 'El DNI es obligatorio y debe tener 8 dígitos');
      return;
    }
    if (!empleadoSueldo) {
      Alert.alert('Error', 'El sueldo es obligatorio');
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
        nombres: empleadoNombreCompleto.trim(),
        apellidoPaterno: 'NA',
        apellidoMaterno: 'NA',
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

  const renderClienteItem = ({ item }: { item: ClienteDisplay }) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);

    return (
      <View style={[styles.card, !item.activo && styles.cardInactive]}>
        {/* Fila principal: dot + nombre + badge tipo + switch */}
        <View style={styles.cardRow}>
          <View style={[styles.statusDot, { backgroundColor: item.activo ? '#10B981' : '#EF4444' }]} />
          <Text style={[styles.cardTitle, { flex: 1 }, esPC && { fontSize: 16 }]} numberOfLines={1}>
            {nombreMostrar}
          </Text>
          {item.tipo === 'CREDITO' ? (
            <View style={[styles.badge, { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.badgeText, { color: '#92400E' }, esPC && { fontSize: 13 }]}>Crédito</Text>
            </View>
          ) : (
            <View style={[styles.badge, { backgroundColor: '#DBEAFE' }]}>
              <Text style={[styles.badgeText, { color: '#1E40AF' }, esPC && { fontSize: 13 }]}>Contado</Text>
            </View>
          )}
          <View style={{ position: 'relative' }}>
            <Switch
              value={item.activo}
              onValueChange={undefined}
              pointerEvents="none"
              trackColor={{ false: '#D1D5DB', true: '#6EE7B7' }}
              thumbColor={item.activo ? '#10B981' : '#9CA3AF'}
            />
            <TouchableOpacity
              onPress={() => toggleEstadoCliente(item)}
              activeOpacity={1}
              style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 1 }}
            />
          </View>
        </View>
        {/* Teléfono */}
        {item.telefono && (
          <View style={[styles.infoRow, { marginTop: 8 }]}>
            <GgPhoneIcon size={15} color="#9CA3AF" />
            <Text style={[styles.infoText, esPC && { fontSize: 14 }]}>{item.telefono}</Text>
          </View>
        )}
      </View>
    );
  };

  const renderEmpleadoItem = ({ item }: { item: Empleado }) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View style={[styles.card, !item.activo && styles.cardInactive]}>
        {/* Fila superior: dot + nombre + switch */}
        <View style={styles.cardRow}>
          <View style={[styles.statusDot, { backgroundColor: item.activo ? '#10B981' : '#EF4444' }]} />
          <Text style={[styles.cardTitle, { flex: 1 }, esPC && { fontSize: 16 }]} numberOfLines={1}>{nombreMostrar}</Text>
          <View style={{ position: 'relative' }}>
            <Switch
              value={item.activo}
              onValueChange={undefined}
              pointerEvents="none"
              trackColor={{ false: '#D1D5DB', true: '#6EE7B7' }}
              thumbColor={item.activo ? '#10B981' : '#9CA3AF'}
            />
            <TouchableOpacity
              onPress={() => toggleEstadoEmpleado(item)}
              activeOpacity={1}
              style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 1 }}
            />
          </View>
        </View>
        {/* Fila inferior: teléfono + DNI a la izq  |  sueldo interactivo a la der */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {item.telefono ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <GgPhoneIcon size={13} color="#9CA3AF" />
                <Text style={[{ fontSize: 13, color: '#6B7280' }, esPC && { fontSize: 14 }]}>{item.telefono}</Text>
              </View>
            ) : null}
            {item.telefono && item.dni ? (
              <Text style={{ fontSize: 12, color: '#D1D5DB' }}>|</Text>
            ) : null}
            {item.dni ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <MaterialSymbolsIdCardIcon size={13} color="#9CA3AF" />
                <Text style={[{ fontSize: 13, color: '#6B7280' }, esPC && { fontSize: 14 }]}>{item.dni}</Text>
              </View>
            ) : null}
            {!item.telefono && !item.dni ? (
              <Text style={[{ fontSize: 13, color: '#D1D5DB', fontStyle: 'italic' as const }, esPC && { fontSize: 14 }]}>Sin datos</Text>
            ) : null}
          </View>
          {/* Sueldo — editable si activo, plano si inactivo */}
          <TouchableOpacity
            onPress={() => abrirModalSueldo(item)}
            disabled={!item.activo}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            activeOpacity={0.6}
          >
            {item.activo ? (
              <View style={{ borderBottomWidth: 1, borderBottomColor: '#9CA3AF', borderStyle: 'dashed' }}>
                <Text style={[{ fontSize: 13, fontWeight: '700', color: '#315762' }, esPC && { fontSize: 14 }]}>
                  S/ {item.sueldo.toFixed(2)}
                </Text>
              </View>
            ) : (
              <Text style={[{ fontSize: 13, fontWeight: '700', color: '#9CA3AF' }, esPC && { fontSize: 14 }]}>
                S/ {item.sueldo.toFixed(2)}
              </Text>
            )}
            {item.activo ? (
              <Ionicons name="create-outline" size={13} color="#9CA3AF" />
            ) : null}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ── Render exclusivo PC — Cliente ──
  const renderClienteItemPC = (item: ClienteDisplay) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View style={[styles.card, !item.activo && styles.cardInactive, styles.cardPCBorder]}>
        <View style={styles.cardRow}>
          <View style={[styles.statusDot, { backgroundColor: item.activo ? '#10B981' : '#EF4444' }]} />
          <Text style={[styles.cardTitle, { flex: 1, fontSize: 19, fontWeight: '700' }]} numberOfLines={1}>
            {nombreMostrar}
          </Text>
          {item.tipo === 'CREDITO' ? (
            <View style={[styles.badge, { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.badgeText, { color: '#92400E', fontSize: 14 }]}>Crédito</Text>
            </View>
          ) : (
            <View style={[styles.badge, { backgroundColor: '#DBEAFE' }]}>
              <Text style={[styles.badgeText, { color: '#1E40AF', fontSize: 14 }]}>Contado</Text>
            </View>
          )}
          <View style={{ position: 'relative' }}>
            <Switch
              value={item.activo}
              onValueChange={undefined}
              pointerEvents="none"
              trackColor={{ false: '#D1D5DB', true: '#6EE7B7' }}
              thumbColor={item.activo ? '#10B981' : '#9CA3AF'}
            />
            <TouchableOpacity
              onPress={() => toggleEstadoCliente(item)}
              activeOpacity={1}
              style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 1 }}
            />
          </View>
        </View>
        {item.telefono && (
          <View style={[styles.infoRow, { marginTop: 12 }]}>
            <GgPhoneIcon size={15} color="#9CA3AF" />
            <Text style={[styles.infoText, { fontSize: 16 }]}>{item.telefono}</Text>
          </View>
        )}
      </View>
    );
  };

  // ── Render exclusivo PC — Empleado ──
  const renderEmpleadoItemPC = (item: Empleado) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View style={[styles.card, !item.activo && styles.cardInactive, styles.cardPCBorder]}>
        <View style={styles.cardRow}>
          <View style={[styles.statusDot, { backgroundColor: item.activo ? '#10B981' : '#EF4444' }]} />
          <Text style={[styles.cardTitle, { flex: 1, fontSize: 19, fontWeight: '700' }]} numberOfLines={1}>
            {nombreMostrar}
          </Text>
          <View style={{ position: 'relative' }}>
            <Switch
              value={item.activo}
              onValueChange={undefined}
              pointerEvents="none"
              trackColor={{ false: '#D1D5DB', true: '#6EE7B7' }}
              thumbColor={item.activo ? '#10B981' : '#9CA3AF'}
            />
            <TouchableOpacity
              onPress={() => toggleEstadoEmpleado(item)}
              activeOpacity={1}
              style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 1 }}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {item.telefono ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <GgPhoneIcon size={16} color="#9CA3AF" />
                <Text style={{ fontSize: 16, color: '#6B7280' }}>{item.telefono}</Text>
              </View>
            ) : null}
            {item.telefono && item.dni ? (
              <Text style={{ fontSize: 16, color: '#D1D5DB' }}>|</Text>
            ) : null}
            {item.dni ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <MaterialSymbolsIdCardIcon size={16} color="#9CA3AF" />
                <Text style={{ fontSize: 16, color: '#6B7280' }}>{item.dni}</Text>
              </View>
            ) : null}
            {!item.telefono && !item.dni ? (
              <Text style={{ fontSize: 16, color: '#D1D5DB', fontStyle: 'italic' }}>Sin datos</Text>
            ) : null}
          </View>
          <TouchableOpacity
            onPress={() => abrirModalSueldo(item)}
            disabled={!item.activo}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            activeOpacity={0.6}
          >
            {item.activo ? (
              <View style={{ borderBottomWidth: 1, borderBottomColor: '#9CA3AF', borderStyle: 'dashed' }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#315762' }}>
                  S/ {item.sueldo.toFixed(2)}
                </Text>
              </View>
            ) : (
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#9CA3AF' }}>
                S/ {item.sueldo.toFixed(2)}
              </Text>
            )}
            {item.activo ? (
              <Ionicons name="create-outline" size={16} color="#9CA3AF" />
            ) : null}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Tabs: Clientes | Empleados */}
      <View style={[styles.tabsContainer, esPC && styles.tabsContainerPC]}>
        <View style={[styles.tabsInner, esPC && styles.tabsInnerPC]}>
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
            <FaSolidUsersCogIcon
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
                if (!dataLoaded.empleados) {
                  cargarEmpleados();
                }
              }
            }}
          >
            <HealthiconsHealthWorkerFormIcon
              size={20}
              color={activeTab === 'empleados' ? '#315762' : '#9CA3AF'}
            />
            <Text style={[styles.tabText, activeTab === 'empleados' && styles.tabTextActive]}>
              Empleados
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Búsqueda + Filtros + Agregar */}
      <View style={[styles.searchContainerRow, esPC && styles.searchContainerRowPC]}>
        <View style={[styles.searchContainerRowInner, esPC && styles.searchContainerRowInnerPC]}>
          <View style={styles.searchContainer}>
            <Ionicons name="search-outline" size={18} color="#9CA3AF" style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
              placeholder="Buscar por nombre o teléfono..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                setMenuAbiertoId(null);
              }}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.filtrosBtnCompacto}
            onPress={() => setModalFiltrosVisible(true)}
          >
            <Ionicons name="options-outline" size={17} color="#315762" />
            <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>
            {(filtroTipoCliente !== 'TODOS' || filtroEstadoCliente !== 'TODOS' || filtroEstadoEmpleado !== 'TODOS') && (
              <View style={styles.filtrosBadge} />
            )}
          </TouchableOpacity>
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
      </View>

      {/* Contenido */}
      {loading && clientes.length === 0 && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#315762" />
        </View>
      ) : esPC ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#315762']} />
          }
        >
          {/* Contenido grid con maxWidth centrado */}
          <View style={styles.listContentPC}>
            {activeTab === 'clientes' ? (
              clientesPaginados.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="person-outline" size={64} color="#D1D5DB" />
                  <Text style={styles.emptyText}>
                    {searchQuery ? 'No se encontraron clientes' : 'No hay clientes registrados'}
                  </Text>
                </View>
              ) : (
                <View style={styles.pcGrid}>
                  {clientesPaginados.map((item) => (
                    <View key={`${item.tipo}-${item.id}`} style={styles.pcGridItem}>
                      {renderClienteItemPC(item)}
                    </View>
                  ))}
                </View>
              )
            ) : (
              empleadosFiltrados.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="briefcase-outline" size={64} color="#D1D5DB" />
                  <Text style={styles.emptyText}>
                    {searchQuery ? 'No se encontraron empleados' : 'No hay empleados registrados'}
                  </Text>
                </View>
              ) : (
                <View style={styles.pcGrid}>
                  {empleadosFiltrados.map((item) => (
                    <View key={item.id.toString()} style={styles.pcGridItem}>
                      {renderEmpleadoItemPC(item)}
                    </View>
                  ))}
                </View>
              )
            )}
          </View>

          {/* Paginación DENTRO del ScrollView, igual que ventas.tsx */}
          {activeTab === 'clientes' && totalPagesClientes > 1 && (
            <View style={styles.paginationContainer}>
              <View style={[styles.paginationInner, styles.paginationInnerPC]}>
                <TouchableOpacity
                  disabled={currentPageClientes === 1}
                  onPress={() => setCurrentPageClientes(p => p - 1)}
                  style={[styles.pageBtn, currentPageClientes === 1 ? styles.pageBtnDisabled : undefined]}
                >
                  <Ionicons
                    name="chevron-back"
                    size={16}
                    color={currentPageClientes === 1 ? '#D1D5DB' : '#315762'}
                  />
                  <Text style={[styles.pageBtnText, currentPageClientes === 1 ? styles.pageBtnTextDisabled : undefined]}>
                    Anterior
                  </Text>
                </TouchableOpacity>
                <Text style={styles.pageInfo}>
                  Página {currentPageClientes} de {totalPagesClientes}
                </Text>
                <TouchableOpacity
                  disabled={currentPageClientes === totalPagesClientes}
                  onPress={() => setCurrentPageClientes(p => p + 1)}
                  style={[styles.pageBtn, currentPageClientes === totalPagesClientes ? styles.pageBtnDisabled : undefined]}
                >
                  <Text style={[styles.pageBtnText, currentPageClientes === totalPagesClientes ? styles.pageBtnTextDisabled : undefined]}>
                    Siguiente
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={currentPageClientes === totalPagesClientes ? '#D1D5DB' : '#315762'}
                  />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      ) : (
        // ── Mobile: FlatList original sin cambios ──
        <>
          {activeTab === 'clientes' ? (
            <FlatList
              data={clientesPaginados}
              keyExtractor={(item) => `${item.tipo}-${item.id}`}
              renderItem={renderClienteItem}
              contentContainerStyle={styles.listContent}
              onScrollBeginDrag={() => setMenuAbiertoId(null)}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#315762']} />
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="person-outline" size={64} color="#D1D5DB" />
                  <Text style={styles.emptyText}>
                    {searchQuery ? 'No se encontraron clientes' : 'No hay clientes registrados'}
                  </Text>
                </View>
              }
              ListFooterComponent={
                totalPagesClientes > 1 ? (
                  <View style={styles.paginationRow}>
                    <TouchableOpacity
                      disabled={currentPageClientes === 1}
                      onPress={() => setCurrentPageClientes(p => p - 1)}
                      style={[styles.pageBtn, currentPageClientes === 1 && styles.pageBtnDisabled]}
                    >
                      <Ionicons name="chevron-back" size={16} color={currentPageClientes === 1 ? '#D1D5DB' : '#315762'} />
                      <Text style={[styles.pageBtnText, currentPageClientes === 1 && styles.pageBtnTextDisabled]}>Anterior</Text>
                    </TouchableOpacity>
                    <Text style={styles.pageInfo}>Página {currentPageClientes} de {totalPagesClientes}</Text>
                    <TouchableOpacity
                      disabled={currentPageClientes === totalPagesClientes}
                      onPress={() => setCurrentPageClientes(p => p + 1)}
                      style={[styles.pageBtn, currentPageClientes === totalPagesClientes && styles.pageBtnDisabled]}
                    >
                      <Text style={[styles.pageBtnText, currentPageClientes === totalPagesClientes && styles.pageBtnTextDisabled]}>Siguiente</Text>
                      <Ionicons name="chevron-forward" size={16} color={currentPageClientes === totalPagesClientes ? '#D1D5DB' : '#315762'} />
                    </TouchableOpacity>
                  </View>
                ) : null
              }
            />
          ) : activeTab === 'empleados' && (
            <FlatList
              data={empleadosFiltrados}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderEmpleadoItem}
              contentContainerStyle={styles.listContent}
              onScrollBeginDrag={() => setMenuAbiertoId(null)}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#315762']} />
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

      {/* Modal Confirmación Estado Cliente */}
      <Modal
        visible={modalConfirmClienteVisible}
        transparent
        animationType="fade"
        onRequestClose={cerrarModalConfirm}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingVertical: 28, paddingHorizontal: 24 }]}>
            <Ionicons
              name={clienteParaConfirmar?.activo ? 'close-circle-outline' : 'checkmark-circle-outline'}
              size={48}
              color={clienteParaConfirmar?.activo ? '#EF4444' : '#10B981'}
              style={{ alignSelf: 'center', marginBottom: 12 }}
            />
            <Text style={[styles.modalTitle, { marginTop: 4 }]}>¿Cambiar estado?</Text>
            <Text style={[styles.modalMessage, { textAlign: 'center', marginTop: 8 }]}>
              ¿Estás seguro de que deseas{' '}
              <Text style={{ fontWeight: '700' }}>
                {clienteParaConfirmar?.activo ? 'desactivar' : 'activar'}
              </Text>{' '}
              al cliente{' '}
              <Text style={{ fontWeight: '700' }}>{limpiarNombreDisplay(clienteParaConfirmar?.nombreCompleto ?? '')}?</Text>
            </Text>
            <View style={[styles.modalButtons, { marginTop: 24 }]}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={cerrarModalConfirm}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, {
                  backgroundColor: clienteParaConfirmar?.activo ? '#EF4444' : '#10B981',
                }]}
                onPress={ejecutarToggleEstadoCliente}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {clienteParaConfirmar?.activo ? 'Desactivar' : 'Activar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Actualizar Sueldo */}
      <Modal
        visible={modalSueldoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => { setModalSueldoVisible(false); setEmpleadoParaSueldo(null); }}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { paddingVertical: 28, paddingHorizontal: 24 }]}>
              <Ionicons name="wallet-outline" size={40} color="#315762" style={{ alignSelf: 'center', marginBottom: 12 }} />
              <Text style={[styles.modalTitle, { marginBottom: 4 }]}>Actualizar Sueldo</Text>
              <Text style={[styles.modalMessage, { marginBottom: 20 }]}>
                {limpiarNombreDisplay(empleadoParaSueldo?.nombreCompleto ?? '')}
              </Text>
              <View style={{ alignItems: 'center', width: '100%' }}>
                {/* Contenedor con el borde y tamaño fijo; el TextInput es flexible dentro */}
                <View style={{
                  width: 150,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: '#D1D5DB',
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: '#FFFFFF',
                }}>
                  <TextInput
                    style={[{ textAlign: 'center', fontSize: 20, fontWeight: '700', color: '#111827', padding: 0, margin: 0, minWidth: 80 }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                    value={nuevoSueldo}
                    onChangeText={(text) => setNuevoSueldo(text.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    autoFocus={true}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </View>
              <View style={[styles.modalButtons, { marginTop: 24 }]}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.modalButtonCancel]}
                  onPress={() => { setModalSueldoVisible(false); setEmpleadoParaSueldo(null); }}
                >
                  <Text style={styles.modalButtonCancelText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.modalButtonConfirm]}
                  onPress={guardarSueldo}
                >
                  <Text style={styles.modalButtonConfirmText}>Guardar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Confirmación Estado Empleado */}
      <Modal
        visible={modalConfirmEmpleadoVisible}
        transparent
        animationType="fade"
        onRequestClose={cerrarModalConfirmEmpleado}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingVertical: 28, paddingHorizontal: 24 }]}>
            <Ionicons
              name={empleadoParaConfirmar?.activo ? 'close-circle-outline' : 'checkmark-circle-outline'}
              size={48}
              color={empleadoParaConfirmar?.activo ? '#EF4444' : '#10B981'}
              style={{ alignSelf: 'center', marginBottom: 12 }}
            />
            <Text style={[styles.modalTitle, { marginTop: 4 }]}>¿Cambiar estado?</Text>
            <Text style={[styles.modalMessage, { textAlign: 'center', marginTop: 8 }]}>
              ¿Estás seguro de que deseas{' '}
              <Text style={{ fontWeight: '700' }}>
                {empleadoParaConfirmar?.activo ? 'desactivar' : 'activar'}
              </Text>{' '}
              al empleado{' '}
              <Text style={{ fontWeight: '700' }}>{limpiarNombreDisplay(empleadoParaConfirmar?.nombreCompleto ?? '')}?</Text>
            </Text>
            <View style={[styles.modalButtons, { marginTop: 24 }]}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={cerrarModalConfirmEmpleado}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, {
                  backgroundColor: empleadoParaConfirmar?.activo ? '#EF4444' : '#10B981',
                }]}
                onPress={ejecutarToggleEstadoEmpleado}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {empleadoParaConfirmar?.activo ? 'Desactivar' : 'Activar'}
                </Text>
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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalFormContent}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ flexGrow: 1 }}
              >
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
                        tipoClienteNuevo === 'CONTADO' && styles.tipoClienteButtonActive
                      ]}
                      onPress={() => setTipoClienteNuevo('CONTADO')}
                      disabled={guardando}
                    >
                      <MingcuteUserAdd2LineIcon
                        size={18}
                        color={tipoClienteNuevo === 'CONTADO' ? '#fff' : '#315762'}
                      />
                      <Text style={[
                        styles.tipoClienteButtonText,
                        tipoClienteNuevo === 'CONTADO' && styles.tipoClienteButtonTextActive
                      ]}>
                        Al Contado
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
                      <FluentCreditCardPerson20FilledIcon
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

                {/* Formulario Cliente Al Contado */}
                {tipoClienteNuevo === 'CONTADO' && (
                  <View style={styles.formContainer}>
                    <View style={styles.formField}>
                      <Text style={styles.formLabel}>Nombre / Entidad *</Text>
                      <TextInput
                        style={[styles.formInput, nombreDuplicado && { borderColor: '#DC2626' }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                        value={clienteNombreCompleto}
                        onChangeText={setClienteNombreCompleto}
                        placeholder="Ej: Tony Stark / Stark Industries"
                        placeholderTextColor="#9CA3AF"
                        autoCapitalize="words"
                        editable={!guardando}
                      />
                      <Text style={{ color: '#DC2626', fontSize: 12, marginTop: 4, opacity: nombreDuplicado ? 1 : 0 }}>
                        Este cliente ya está registrado.
                      </Text>
                    </View>

                    <View style={styles.formField}>
                      <Text style={styles.formLabel}>Teléfono (Opcional) </Text>
                      <TextInput
                        style={[styles.formInput, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                        value={clienteTelefono}
                        onChangeText={(text) => setClienteTelefono(text.replace(/[^0-9]/g, ''))}
                        placeholder="Ej: 987654321"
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
                        style={[styles.formInput, nombreDuplicado && { borderColor: '#DC2626' }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                        value={clienteCreditoNombre}
                        onChangeText={setClienteCreditoNombre}
                        placeholder="Ej: Bruce Wayne / Wayne Enterprises"
                        placeholderTextColor="#9CA3AF"
                        autoCapitalize="words"
                        editable={!guardando}
                      />
                      <Text style={{ color: '#DC2626', fontSize: 12, marginTop: 4, opacity: nombreDuplicado ? 1 : 0 }}>
                        Este cliente ya está registrado.
                      </Text>
                    </View>

                    <View style={styles.formField}>
                      <Text style={styles.formLabel}>Teléfono (WhatsApp) *</Text>
                      <TextInput
                        style={[styles.formInput, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                        value={clienteCreditoTelefono}
                        onChangeText={(text) => setClienteCreditoTelefono(text.replace(/[^0-9]/g, ''))}
                        placeholder="Ej: 987654321"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="phone-pad"
                        maxLength={9}
                        editable={!guardando}
                      />
                    </View>
                  </View>
                )}
              </ScrollView>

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
                  style={[styles.modalButton, styles.modalButtonConfirm, (guardando || !puedeGuardarCliente) && { opacity: 0.5 }]}
                  onPress={crearCliente}
                  disabled={guardando || !puedeGuardarCliente}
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
        </KeyboardAvoidingView>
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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalFormContent}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ flexGrow: 1 }}
              >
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

                <View style={styles.formContainer}>
                  <View style={styles.formField}>
                    <Text style={styles.formLabel}>Nombre Completo *</Text>
                    <TextInput
                      style={[styles.formInput, empleadoNombreDuplicado && { borderColor: '#DC2626' }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                      value={empleadoNombreCompleto}
                      onChangeText={setEmpleadoNombreCompleto}
                      placeholder="Ej: Harry Osborn"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="words"
                      editable={!guardando}
                    />
                    <Text style={{ color: '#DC2626', fontSize: 12, marginTop: 4, opacity: empleadoNombreDuplicado ? 1 : 0 }}>
                      Este empleado ya está registrado.
                    </Text>
                  </View>

                  <View style={styles.formRow}>
                    <View style={styles.formFieldHalf}>
                      <Text style={styles.formLabel}>DNI *</Text>
                      <TextInput
                        style={[styles.formInput, empleadoDniDuplicado && { borderColor: '#DC2626' }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                        value={empleadoDni}
                        onChangeText={(text) => setEmpleadoDni(text.replace(/[^0-9]/g, ''))}
                        placeholder="8 dígitos"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="numeric"
                        maxLength={8}
                        editable={!guardando}
                      />
                      <Text style={{ color: '#DC2626', fontSize: 12, marginTop: 4, opacity: empleadoDniDuplicado ? 1 : 0 }}>
                        Este DNI ya está registrado.
                      </Text>
                    </View>

                    <View style={styles.formFieldHalf}>
                      <Text style={styles.formLabel}>Teléfono</Text>
                      <TextInput
                        style={[styles.formInput, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                        value={empleadoTelefono}
                        onChangeText={(text) => setEmpleadoTelefono(text.replace(/[^0-9]/g, ''))}
                        placeholder="Ej: 987654321"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="numeric"
                        maxLength={9}
                        editable={!guardando}
                      />
                    </View>
                  </View>

                  <View style={[styles.formField, { marginTop: -8 }]}>
                    <Text style={styles.formLabel}>Sueldo (S/) *</Text>
                    <TextInput
                      style={[styles.formInput, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                      value={empleadoSueldo}
                      onChangeText={(text) => setEmpleadoSueldo(text.replace(/[^0-9.]/g, ''))}
                      placeholder="Ej: 1500.00"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="decimal-pad"
                      editable={!guardando}
                    />
                  </View>
                </View>
              </ScrollView>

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
                  style={[styles.modalButton, styles.modalButtonConfirm,
                    (guardando || empleadoNombreDuplicado || empleadoDniDuplicado ||
                      !empleadoNombreCompleto.trim() || !empleadoDni || empleadoDni.length !== 8 ||
                      !empleadoSueldo.trim() || !(parseFloat(empleadoSueldo) > 0)) && { opacity: 0.5 }
                  ]}
                  onPress={crearEmpleado}
                  disabled={guardando || empleadoNombreDuplicado || empleadoDniDuplicado ||
                    !empleadoNombreCompleto.trim() || !empleadoDni || empleadoDni.length !== 8 ||
                    !empleadoSueldo.trim() || !(parseFloat(empleadoSueldo) > 0)}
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
        </KeyboardAvoidingView>
      </Modal>
      {/* Modal Filtros */}
      <Modal
        visible={modalFiltrosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosVisible(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', margin: 0 }}
          onPress={() => setModalFiltrosVisible(false)}
        >
          <Pressable
            onPress={() => {}}
            style={styles.filtrosModalCard}
          >
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setModalFiltrosVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Tipo de Cliente (solo pestaña clientes) */}
            {activeTab === 'clientes' && (
              <>
                <Text style={styles.filtrosModalLabel}>Tipo de Cliente</Text>
                <View style={styles.filtrosChipsGroup}>
                  {(['TODOS', 'CONTADO', 'CREDITO'] as const).map(tipo => (
                    <TouchableOpacity
                      key={tipo}
                      style={[styles.filtroTipoBtn, filtroTipoCliente === tipo && styles.filtroTipoBtnActive]}
                      onPress={() => setFiltroTipoCliente(tipo)}
                    >
                      <Text style={[styles.filtroTipoBtnText, filtroTipoCliente === tipo && styles.filtroTipoBtnTextActive]}>
                        {tipo === 'TODOS' ? 'Todos' : tipo === 'CONTADO' ? 'Al Contado' : 'A Crédito'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* Estado Clientes */}
            {activeTab === 'clientes' && (
              <>
                <Text style={styles.filtrosModalLabel}>Estado</Text>
                <View style={styles.filtrosChipsGroup}>
                  {(['TODOS', 'ACTIVOS', 'INACTIVOS'] as const).map(est => (
                    <TouchableOpacity
                      key={est}
                      style={[styles.filtroTipoBtn, filtroEstadoCliente === est && styles.filtroTipoBtnActive]}
                      onPress={() => setFiltroEstadoCliente(est)}
                    >
                      <Text style={[styles.filtroTipoBtnText, filtroEstadoCliente === est && styles.filtroTipoBtnTextActive]}>
                        {est === 'TODOS' ? 'Todos' : est === 'ACTIVOS' ? 'Activos' : 'Inactivos'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* Estado Empleados */}
            {activeTab === 'empleados' && (
              <>
                <Text style={styles.filtrosModalLabel}>Estado</Text>
                <View style={styles.filtrosChipsGroup}>
                  {(['TODOS', 'ACTIVOS', 'INACTIVOS'] as const).map(est => (
                    <TouchableOpacity
                      key={est}
                      style={[styles.filtroTipoBtn, filtroEstadoEmpleado === est && styles.filtroTipoBtnActive]}
                      onPress={() => setFiltroEstadoEmpleado(est)}
                    >
                      <Text style={[styles.filtroTipoBtnText, filtroEstadoEmpleado === est && styles.filtroTipoBtnTextActive]}>
                        {est === 'TODOS' ? 'Todos' : est === 'ACTIVOS' ? 'Activos' : 'Inactivos'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                setFiltroTipoCliente('TODOS');
                setFiltroEstadoCliente('TODOS');
                setFiltroEstadoEmpleado('TODOS');
                setModalFiltrosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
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
    marginTop: 12,
    gap: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
  },
  addButton: {
    backgroundColor: '#315762',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchIcon: {
    marginRight: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    color: '#111827',
    padding: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 10,
    flexGrow: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
    overflow: 'hidden' as const,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardPCBorder: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#9CA3AF',
    marginBottom: 6,
    overflow: 'hidden' as const,
  },
  cardInactive: {
    backgroundColor: '#F9FAFB',
    opacity: 0.6,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cardHeaderLeft: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardBody: {
    gap: 5,
    marginBottom: 5,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoText: {
    fontSize: 13,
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
  // Filtro tipo cliente
  filtrosWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    gap: 6,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  pageBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 26,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#315762',
  },
  pageBtnDisabled: {
    borderColor: '#D1D5DB',
  },
  pageBtnText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: '#315762',
  },
  pageBtnTextDisabled: {
    color: '#D1D5DB',
  },
  pageInfo: {
    fontSize: 13,
    fontWeight: '500' as const,
    color: '#6B7280',
  },
  filtroTipoRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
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
  filtrosModalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'uppercase' as const,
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
    alignItems: 'center' as const,
  },
  filtrosLimpiarText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filtroTipoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  filtroTipoBtnActive: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  filtroTipoBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  filtroTipoBtnTextActive: {
    color: '#FFFFFF',
  },
  // --- PC responsive ---
  tabsContainerPC: {
    flexDirection: 'column',
  },
  tabsInner: {
    flex: 1,
    flexDirection: 'row',
  },
  tabsInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center',
    width: '100%',
  },
  searchContainerRowPC: {
    flexDirection: 'column',
    marginHorizontal: 0,
    marginTop: 0,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchContainerRowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchContainerRowInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  cardPC: {
    width: '48%',
    marginBottom: 8,
    alignSelf: 'flex-start' as const,
  },
  columnWrapper: {
    justifyContent: 'space-between' as const,
    paddingHorizontal: 10,
  },
  pcGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  pcGridItem: {
    width: '48%',
    marginBottom: 0,
  },
  listContentPC: {
    padding: 16,
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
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
  filtrosModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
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
});


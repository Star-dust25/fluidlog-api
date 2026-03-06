import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
  Switch,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import DateTimePicker from '@react-native-community/datetimepicker';

// ─── Quitar outline en web ────────────────────────────────────────────────────
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {};

// ─── Helpers fecha ────────────────────────────────────────────────────────────
const formatToYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatFechaAmigable = (d: Date): string =>
  d.toLocaleDateString('es-PE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

// ─── Helper: quitar tokens 'NA' del nombre completo ────────────────────────────
const limpiarNombre = (nombre: string): string =>
  nombre.split(' ').filter(t => t !== 'NA').join(' ').trim();

// ─── Tipos ────────────────────────────────────────────────────────────────────
type TipoEgreso = 'COMPRA_PRODUCTOS' | 'SUELDO_EMPLEADO';

interface Proveedor { id: number; nombre: string; telefono?: string; }
interface Empleado  { id: number; nombreCompleto: string; dni: string; sueldo: number; }
interface ProductoCatalogo { id: number; nombre: string; precio: number; precioEnvase: number; stockActual: number; estado: string; }
interface ItemCompra {
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;     // editable — precio que cobra el proveedor
  precioEnvase: number;       // editable — precio del depósito por unidad
  entregaEnvaseVacio: boolean;
  stockVaciosDisponibles: number; // stock del producto VACIO equivalente
  cantidadCanje: number;          // unidades cubiertas por canje (0..cantidad)
}

interface NuevoEgresoProps {
  visible: boolean;
  onClose: () => void;
  onEgresoGuardado: () => void;
}

// ─── Componente ───────────────────────────────────────────────────────────────
export default function NuevoEgreso({ visible, onClose, onEgresoGuardado }: NuevoEgresoProps) {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  /* ── Tipo ─────────────────────────────────────────────────── */
  const [tipo, setTipo] = useState<TipoEgreso>('COMPRA_PRODUCTOS');

  /* ── Proveedor (COMPRA) ───────────────────────────────────── */
  const [proveedores, setProveedores]           = useState<Proveedor[]>([]);
  const [queryProveedor, setQueryProveedor]     = useState('');
  const [mostrarProveedores, setMostrarProveedores] = useState(false);
  const [proveedorSel, setProveedorSel]         = useState<Proveedor | null>(null);
  const [esProveedorNuevo, setEsProveedorNuevo] = useState(false);
  const [provNuevoNombre, setProvNuevoNombre]   = useState('');
  const [provNuevoTel, setProvNuevoTel]         = useState('');

  /* ── Catálogo + Carrito (COMPRA) ──────────────────────────── */
  const [catalogo, setCatalogo]           = useState<ProductoCatalogo[]>([]);
  const [queryCatalogo, setQueryCatalogo] = useState('');
  const [mostrarCatalogo, setMostrarCatalogo] = useState(false);
  const [carrito, setCarrito]             = useState<ItemCompra[]>([]);
  const [loadingCatalogo, setLoadingCatalogo] = useState(false);

  /* ── Empleado (SUELDO) ────────────────────────────────────── */
  const [empleados, setEmpleados]           = useState<Empleado[]>([]);
  const [queryEmpleado, setQueryEmpleado]   = useState('');
  const [mostrarEmpleados, setMostrarEmpleados] = useState(false);
  const [empleadoSel, setEmpleadoSel]       = useState<Empleado | null>(null);
  const [loadingEmpleados, setLoadingEmpleados] = useState(false);

  /* ── Campos comunes ────────────────────────────────────────── */
  const [monto, setMonto]           = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha]           = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  /* ── Estado guardar ────────────────────────────────────────── */
  const [guardando, setGuardando]               = useState(false);
  const [egresoExitoso, setEgresoExitoso]       = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [errores, setErrores]                   = useState<Record<string, string>>({});

  // ── Animación toast éxito ─────────────────────────────────────────────────
  const slideAnim = useRef(new Animated.Value(-100)).current;

  // ── Filtros useMemo ─────────────────────────────────────────────────────────
  const proveedoresFiltrados = useMemo(() => {
    const q = queryProveedor.trim().toLowerCase();
    if (!q) return [];
    return proveedores.filter(p => p.nombre.toLowerCase().includes(q)).slice(0, 6);
  }, [proveedores, queryProveedor]);

  const catalogoFiltrado = useMemo(() => {
    const q = queryCatalogo.trim().toLowerCase();
    if (!q) return [];
    const coincidentes = catalogo.filter(p => p.nombre.toLowerCase().includes(q));
    const grupos: { carga: ProductoCatalogo; vacio: ProductoCatalogo | null }[] = [];
    const nombres = Array.from(new Set(coincidentes.map(p => p.nombre)));
    for (const nombre of nombres.slice(0, 8)) {
      const carga = coincidentes.find(p => p.nombre === nombre && p.estado === 'CARGA') ?? null;
      const vacio = coincidentes.find(p => p.nombre === nombre && p.estado === 'VACIO') ?? null;
      if (carga) grupos.push({ carga, vacio });
    }
    return grupos;
  }, [catalogo, queryCatalogo]);

  const empleadosFiltrados = useMemo(() => {
    const q = queryEmpleado.trim().toLowerCase();
    if (!q) return [];
    return empleados.filter(e => e.nombreCompleto.toLowerCase().includes(q)).slice(0, 6);
  }, [empleados, queryEmpleado]);

  const totalCompra = useMemo(
    // (precioUnit × cant) + ((cant - cantCanje) × precioEnvase)  ← soporta canje parcial
    () => carrito.reduce((s, i) => {
      const sinCanje = i.cantidad - i.cantidadCanje;
      return s + (i.precioUnitario * i.cantidad) + (sinCanje * i.precioEnvase);
    }, 0),
    [carrito]
  );

  const scrollViewRef = useRef<ScrollView>(null);
  const isSubmittingRef = useRef(false);

  const puedeGuardarEgreso = useMemo(() => {
    if (tipo === 'COMPRA_PRODUCTOS') {
      const hayEnvaseSinPrecio = carrito.some(i => {
        const cantidadSinCanje = i.cantidad - i.cantidadCanje;
        return cantidadSinCanje > 0 && (!i.precioEnvase || i.precioEnvase <= 0);
      });
      return carrito.length > 0 && !hayEnvaseSinPrecio && (esProveedorNuevo ? provNuevoNombre.trim().length > 0 : proveedorSel !== null);
    }
    if (tipo === 'SUELDO_EMPLEADO')
      return empleadoSel !== null && parseFloat(monto || '0') > 0;
    return false;
  }, [tipo, carrito, esProveedorNuevo, provNuevoNombre, proveedorSel, empleadoSel, monto]);

  const isBlocked = guardando || egresoExitoso;

  useEffect(() => {
    if (showSuccessToast) {
      slideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(slideAnim, { toValue: 60, duration: 400, useNativeDriver: true }),
        Animated.delay(2200),
      ]).start(() => setShowSuccessToast(false));
    }
  }, [showSuccessToast]);

  // ── Carga de datos ──────────────────────────────────────────────────────────
  const authH = () => ({ Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' });

  useEffect(() => { if (visible) cargarProveedores(); }, [visible]);

  useEffect(() => {
    if (visible && tipo === 'COMPRA_PRODUCTOS') cargarCatalogo();
  }, [visible, tipo]);

  useEffect(() => {
    if (visible && tipo === 'SUELDO_EMPLEADO') cargarEmpleados();
  }, [visible, tipo]);

  async function cargarProveedores() {
    try {
      const r = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PROVEEDORES}`, { headers: authH() });
      if (r.ok) setProveedores(await r.json());
    } catch {}
  }

  async function cargarCatalogo() {
    setLoadingCatalogo(true);
    try {
      const r = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PRODUCTOS_ACTIVOS}`, { headers: authH() });
      if (r.ok) {
        const data: ProductoCatalogo[] = await r.json();
        setCatalogo(data.filter(p => p.estado === 'CARGA' || p.estado === 'VACIO'));
      }
    } catch {} finally { setLoadingCatalogo(false); }
  }

  async function cargarEmpleados() {
    setLoadingEmpleados(true);
    try {
      const r = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_ACTIVOS}`, { headers: authH() });
      if (r.ok) setEmpleados(await r.json());
    } catch {} finally { setLoadingEmpleados(false); }
  }

  // ── Handlers ────────────────────────────────────────────────────────────────
  function cambiarTipo(t: TipoEgreso) {
    setTipo(t);
    setQueryProveedor(''); setMostrarProveedores(false); setProveedorSel(null);
    setEsProveedorNuevo(false); setProvNuevoNombre(''); setProvNuevoTel('');
    setQueryCatalogo(''); setMostrarCatalogo(false); setCarrito([]);
    setQueryEmpleado(''); setMostrarEmpleados(false); setEmpleadoSel(null);
    setMonto(''); setDescripcion(''); setErrores({});
  }

  function toggleProveedorNuevo() {
    const next = !esProveedorNuevo;
    setEsProveedorNuevo(next);
    if (next) { setProveedorSel(null); setQueryProveedor(''); setMostrarProveedores(false); }
    else { setProvNuevoNombre(''); setProvNuevoTel(''); }
    borrarError('proveedor');
  }

  function seleccionarProveedor(p: Proveedor) {
    setProveedorSel(p);
    setQueryProveedor(p.nombre);
    setMostrarProveedores(false);
    borrarError('proveedor');
  }

  function seleccionarEmpleado(e: Empleado) {
    setEmpleadoSel(e);
    setQueryEmpleado(limpiarNombre(e.nombreCompleto));
    setMostrarEmpleados(false);
    setMonto(String(e.sueldo));
    borrarError('empleado');
  }

  async function agregarAlCarrito(prod: ProductoCatalogo) {
    if (carrito.find(i => i.productoId === prod.id)) {
      Alert.alert('Info', 'Este producto ya está en el carrito.');
      return;
    }
    // Ítem inicial — luego se actualiza con stock de vacíos
    const nuevoItem: ItemCompra = {
      productoId: prod.id,
      productoNombre: prod.nombre,
      cantidad: 1,
      precioUnitario: prod.precio,
      precioEnvase: prod.precioEnvase ?? 0,
      entregaEnvaseVacio: false,
      stockVaciosDisponibles: 0,
      cantidadCanje: 0,
    };
    setCarrito(prev => [...prev, nuevoItem]);
    setQueryCatalogo(''); setMostrarCatalogo(false);
    borrarError('carrito');
    // Fetch stock de vacíos disponibles en segundo plano
    try {
      const r = await fetch(`${API_BASE_URL}/productos/${prod.id}/vacio-disponible`, { headers: authH() });
      if (r.ok) {
        const stock: number = await r.json();
        setCarrito(prev => prev.map(i => {
          if (i.productoId !== prod.id) return i;
          const sinStock = stock === 0;
          return {
            ...i,
            stockVaciosDisponibles: stock,
            entregaEnvaseVacio: sinStock ? false : i.entregaEnvaseVacio,
            cantidadCanje: sinStock ? 0 : i.cantidadCanje,
          };
        }));
      }
    } catch {}
  }

  function cambiarCantidad(productoId: number, delta: number) {
    setCarrito(prev => prev.map(i => {
      if (i.productoId !== productoId) return i;
      const nuevaCantidad = Math.max(1, i.cantidad + delta);
      // Recalcular cantidadCanje si el canje está activo
      const nuevoCanje = i.entregaEnvaseVacio
        ? Math.min(nuevaCantidad, i.stockVaciosDisponibles)
        : 0;
      return { ...i, cantidad: nuevaCantidad, cantidadCanje: nuevoCanje };
    }));
  }

  function cambiarPrecio(productoId: number, val: string) {
    setCarrito(prev => prev.map(i => i.productoId === productoId ? { ...i, precioUnitario: parseFloat(val) || 0 } : i));
  }

  function quitarDelCarrito(productoId: number) {
    setCarrito(prev => prev.filter(i => i.productoId !== productoId));
  }

  function cambiarPrecioEnvase(productoId: number, val: string) {
    setCarrito(prev => prev.map(i => i.productoId === productoId ? { ...i, precioEnvase: parseFloat(val) || 0 } : i));
  }

  function toggleCanje(productoId: number) {
    setCarrito(prev => prev.map(i => {
      if (i.productoId !== productoId) return i;
      const activando = !i.entregaEnvaseVacio;
      const cantidadCanje = activando ? Math.min(i.cantidad, i.stockVaciosDisponibles) : 0;
      return { ...i, entregaEnvaseVacio: activando, cantidadCanje };
    }));
  }

  function borrarError(key: string) {
    setErrores(prev => { const n = { ...prev }; delete n[key]; return n; });
  }

  // ── Validación ───────────────────────────────────────────────────────────────
  function validar(): boolean {
    const e: Record<string, string> = {};
    if (tipo === 'COMPRA_PRODUCTOS') {
      if (esProveedorNuevo) {
        if (!provNuevoNombre.trim()) e.provNuevoNombre = 'El nombre del proveedor es obligatorio.';
      } else {
        if (!proveedorSel) e.proveedor = 'Selecciona un proveedor.';
      }
      if (carrito.length === 0) e.carrito = 'Agrega al menos un producto.';
      if (carrito.some(i => i.precioUnitario <= 0)) e.precios = 'Todos los precios deben ser mayores a 0.';
    } else if (tipo === 'SUELDO_EMPLEADO') {
      if (!empleadoSel) e.empleado = 'Selecciona un empleado.';
      if (!monto || parseFloat(monto) <= 0) e.monto = 'Ingresa un monto válido.';
    }
    setErrores(e);
    return Object.keys(e).length === 0;
  }

  // ── Guardar ──────────────────────────────────────────────────────────────────
  async function guardarEgreso() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    if (!validar()) { isSubmittingRef.current = false; return; }
    setGuardando(true);
    try {
      // Si es proveedor nuevo, primero lo creamos
      let proveedorId: number | undefined;
      if (tipo === 'COMPRA_PRODUCTOS' && esProveedorNuevo) {
        const rProv = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PROVEEDORES}`, {
          method: 'POST',
          headers: authH(),
          body: JSON.stringify({ nombre: provNuevoNombre.trim(), telefono: provNuevoTel.trim() || null }),
        });
        if (!rProv.ok) {
          const err = await rProv.json().catch(() => ({}));
          throw new Error(err.message || 'No se pudo registrar el proveedor.');
        }
        const nuevoProv: Proveedor = await rProv.json();
        proveedorId = nuevoProv.id;
        setProveedores(prev => [...prev, nuevoProv]);
      }

      // Construir payload según tipo
      const fechaISO = fecha.toISOString().split('.')[0];
      let payload: any = { tipo, fechaEgreso: fechaISO };

      if (tipo === 'COMPRA_PRODUCTOS') {
        payload.proveedorId = proveedorId ?? proveedorSel!.id;
        if (descripcion.trim()) payload.descripcion = descripcion.trim();
        payload.detalles = carrito.map(i => ({
          productoId: i.productoId,
          cantidad: i.cantidad,
          precioUnitario: i.precioUnitario,
          precioEnvaseAplicado: i.precioEnvase,
          entregaEnvaseVacio: i.entregaEnvaseVacio,
          cantidadCanje: i.cantidadCanje,
        }));
      } else if (tipo === 'SUELDO_EMPLEADO') {
        payload.empleadoId = empleadoSel!.id;
        payload.monto = parseFloat(monto);
        if (descripcion.trim()) payload.descripcion = descripcion.trim();
      }

      console.log('PAYLOAD EGRESO:', JSON.stringify(payload, null, 2));
      const r = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EGRESOS}`, {
        method: 'POST', headers: authH(), body: JSON.stringify(payload),
      });

      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.message || 'Error al guardar el egreso.');
      }

      setEgresoExitoso(true);
      setShowSuccessToast(true);
      setTimeout(() => { resetFormulario(); onEgresoGuardado(); onClose(); }, 2800);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo guardar.');
    } finally { isSubmittingRef.current = false; setGuardando(false); }
  }

  function resetFormulario() { cambiarTipo('COMPRA_PRODUCTOS'); setFecha(new Date()); setEgresoExitoso(false); setGuardando(false); }

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['bottom']}>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={[styles.backButton, isBlocked && { opacity: 0.5 }]}
            onPress={onClose}
            disabled={isBlocked}
          >
            <Ionicons name="arrow-back" size={24} color={isBlocked ? '#9CA3AF' : '#315762'} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Registrar Egreso</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="always"
          nestedScrollEnabled
        >
          <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          {/* ── Chips tipo ────────────────────────────────────────────────── */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Tipo de Egreso</Text>
            <View style={styles.tipoRow}>
              {([
                { key: 'COMPRA_PRODUCTOS', label: 'Compra', icon: 'cart-outline' },
                { key: 'SUELDO_EMPLEADO',  label: 'Sueldo', icon: 'cash-outline' },
              ] as { key: TipoEgreso; label: string; icon: string }[]).map(({ key, label, icon }) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.tipoBtn, tipo === key && styles.tipoBtnActive]}
                  onPress={() => cambiarTipo(key)}
                >
                  <Ionicons name={icon as any} size={18} color={tipo === key ? '#fff' : '#315762'} />
                  <Text style={[styles.tipoBtnText, tipo === key && styles.tipoBtnTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ════════════ COMPRA_PRODUCTOS ════════════ */}
          {tipo === 'COMPRA_PRODUCTOS' && (
            <>
              {/* 1. Proveedor */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Proveedor</Text>

                <View style={[styles.autocompleteWrapper, esProveedorNuevo && { opacity: 0.45 }]}>
                  <View style={[styles.inputRow, errores.proveedor ? styles.inputRowError : null, esProveedorNuevo && { backgroundColor: '#F3F4F6' }]}>
                    <Ionicons name="search-outline" size={16} color="#9CA3AF" />
                    <TextInput
                      style={[styles.inputInline, noOutline]}
                      value={queryProveedor}
                      onChangeText={t => {
                        if (esProveedorNuevo) return;
                        setQueryProveedor(t);
                        setMostrarProveedores(t.length > 0);
                        if (!t) setProveedorSel(null);
                        borrarError('proveedor');
                      }}
                      placeholder="Buscar proveedor..."
                      placeholderTextColor="#9CA3AF"
                      editable={!esProveedorNuevo && !isBlocked}
                    />
                    {queryProveedor.length > 0 && !esProveedorNuevo && (
                      <TouchableOpacity onPress={() => { setQueryProveedor(''); setProveedorSel(null); setMostrarProveedores(false); }}>
                        <Ionicons name="close-circle" size={16} color="#9CA3AF" />
                      </TouchableOpacity>
                    )}
                  </View>
                  {errores.proveedor && <Text style={styles.errorText}>{errores.proveedor}</Text>}

                  {!esProveedorNuevo && mostrarProveedores && proveedoresFiltrados.length > 0 && (
                    <View style={styles.dropdown}>
                      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" style={{ maxHeight: 160 }}>
                        {proveedoresFiltrados.map(p => (
                          <TouchableOpacity key={p.id} style={styles.dropdownItem} onPress={() => seleccionarProveedor(p)}>
                            <Ionicons name="storefront-outline" size={14} color="#6B7280" />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.dropdownText}>{p.nombre}</Text>
                              {p.telefono && <Text style={styles.dropdownSub}>{p.telefono}</Text>}
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {!esProveedorNuevo && mostrarProveedores && proveedoresFiltrados.length === 0 && queryProveedor.length > 1 && (
                    <Text style={styles.emptyHint}>Sin resultados para "{queryProveedor}"</Text>
                  )}
                </View>

                {/* Checkbox proveedor nuevo */}
                <TouchableOpacity style={styles.checkRow} onPress={toggleProveedorNuevo}>
                  <Ionicons
                    name={esProveedorNuevo ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={esProveedorNuevo ? '#315762' : '#9CA3AF'}
                  />
                  <Text style={styles.checkLabel}>Registrar proveedor nuevo</Text>
                </TouchableOpacity>

                {esProveedorNuevo && (
                  <View style={styles.nuevoForm}>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Nombre del proveedor *</Text>
                      <TextInput
                        style={[styles.input, errores.provNuevoNombre ? styles.inputError : null, noOutline]}
                        value={provNuevoNombre}
                        onChangeText={t => { setProvNuevoNombre(t); borrarError('provNuevoNombre'); }}
                        placeholder="Ej: Distribuidora San José"
                        placeholderTextColor="#9CA3AF"
                      />
                      {errores.provNuevoNombre && <Text style={styles.errorText}>{errores.provNuevoNombre}</Text>}
                    </View>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Teléfono (opcional)</Text>
                      <TextInput
                        style={[styles.input, noOutline]}
                        value={provNuevoTel}
                        onChangeText={text => {
                          const soloNumeros = Platform.OS === 'web' ? text.replace(/[^0-9]/g, '') : text;
                          setProvNuevoTel(soloNumeros);
                        }}
                        placeholder="9 dígitos"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="phone-pad"
                        maxLength={9}
                      />
                    </View>
                  </View>
                )}
              </View>

              {/* 2. Descripción (opcional) */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Descripción <Text style={styles.opcional}>(opcional)</Text></Text>
                <TextInput
                  style={[styles.input, styles.inputMultiline, noOutline]}
                  value={descripcion}
                  onChangeText={setDescripcion}
                  placeholder="Ej: Compra mensual de bidones y garrafones"
                  placeholderTextColor="#9CA3AF"
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                />
              </View>

              {/* 3. Fecha */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Fecha del Egreso</Text>
                {Platform.OS === 'web' ? (
                  <View style={styles.dateButton}>
                    <Ionicons name="calendar-outline" size={18} color="#315762" />
                    <input
                      type="date"
                      value={formatToYMD(fecha)}
                      onChange={(e: any) => setFecha(new Date(e.target.value + 'T00:00:00'))}
                      style={{ flex: 1, border: 'none', outline: 'none', fontSize: 15, color: '#111827', backgroundColor: 'transparent' } as any}
                    />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)}>
                      <Ionicons name="calendar-outline" size={18} color="#315762" />
                      <Text style={styles.dateButtonText}>{formatFechaAmigable(fecha)}</Text>
                      <Ionicons name="chevron-down-outline" size={16} color="#6B7280" />
                    </TouchableOpacity>
                    {showDatePicker && (
                      <DateTimePicker
                        value={fecha}
                        mode="date"
                        display="default"
                        onChange={(_: any, d?: Date) => { setShowDatePicker(false); if (d) setFecha(d); }}
                      />
                    )}
                  </>
                )}
              </View>

              {/* 4. Agregar Productos + Carrito */}
              <View style={[styles.card, { zIndex: 50 }]}>
                <Text style={styles.sectionTitle}>Agregar Productos</Text>

                {loadingCatalogo ? (
                  <ActivityIndicator color="#315762" />
                ) : (
                  <>
                    <View style={[styles.inputRow, errores.carrito ? styles.inputRowError : null]}>
                      <Ionicons name="search-outline" size={16} color="#9CA3AF" />
                      <TextInput
                        style={[styles.inputInline, noOutline]}
                        value={queryCatalogo}
                        onChangeText={t => { setQueryCatalogo(t); setMostrarCatalogo(t.length > 0); borrarError('carrito'); }}
                        placeholder="Buscar producto del catálogo..."
                        placeholderTextColor="#9CA3AF"
                        editable={!isBlocked}
                        onFocus={() => setTimeout(() => scrollViewRef.current?.scrollTo({ y: 550, animated: true }), 150)}
                      />
                      {queryCatalogo.length > 0 && (
                        <TouchableOpacity onPress={() => { setQueryCatalogo(''); setMostrarCatalogo(false); }}>
                          <Ionicons name="close-circle" size={16} color="#9CA3AF" />
                        </TouchableOpacity>
                      )}
                    </View>
                    {errores.carrito && <Text style={styles.errorText}>{errores.carrito}</Text>}

                    {mostrarCatalogo && catalogoFiltrado.length > 0 && (
                      <View style={styles.dropdown}>
                        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" style={{ maxHeight: 253 }}>
                          {catalogoFiltrado.map(({ carga, vacio }) => (
                            <TouchableOpacity key={carga.id} style={styles.dropdownItem} onPress={() => agregarAlCarrito(carga)}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.dropdownText}>{carga.nombre}</Text>
                                <Text style={styles.dropdownSub}>Carga: {carga.stockActual}{vacio ? `  |  Vacio: ${vacio.stockActual}` : ''}</Text>
                              </View>
                              <Ionicons name="add-circle-outline" size={20} color="#315762" />
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}

                    {mostrarCatalogo && catalogoFiltrado.length === 0 && queryCatalogo.length > 1 && (
                      <Text style={styles.emptyHint}>Sin resultados para "{queryCatalogo}"</Text>
                    )}
                  </>
                )}
              </View>

              {/* Carrito */}
              {carrito.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Carrito · {carrito.length} producto{carrito.length > 1 ? 's' : ''}
                  </Text>

                  {carrito.map((item, idx) => (
                    <View key={item.productoId} style={[styles.carritoItem, idx === 0 && { borderTopWidth: 0 }]}>

                      {/* ── ProductHeader ────────────────────────────────── */}
                      <View style={styles.carritoItemHeader}>
                        <Text style={styles.carritoNombre} numberOfLines={2}>{item.productoNombre}</Text>
                        <TouchableOpacity
                          onPress={() => quitarDelCarrito(item.productoId)}
                          style={[styles.eliminarBtn, isBlocked && { opacity: 0.4 }]}
                          disabled={isBlocked}
                        >
                          <Ionicons name="trash-outline" size={20} color="#EF4444" />
                        </TouchableOpacity>
                      </View>

                      {/* ── QuantityPriceRow ─────────────────────────────── */}
                      <View style={styles.qtyPriceRow}>
                        <View style={styles.precioCol}>
                          <Text style={styles.precioLabel}>Cant.</Text>
                          <View style={styles.cantidadRow}>
                            <TouchableOpacity
                              style={[styles.cantidadBtn, isBlocked && { opacity: 0.5 }]}
                              onPress={() => cambiarCantidad(item.productoId, -1)}
                              disabled={isBlocked}
                            >
                              <Ionicons name="remove" size={18} color="#315762" />
                            </TouchableOpacity>
                            <Text style={styles.cantidadValor}>{item.cantidad}</Text>
                            <TouchableOpacity
                              style={[styles.cantidadBtn, isBlocked && { opacity: 0.5 }]}
                              onPress={() => cambiarCantidad(item.productoId, +1)}
                              disabled={isBlocked}
                            >
                              <Ionicons name="add" size={18} color="#315762" />
                            </TouchableOpacity>
                          </View>
                        </View>

                        <View style={styles.precioCol}>
                          <Text style={styles.precioLabel}>C. Unit.</Text>
                          <View style={styles.precioWrapper}>
                            <Text style={styles.precioPrefix}>S/</Text>
                            <TextInput
                              style={[styles.precioInput, noOutline]}
                              value={item.precioUnitario > 0 ? String(item.precioUnitario) : ''}
                              onChangeText={v => cambiarPrecio(item.productoId, v)}
                              keyboardType="decimal-pad"
                              placeholder="0.00"
                              placeholderTextColor="#9CA3AF"
                              editable={!isBlocked}
                            />
                          </View>
                        </View>

                        <View style={styles.subtotalBox}>
                          <Text style={styles.subtotalLabel}>Subtotal prod.</Text>
                          <Text style={styles.subtotalValor}>
                            S/ {(item.precioUnitario * item.cantidad).toFixed(2)}
                          </Text>
                        </View>
                      </View>

                      {/* ── EnvaseCard ───────────────────────────────────── */}
                      {(() => {
                        const esCanjeParcial = item.entregaEnvaseVacio && item.cantidadCanje > 0 && item.cantidadCanje < item.cantidad;
                        const esCanjeTotal   = item.entregaEnvaseVacio && item.cantidadCanje >= item.cantidad;
                        const sinCanje       = item.cantidad - item.cantidadCanje;
                        const cardStyle = esCanjeTotal   ? styles.envaseCardCanjeTotal
                                        : esCanjeParcial ? styles.envaseCardCanjeParcial
                                        : styles.envaseCard;
                        return (
                          <View style={cardStyle}>
                            {/* Cabecera */}
                            <View style={styles.envaseCardHeader}>
                              <View style={styles.envaseCardTitleRow}>
                                <Text style={[
                                  styles.envaseCardTitle,
                                  esCanjeTotal && styles.envaseCardTitleCanje,
                                  esCanjeParcial && styles.envaseCardTitleParcial,
                                ]}>
                                  Depósito de envase
                                </Text>
                              </View>
                              {esCanjeTotal && (
                                <View style={styles.canjeBadge}>
                                  <Ionicons name="checkmark-circle" size={12} color="#166534" />
                                  <Text style={styles.canjeBadgeText}>Canje total</Text>
                                </View>
                              )}
                              {esCanjeParcial && (
                                <View style={styles.canjeBadgeParcial}>
                                  <Ionicons name="alert-circle" size={12} color="#92400E" />
                                  <Text style={styles.canjeBadgeParcialText}>Parcial</Text>
                                </View>
                              )}
                            </View>

                            {/* Cuerpo según estado */}
                            {/* ── Precio envase: siempre visible ── */}
                            <View style={styles.envaseCardPrecioRow}>
                              <Text style={[
                                styles.envaseCardLabel,
                                esCanjeTotal && styles.envaseCardLabelCanje,
                                esCanjeParcial && styles.envaseCardTitleParcial,
                              ]}>Precio por envase:</Text>
                              <View style={styles.envaseInputWrapper}>
                                <Text style={styles.envasePrefix}>S/</Text>
                                <TextInput
                                  style={[styles.envaseInput, noOutline, !esCanjeTotal && !(item.precioEnvase > 0) && styles.envaseInputError]}
                                  value={item.precioEnvase > 0 ? String(item.precioEnvase) : ''}
                                  onChangeText={t => cambiarPrecioEnvase(item.productoId, t)}
                                  keyboardType="decimal-pad"
                                  placeholder="0.00"
                                  placeholderTextColor={esCanjeTotal ? '#9CA3AF' : '#EF4444'}
                                  editable={!esCanjeTotal && !isBlocked}
                                />
                              </View>
                            </View>
                            {!(item.precioEnvase > 0) && !esCanjeTotal && (
                              <Text style={styles.envasePrecioAviso}>
                                ⚠ Ingresa el precio del envase para continuar
                              </Text>
                            )}

                            {esCanjeTotal && (
                              /* ── CANJE TOTAL ── */
                              <View style={styles.envaseCardPrecioRow}>
                                <Text style={styles.envaseCardLabelCanje}>
                                  Entregas: {item.cantidadCanje} envases vacíos
                                </Text>
                                <Text style={styles.envasePrecioTachado}>
                                  S/ {(item.precioEnvase * item.cantidad).toFixed(2)}
                                </Text>
                              </View>
                            )}

                            {esCanjeParcial && (
                              /* ── CANJE PARCIAL ── */
                              <>
                                <View style={styles.envaseCardPrecioRow}>
                                  <Text style={styles.parcialLineLabel}>
                                    Canje: {item.cantidadCanje} u.
                                  </Text>
                                  <Text style={styles.parcialLineValCanje}>S/ 0.00</Text>
                                </View>
                                <View style={styles.envaseCardPrecioRow}>
                                  <Text style={styles.parcialLineLabel}>
                                    Sin canje: {sinCanje} u.
                                  </Text>
                                  <Text style={styles.parcialLineValAmber}>
                                    S/ {(sinCanje * item.precioEnvase).toFixed(2)}
                                  </Text>
                                </View>
                                <Text style={styles.parcialAviso}>
                                  Solo tienes {item.stockVaciosDisponibles} envases vacíos disponibles
                                </Text>
                              </>
                            )}

                            {/* Toggle canje */}
                            <View style={styles.envaseCardToggleRow}>
                              <View style={styles.envaseCardToggleLabel}>
                                <Ionicons name="swap-horizontal-outline" size={14} color="#6B7280" />
                                <Text style={styles.envaseCardToggleText}>Entrega envase vacío (canje)</Text>
                              </View>
                              <Switch
                                value={item.stockVaciosDisponibles === 0 ? false : item.entregaEnvaseVacio}
                                onValueChange={() => { if (!isBlocked && item.stockVaciosDisponibles > 0) toggleCanje(item.productoId); }}
                                trackColor={{ false: '#E5E7EB', true: '#86EFAC' }}
                                thumbColor={item.entregaEnvaseVacio && item.stockVaciosDisponibles > 0 ? '#166534' : '#9CA3AF'}
                                ios_backgroundColor="#E5E7EB"
                                disabled={isBlocked || item.stockVaciosDisponibles === 0}
                              />
                            </View>
                            {item.stockVaciosDisponibles === 0 && (
                              <Text style={{ fontSize: 12, color: '#9CA3AF', marginTop: 4 }}>
                                Sin vacíos disponibles para canje
                              </Text>
                            )}
                          </View>
                        );
                      })()}

                      {/* ── PriceSummary ─────────────────────────────────── */}
                      {(() => {
                        const sinCanje = item.cantidad - item.cantidadCanje;
                        const costoEnvase = sinCanje * item.precioEnvase;
                        const totalItem = (item.precioUnitario * item.cantidad) + costoEnvase;
                        return (
                          <View style={styles.priceSummary}>
                            <View style={styles.priceSummaryRow}>
                              <Text style={styles.priceSummaryLabel}>Producto × {item.cantidad}</Text>
                              <Text style={styles.priceSummaryValue}>
                                S/ {(item.precioUnitario * item.cantidad).toFixed(2)}
                              </Text>
                            </View>

                            {item.entregaEnvaseVacio && item.cantidadCanje > 0 && (
                              <View style={styles.priceSummaryRow}>
                                <Text style={styles.priceSummaryLabelCanje}>
                                  Depósito canjeado × {item.cantidadCanje}
                                </Text>
                                <Text style={styles.priceSummaryValueCanje}>S/ 0.00</Text>
                              </View>
                            )}

                            {sinCanje > 0 && item.precioEnvase > 0 && (
                              <View style={styles.priceSummaryRow}>
                                <Text style={styles.priceSummaryLabelAmber}>
                                  + Depósito × {sinCanje}
                                </Text>
                                <Text style={styles.priceSummaryValueAmber}>
                                  S/ {costoEnvase.toFixed(2)}
                                </Text>
                              </View>
                            )}

                            <View style={styles.priceSummaryDivider} />

                            <View style={styles.priceSummaryRow}>
                              <Text style={styles.priceSummaryTotal}>Total ítem</Text>
                              <Text style={styles.priceSummaryTotalVal}>
                                S/ {totalItem.toFixed(2)}
                              </Text>
                            </View>
                          </View>
                        );
                      })()}

                    </View>
                  ))}

                  {errores.precios && <Text style={styles.errorText}>{errores.precios}</Text>}

                  {/* Total */}
                  <View style={styles.totalCard}>
                    <Text style={styles.totalLabel}>TOTAL COMPRA</Text>
                    <Text style={styles.totalValor}>S/ {totalCompra.toFixed(2)}</Text>
                  </View>
                </View>
              )}
            </>
          )}

          {/* ════════════ SUELDO_EMPLEADO ════════════ */}
          {tipo === 'SUELDO_EMPLEADO' && (
            <>
              {/* Empleado */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Empleado</Text>
                <View style={styles.autocompleteWrapper}>
                  {loadingEmpleados ? (
                    <ActivityIndicator color="#315762" />
                  ) : (
                    <>
                      <View style={[styles.inputRow, errores.empleado ? styles.inputRowError : null]}>
                        <Ionicons name="search-outline" size={16} color="#9CA3AF" />
                        <TextInput
                          style={[styles.inputInline, noOutline]}
                          value={queryEmpleado}
                          onChangeText={t => {
                            setQueryEmpleado(t);
                            setMostrarEmpleados(t.length > 0);
                            if (!t) setEmpleadoSel(null);
                            borrarError('empleado');
                          }}
                          placeholder="Buscar empleado..."
                          placeholderTextColor="#9CA3AF"
                          editable={!isBlocked}
                        />
                        {queryEmpleado.length > 0 && (
                          <TouchableOpacity onPress={() => { setQueryEmpleado(''); setEmpleadoSel(null); setMostrarEmpleados(false); setMonto(''); }}>
                            <Ionicons name="close-circle" size={16} color="#9CA3AF" />
                          </TouchableOpacity>
                        )}
                      </View>
                      {errores.empleado && <Text style={styles.errorText}>{errores.empleado}</Text>}

                      {mostrarEmpleados && empleadosFiltrados.length > 0 && (
                        <View style={styles.dropdown}>
                          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" style={{ maxHeight: 176 }}>
                            {empleadosFiltrados.map(e => (
                              <TouchableOpacity key={e.id} style={styles.dropdownItem} onPress={() => seleccionarEmpleado(e)}>
                                <Ionicons name="person-outline" size={14} color="#6B7280" />
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.dropdownText}>{limpiarNombre(e.nombreCompleto)}</Text>
                                  <Text style={styles.dropdownSub}>DNI: {e.dni} · Sueldo: S/ {e.sueldo.toFixed(2)}</Text>
                                </View>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        </View>
                      )}

                      {mostrarEmpleados && empleadosFiltrados.length === 0 && queryEmpleado.length > 1 && (
                        <Text style={styles.emptyHint}>Sin resultados para "{queryEmpleado}"</Text>
                      )}
                    </>
                  )}
                </View>
              </View>

              {/* Monto */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Monto a Pagar</Text>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Monto (S/) *</Text>
                  <TextInput
                    style={[styles.input, errores.monto ? styles.inputError : null, noOutline, { backgroundColor: '#F3F4F6', color: '#374151' }]}
                    value={monto}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="decimal-pad"
                    editable={false}
                  />
                  {errores.monto && <Text style={styles.errorText}>{errores.monto}</Text>}
                </View>
              </View>

              {/* Descripción (opcional) */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Descripción <Text style={styles.opcional}>(opcional)</Text></Text>
                <TextInput
                  style={[styles.input, styles.inputMultiline, noOutline]}
                  value={descripcion}
                  onChangeText={setDescripcion}
                  placeholder="Ej: Pago correspondiente al mes de marzo..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                  editable={!isBlocked}
                />
              </View>

              {/* Fecha */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Fecha del Egreso</Text>
                {Platform.OS === 'web' ? (
                  <View style={styles.dateButton}>
                    <Ionicons name="calendar-outline" size={18} color="#315762" />
                    <input
                      type="date"
                      value={formatToYMD(fecha)}
                      onChange={(e: any) => { if (!isBlocked) setFecha(new Date(e.target.value + 'T00:00:00')); }}
                      disabled={isBlocked}
                      style={{ flex: 1, border: 'none', outline: 'none', fontSize: 15, color: '#111827', backgroundColor: 'transparent' } as any}
                    />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)} disabled={isBlocked}>
                      <Ionicons name="calendar-outline" size={18} color="#315762" />
                      <Text style={styles.dateButtonText}>{formatFechaAmigable(fecha)}</Text>
                      <Ionicons name="chevron-down-outline" size={16} color="#6B7280" />
                    </TouchableOpacity>
                    {showDatePicker && (
                      <DateTimePicker
                        value={fecha}
                        mode="date"
                        display="default"
                        onChange={(_: any, d?: Date) => { setShowDatePicker(false); if (d) setFecha(d); }}
                      />
                    )}
                  </>
                )}
              </View>
            </>
          )}

          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
            <TouchableOpacity style={[styles.btnCancelar, isBlocked && { opacity: 0.6 }]} onPress={onClose} disabled={isBlocked}>
              <Text style={styles.btnCancelarText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnGuardar, (!puedeGuardarEgreso || isBlocked) && styles.btnGuardarDisabled]}
              onPress={guardarEgreso}
              disabled={!puedeGuardarEgreso || isBlocked}
            >
              {guardando
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.btnGuardarText}>Guardar Egreso</Text>
              }
            </TouchableOpacity>
          </View>
        </View>

        {/* Toast éxito */}
        {showSuccessToast && (
          <Animated.View style={[styles.toast, { transform: [{ translateY: slideAnim }] }]}>
            <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
            <Text style={styles.toastText}>Egreso registrado correctamente</Text>
          </Animated.View>
        )}

      </SafeAreaView>
    </Modal>
  );
}

// ─── Estilos (clonados de nueva-venta.tsx) ────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingTop: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: { padding: 4 },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 450 },
  formInner: {
    padding: 16,
    gap: 12,
  },
  formInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#315762',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  opcional: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9CA3AF',
    textTransform: 'none',
  },
  tipoRow: { flexDirection: 'row', gap: 10 },
  tipoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#315762',
    backgroundColor: '#FFFFFF',
  },
  tipoBtnActive: { backgroundColor: '#315762' },
  tipoBtnText: { fontSize: 14, fontWeight: '600', color: '#315762' },
  tipoBtnTextActive: { color: '#FFFFFF' },

  // Autocomplete
  autocompleteWrapper: { gap: 4 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  inputRowError: { borderColor: '#EF4444', borderWidth: 2 },
  inputInline: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
    padding: 0,
  },
  dropdown: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownText: { fontSize: 14, color: '#111827', fontWeight: '500' },
  dropdownSub: { fontSize: 12, color: '#6B7280', marginTop: 1 },
  emptyHint: { fontSize: 13, color: '#9CA3AF', textAlign: 'center', paddingVertical: 8 },

  // Checkbox nuevo
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  checkLabel: { fontSize: 14, color: '#374151', fontWeight: '500' },

  // Formulario nuevo proveedor/cliente
  nuevoForm: { gap: 10 },
  fieldGroup: { gap: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151' },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  inputMultiline: { height: 72, textAlignVertical: 'top' },
  inputError: { borderWidth: 2, borderColor: '#EF4444' },
  errorText: { fontSize: 12, color: '#EF4444', marginTop: 2 },

  // Fecha
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#FFFFFF',
  },
  dateButtonText: { fontSize: 15, color: '#111827', flex: 1 },

  // ── Carrito ───────────────────────────────────────────────────────────────
  carritoItem: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 14,
    gap: 10,
  },
  carritoItemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  carritoNombre: { flex: 1, fontSize: 15, fontWeight: '700', color: '#111827' },
  eliminarBtn: { padding: 6 },

  // QuantityPriceRow
  qtyPriceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 10,
  },
  precioCol: { flexDirection: 'column', alignItems: 'flex-start', gap: 3 },
  precioLabel: { fontSize: 11, color: '#6B7280', fontWeight: '600', letterSpacing: 0.3 },
  cantidadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    overflow: 'hidden',
  },
  cantidadBtn: {
    padding: 10,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
  },
  cantidadValor: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    minWidth: 36,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  precioWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 40,
    width: 110,
    backgroundColor: '#F9FAFB',
    gap: 4,
    overflow: 'hidden',
  },
  precioPrefix: { fontSize: 13, fontWeight: '700', color: '#374151' },
  precioInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    padding: 0,
    textAlign: 'right',
  },
  subtotalBox: { flex: 1, minWidth: 110, alignItems: 'flex-end' },
  subtotalLabel: { fontSize: 11, color: '#6B7280', fontWeight: '600', letterSpacing: 0.3 },
  subtotalValor: { fontSize: 16, fontWeight: '700', color: '#315762' },

  // EnvaseCard — 3 variantes visuales
  envaseCard: {
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    padding: 10,
    gap: 8,
  },
  envaseCardCanjeTotal: {
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 10,
    backgroundColor: '#F0FDF4',
    padding: 10,
    gap: 8,
  },
  envaseCardCanjeParcial: {
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    padding: 10,
    gap: 8,
  },
  // mantener alias para compatibilidad
  envaseCardCanje: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  envaseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  envaseCardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  envaseCardTitle: { fontSize: 12, fontWeight: '700', color: '#92400E', letterSpacing: 0.3 },
  envaseCardTitleCanje: { color: '#166534' },
  envaseCardTitleParcial: { color: '#92400E' },
  // Badge PARCIAL
  canjeBadgeParcial: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  canjeBadgeParcialText: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  // Líneas de desglose canje parcial
  parcialLineLabel: { fontSize: 13, color: '#374151', fontWeight: '500' },
  parcialLineValCanje: { fontSize: 13, fontWeight: '700', color: '#166534' },
  parcialLineValAmber: { fontSize: 13, fontWeight: '700', color: '#D97706' },
  parcialAviso: { fontSize: 11, color: '#92400E', fontWeight: '600', marginTop: 2 },
  envasePrecioAviso: { fontSize: 11, color: '#EF4444', fontWeight: '600', marginTop: 3, marginLeft: 2 },
  envaseInputError: { borderColor: '#EF4444', color: '#EF4444' },
  canjeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  canjeBadgeText: { fontSize: 11, fontWeight: '700', color: '#166534' },
  envaseCardPrecioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  envaseCardLabel: { fontSize: 13, color: '#92400E', fontWeight: '500' },
  envaseCardLabelCanje: { color: '#166534' },
  envasePrecioTachado: {
    fontSize: 14,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  envaseInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#FFFFFF',
    gap: 4,
    overflow: 'hidden',
  },
  envasePrefix: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  envaseInput: { fontSize: 14, fontWeight: '700', color: '#92400E', minWidth: 0, width: 70, padding: 0, textAlign: 'right' },
  envaseCardToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  envaseCardToggleLabel: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  envaseCardToggleText: { fontSize: 13, color: '#374151', fontWeight: '500', flexShrink: 1 },

  // PriceSummary
  priceSummary: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
    gap: 5,
  },
  priceSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceSummaryLabel: { fontSize: 12, color: '#6B7280' },
  priceSummaryValue: { fontSize: 12, fontWeight: '600', color: '#374151' },
  priceSummaryLabelAmber: { fontSize: 12, color: '#D97706', fontWeight: '500' },
  priceSummaryValueAmber: { fontSize: 12, fontWeight: '700', color: '#D97706' },
  priceSummaryLabelCanje: { fontSize: 12, color: '#166534', fontWeight: '500' },
  priceSummaryValueCanje: { fontSize: 12, fontWeight: '700', color: '#166534' },
  priceSummaryDivider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 3 },
  priceSummaryTotal: { fontSize: 13, fontWeight: '700', color: '#111827' },
  priceSummaryTotalVal: { fontSize: 15, fontWeight: '800', color: '#315762' },

  totalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: '#10B981',
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: '#374151', letterSpacing: 0.5 },
  totalValor: { fontSize: 24, fontWeight: 'bold', color: '#10B981' },

  // Footer
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  footerInner: {
    flexDirection: 'row' as const,
    gap: 12,
    flex: 1,
  },
  footerInnerPC: {
    maxWidth: 1000,
    alignSelf: 'center' as const,
    width: '100%',
  },
  btnCancelar: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  btnCancelarText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  btnGuardar: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#315762',
  },
  btnGuardarDisabled: { backgroundColor: '#9CA3AF' },
  btnGuardarText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  toast: {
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
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    zIndex: 9999,
  },
  toastText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import { router } from 'expo-router';
import { useFormValidation } from '@/hooks/useFormValidation';

interface Cliente {
  id: number;
  nombreCompleto: string;
}

interface ClienteCredito {
  id: number;
  nombre: string;
  telefono: string;
}

interface Producto {
  id: number;
  nombre: string;
  precio: number;
  stockActual: number;
  tipo: string;
}

interface ProductoVenta {
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export default function NuevaVentaScreen() {
  const { user } = useAuth();
  const { getError, setFieldError, clearFieldError, clearAllErrors } = useFormValidation();
  
  // Tipo de venta
  const [tipoVenta, setTipoVenta] = useState<'CONTADO' | 'CREDITO'>('CONTADO');
  
  // Clientes normales y a crédito
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clientesCredito, setClientesCredito] = useState<ClienteCredito[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState<number | null>(null);
  const [clienteCreditoSeleccionado, setClienteCreditoSeleccionado] = useState<number | null>(null);
  
  // Fecha de vencimiento (solo para crédito)
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [productosVenta, setProductosVenta] = useState<ProductoVenta[]>([]);
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [mostrarClientes, setMostrarClientes] = useState(false);
  const [mostrarProductos, setMostrarProductos] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ventaExitosa, setVentaExitosa] = useState(false);
  
  // Cliente nuevo (CONTADO: datos completos)
  const [esClienteNuevo, setEsClienteNuevo] = useState(false);
  const [clienteNuevoDni, setClienteNuevoDni] = useState('');
  const [clienteNuevoNombres, setClienteNuevoNombres] = useState('');
  const [clienteNuevoApellidoPaterno, setClienteNuevoApellidoPaterno] = useState('');
  const [clienteNuevoApellidoMaterno, setClienteNuevoApellidoMaterno] = useState('');
  const [clienteNuevoTelefono, setClienteNuevoTelefono] = useState('');
  
  // Cliente nuevo crédito (solo nombre y teléfono)
  const [esClienteCreditoNuevo, setEsClienteCreditoNuevo] = useState(false);
  const [clienteCreditoNuevoNombre, setClienteCreditoNuevoNombre] = useState('');
  const [clienteCreditoNuevoTelefono, setClienteCreditoNuevoTelefono] = useState('+51');
  
  // Toast de éxito
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  // Animación del toast
  useEffect(() => {
    if (showSuccessToast) {
      slideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 60,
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
    if (tipoVenta === 'CONTADO') {
      cargarClientes();
    } else {
      cargarClientesCredito();
    }
    cargarProductos();

    // Limpiar errores cuando el componente se desmonte
    return () => {
      clearAllErrors();
    };
  }, [tipoVenta]);

  const cargarClientes = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES_ACTIVOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setClientes(data);
      }
    } catch (error) {
      console.error('Error al cargar clientes:', error);
    }
  };

  const cargarClientesCredito = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO_ACTIVOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setClientesCredito(data);
      }
    } catch (error) {
      console.error('Error al cargar clientes a crédito:', error);
    }
  };

  const cargarProductos = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PRODUCTOS_ACTIVOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const productosDisponibles = data.filter((p: any) => p.estado === 'CARGA' && p.stockActual > 0);
        setProductos(productosDisponibles);
      }
    } catch (error) {
      console.error('Error al cargar productos:', error);
    }
  };

  const seleccionarCliente = (cliente: Cliente) => {
    setClienteSeleccionado(cliente.id);
    setBusquedaCliente(cliente.nombreCompleto);
    setMostrarClientes(false);
    setEsClienteNuevo(false);
    
    // Limpiar error de cliente cuando se selecciona uno
    if (getError('cliente')) {
      clearFieldError('cliente');
    }
  };

  const seleccionarClienteCredito = (cliente: ClienteCredito) => {
    setClienteCreditoSeleccionado(cliente.id);
    setBusquedaCliente(cliente.nombre);
    setMostrarClientes(false);
    setEsClienteCreditoNuevo(false);
    
    // Limpiar error de cliente cuando se selecciona uno
    if (getError('cliente')) {
      clearFieldError('cliente');
    }
  };

  const agregarProducto = (producto: Producto) => {
    const existe = productosVenta.find(p => p.productoId === producto.id);
    if (existe) {
      Alert.alert('Info', 'Este producto ya está agregado. Puedes modificar la cantidad.');
      return;
    }

    const nuevoProducto: ProductoVenta = {
      productoId: producto.id,
      productoNombre: producto.nombre,
      cantidad: 1,
      precioUnitario: producto.precio,
      subtotal: producto.precio,
    };

    setProductosVenta([...productosVenta, nuevoProducto]);
    setBusquedaProducto('');
    setMostrarProductos(false);
    
    // Limpiar error de productos cuando se agrega uno
    if (getError('productos')) {
      clearFieldError('productos');
    }
  };

  const actualizarCantidad = (productoId: number, nuevaCantidad: string) => {
    const cantidad = parseInt(nuevaCantidad) || 0;
    
    const producto = productos.find(p => p.id === productoId);
    if (producto && cantidad > producto.stockActual) {
      Alert.alert('Error', `Stock insuficiente. Disponible: ${producto.stockActual}`);
      return;
    }

    setProductosVenta(productosVenta.map(p => {
      if (p.productoId === productoId) {
        return {
          ...p,
          cantidad,
          subtotal: p.precioUnitario * cantidad,
        };
      }
      return p;
    }));
  };

  const eliminarProducto = (productoId: number) => {
    setProductosVenta(productosVenta.filter(p => p.productoId !== productoId));
  };

  const calcularTotal = () => {
    return productosVenta.reduce((sum, p) => sum + p.subtotal, 0);
  };

  const limpiarFormulario = () => {
    // Limpiar cliente
    setBusquedaCliente('');
    setClienteSeleccionado(null);
    setClienteCreditoSeleccionado(null);
    setMostrarClientes(false);
    setEsClienteNuevo(false);
    setEsClienteCreditoNuevo(false);
    
    // Limpiar cliente nuevo contado
    setClienteNuevoDni('');
    setClienteNuevoNombres('');
    setClienteNuevoApellidoPaterno('');
    setClienteNuevoApellidoMaterno('');
    setClienteNuevoTelefono('');
    
    // Limpiar cliente nuevo crédito
    setClienteCreditoNuevoNombre('');
    setClienteCreditoNuevoTelefono('+51');
    
    // Limpiar fecha vencimiento
    setFechaVencimiento('');
    
    // Limpiar productos
    setBusquedaProducto('');
    setMostrarProductos(false);
    setProductosVenta([]);
  };

  const guardarVenta = async () => {
    clearAllErrors();
    let hasErrors = false;

    // Validar cliente crédito nuevo
    if (tipoVenta === 'CREDITO' && esClienteCreditoNuevo) {
      if (!clienteCreditoNuevoNombre.trim()) {
        setFieldError('clienteCreditoNuevoNombre', 'El nombre es obligatorio');
        hasErrors = true;
      }
      
      const telefonoRegex = /^\+51\d{9}$/;
      if (!telefonoRegex.test(clienteCreditoNuevoTelefono)) {
        setFieldError('clienteCreditoNuevoTelefono', 'Formato: +51 seguido de 9 dígitos');
        hasErrors = true;
      }
    } else if (tipoVenta === 'CREDITO' && !clienteCreditoSeleccionado) {
      setFieldError('cliente', 'Debe seleccionar un cliente a crédito o crear uno nuevo');
      hasErrors = true;
    }
    
    // Validar fecha de vencimiento para crédito
    if (tipoVenta === 'CREDITO' && !fechaVencimiento) {
      setFieldError('fechaVencimiento', 'La fecha de vencimiento es obligatoria');
      hasErrors = true;
    }

    // Validar cliente normal
    if (tipoVenta === 'CONTADO' && esClienteNuevo) {
      if (!clienteNuevoDni || !clienteNuevoNombres || !clienteNuevoApellidoPaterno) {
        if (!clienteNuevoDni) setFieldError('clienteNuevoDni', 'El DNI es obligatorio');
        if (!clienteNuevoNombres) setFieldError('clienteNuevoNombres', 'Los nombres son obligatorios');
        if (!clienteNuevoApellidoPaterno) setFieldError('clienteNuevoApellidoPaterno', 'El apellido paterno es obligatorio');
        hasErrors = true;
      }
      if (clienteNuevoDni && clienteNuevoDni.length !== 8) {
        setFieldError('clienteNuevoDni', 'El DNI debe tener 8 dígitos');
        hasErrors = true;
      }
      if (clienteNuevoTelefono && clienteNuevoTelefono.length !== 9) {
        setFieldError('clienteNuevoTelefono', 'El teléfono debe tener 9 dígitos');
        hasErrors = true;
      }
    } else if (tipoVenta === 'CONTADO' && !clienteSeleccionado) {
      setFieldError('cliente', 'Debe seleccionar un cliente o crear uno nuevo');
      hasErrors = true;
    }

    if (productosVenta.length === 0) {
      setFieldError('productos', 'Debe agregar al menos un producto');
      hasErrors = true;
    }

    const cantidadInvalida = productosVenta.find(p => p.cantidad <= 0);
    if (cantidadInvalida) {
      setFieldError('productos', 'Todas las cantidades deben ser mayor a 0');
      hasErrors = true;
    }

    if (hasErrors) {
      return;
    }

    setLoading(true);

    try {
      // Modo Credito
      if (tipoVenta === 'CREDITO') {
        let clienteCreditoId = clienteCreditoSeleccionado;

        // Si es cliente nuevo a crédito, crear primero el cliente
        if (esClienteCreditoNuevo) {
          const clienteCreditoData = {
            nombre: clienteCreditoNuevoNombre.trim(),
            telefono: clienteCreditoNuevoTelefono.trim(),
          };

          const clienteResponse = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES_CREDITO}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${user?.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(clienteCreditoData),
          });

          if (clienteResponse.ok) {
            const nuevoClienteCredito = await clienteResponse.json();
            clienteCreditoId = nuevoClienteCredito.id;
          } else {
            const error = await clienteResponse.json();
            Alert.alert('Error', error.message || 'Error al registrar cliente a crédito');
            return;
          }
        }

        const ventaCreditoData = {
          clienteCreditoId: clienteCreditoId,
          fechaVencimiento: fechaVencimiento,
          observaciones: null,
          detalles: productosVenta.map(p => ({
            productoId: p.productoId,
            cantidad: p.cantidad,
            precioUnitario: p.precioUnitario,
          })),
        };

        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.VENTAS_CREDITO}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(ventaCreditoData),
        });

        if (response.ok) {
          setVentaExitosa(true);
          setShowSuccessToast(true);
          limpiarFormulario();
          setTimeout(() => {
            router.replace('/(admin)/ventas');
          }, 2800);
        } else {
          const error = await response.json();
          Alert.alert('Error', error.message || 'Error al registrar venta a crédito');
        }
        return;
      }

      // Modo Contado
      let clienteId = clienteSeleccionado;

      // Si es cliente nuevo, crear primero el cliente
      if (esClienteNuevo) {
        const clienteData = {
          dni: clienteNuevoDni,
          nombres: clienteNuevoNombres,
          apellidoPaterno: clienteNuevoApellidoPaterno,
          apellidoMaterno: clienteNuevoApellidoMaterno || '',
          telefono: clienteNuevoTelefono || null,
          direccion: null,
          email: null,
          fechaNacimiento: null,
        };

        const clienteResponse = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CLIENTES}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${user?.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(clienteData),
        });

        if (clienteResponse.ok) {
          const nuevoCliente = await clienteResponse.json();
          clienteId = nuevoCliente.id;
        } else {
          const error = await clienteResponse.json();
          Alert.alert('Error', error.message || 'Error al crear cliente');
          setLoading(false);
          return;
        }
      }

      // Crear la venta
      const ventaData = {
        clienteId: clienteId,
        detalles: productosVenta.map(p => ({
          productoId: p.productoId,
          cantidad: p.cantidad,
        })),
      };

      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.VENTAS}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(ventaData),
      });

      if (response.ok) {
        setVentaExitosa(true);
        setShowSuccessToast(true);
        limpiarFormulario();
        setTimeout(() => {
          router.replace('/(admin)/ventas');
        }, 2800);
      } else {
        const error = await response.json();
        Alert.alert('Error', error.message || 'Error al registrar venta');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const clientesFiltrados = tipoVenta === 'CONTADO' 
    ? clientes.filter(c => c.nombreCompleto.toLowerCase().includes(busquedaCliente.toLowerCase()))
    : clientesCredito.filter(c => c.nombre.toLowerCase().includes(busquedaCliente.toLowerCase()));

  const productosFiltrados = productos.filter(p =>
    p.nombre.toLowerCase().includes(busquedaProducto.toLowerCase())
  );

  const total = calcularTotal();

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => {
            limpiarFormulario();
            router.replace('/(admin)/ventas');
          }} 
          style={styles.backButton}
          disabled={loading || ventaExitosa}
        >
          <Ionicons name="arrow-back" size={24} color={(loading || ventaExitosa) ? '#9CA3AF' : '#315762'} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nueva Venta</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        style={styles.content}
        keyboardShouldPersistTaps="always"
        nestedScrollEnabled={true}
      >
        {/* Cliente */}
        <View style={[styles.fieldGroup, { zIndex: 1000 }]}>
          <Text style={styles.label}>Cliente *</Text>
          <View style={styles.autocompleteContainer}>
            <TextInput
              style={[
                styles.input, 
                (esClienteNuevo || esClienteCreditoNuevo || loading || ventaExitosa) && styles.inputDisabled,
                getError('cliente') && styles.inputError
              ]}
              value={busquedaCliente}
              onChangeText={(text) => {
                setBusquedaCliente(text);
                setMostrarClientes(text.length > 0);
                if (text.length === 0) {
                  setClienteSeleccionado(null);
                  setClienteCreditoSeleccionado(null);
                }
                if (getError('cliente')) clearFieldError('cliente');
              }}
              placeholder="Buscar cliente por nombre"
              placeholderTextColor="#9CA3AF"
              editable={!esClienteNuevo && !esClienteCreditoNuevo && !loading && !ventaExitosa}
            />
            {getError('cliente') && !esClienteNuevo && !esClienteCreditoNuevo && (
              <Text style={styles.errorText}>{getError('cliente')}</Text>
            )}
            {mostrarClientes && clientesFiltrados.length > 0 && !esClienteNuevo && !esClienteCreditoNuevo && (
              <View style={styles.autocompleteList} pointerEvents={(loading || ventaExitosa) ? 'none' : 'auto'}>
                <ScrollView
                  nestedScrollEnabled={true}
                  scrollEnabled={true}
                  keyboardShouldPersistTaps="always"
                  showsVerticalScrollIndicator={true}
                >
                  {clientesFiltrados.slice(0, 20).map(cliente => (
                    <TouchableOpacity
                      key={cliente.id}
                      style={styles.autocompleteItem}
                      onPress={() => {
                        if (tipoVenta === 'CONTADO') {
                          seleccionarCliente(cliente as Cliente);
                        } else {
                          seleccionarClienteCredito(cliente as ClienteCredito);
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.autocompleteText}>
                        {tipoVenta === 'CONTADO' 
                          ? (cliente as Cliente).nombreCompleto 
                          : (cliente as ClienteCredito).nombre}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        {/* Toggle Tipo de Venta */}
        <View style={[styles.tipoVentaContainer, { zIndex: 1 }]}>
          <Text style={styles.tipoVentaLabel}>Tipo de Venta:</Text>
          <View style={styles.tipoVentaButtons}>
            <TouchableOpacity
              style={[
                styles.tipoVentaButton, 
                tipoVenta === 'CONTADO' && styles.tipoVentaButtonActive
              ]}
              onPress={() => {
                setTipoVenta('CONTADO');
                setBusquedaCliente('');
                setClienteSeleccionado(null);
                setClienteCreditoSeleccionado(null);
                setMostrarClientes(false);
                setFechaVencimiento('');
                setEsClienteCreditoNuevo(false);
                if (getError('cliente')) clearFieldError('cliente');
                if (getError('fechaVencimiento')) clearFieldError('fechaVencimiento');
              }}
              disabled={loading || ventaExitosa}
            >
              <Ionicons 
                name="cash-outline" 
                size={20} 
                color={tipoVenta === 'CONTADO' ? '#fff' : '#315762'} 
              />
              <Text style={[
                styles.tipoVentaButtonText,
                tipoVenta === 'CONTADO' && styles.tipoVentaButtonTextActive
              ]}>
                Al Contado
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tipoVentaButton, 
                tipoVenta === 'CREDITO' && styles.tipoVentaButtonActive
              ]}
              onPress={() => {
                setTipoVenta('CREDITO');
                setBusquedaCliente('');
                setClienteSeleccionado(null);
                setClienteCreditoSeleccionado(null);
                setMostrarClientes(false);
                setEsClienteNuevo(false);
                setEsClienteCreditoNuevo(false);
                if (getError('cliente')) clearFieldError('cliente');
              }}
              disabled={loading || ventaExitosa}
            >
              <Ionicons 
                name="calendar-outline" 
                size={20} 
                color={tipoVenta === 'CREDITO' ? '#fff' : '#315762'} 
              />
              <Text style={[
                styles.tipoVentaButtonText,
                tipoVenta === 'CREDITO' && styles.tipoVentaButtonTextActive
              ]}>
                A Crédito
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Toggle Cliente Nuevo (solo para CONTADO) */}
        {tipoVenta === 'CONTADO' && (
          <View style={[styles.toggleContainer, { zIndex: 1 }]}>
            <TouchableOpacity
              style={styles.toggleButton}
              disabled={loading || ventaExitosa}
              onPress={() => {
                setEsClienteNuevo(!esClienteNuevo);
                if (!esClienteNuevo) {
                  setBusquedaCliente('');
                  setClienteSeleccionado(null);
                  setMostrarClientes(false);
                } else {
                  setClienteNuevoDni('');
                  setClienteNuevoNombres('');
                  setClienteNuevoApellidoPaterno('');
                  setClienteNuevoApellidoMaterno('');
                  setClienteNuevoTelefono('');
                }
              }}
            >
              <Ionicons
                name={esClienteNuevo ? 'checkbox' : 'square-outline'}
                size={22}
                color={esClienteNuevo ? '#315762' : '#9CA3AF'}
              />
              <Text style={styles.toggleText}>Cliente Nuevo</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Toggle Cliente Nuevo (para CRÉDITO) */}
        {tipoVenta === 'CREDITO' && (
          <View style={[styles.toggleContainer, { zIndex: 1 }]}>
            <TouchableOpacity
              style={styles.toggleButton}
              disabled={loading || ventaExitosa}
              onPress={() => {
                setEsClienteCreditoNuevo(!esClienteCreditoNuevo);
                if (!esClienteCreditoNuevo) {
                  setBusquedaCliente('');
                  setClienteCreditoSeleccionado(null);
                  setMostrarClientes(false);
                } else {
                  setClienteCreditoNuevoNombre('');
                  setClienteCreditoNuevoTelefono('+51');
                }
              }}
            >
              <Ionicons
                name={esClienteCreditoNuevo ? 'checkbox' : 'square-outline'}
                size={22}
                color={esClienteCreditoNuevo ? '#315762' : '#9CA3AF'}
              />
              <Text style={styles.toggleText}>Cliente Nuevo</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Campo Fecha de Vencimiento (solo para CRÉDITO) */}
        {tipoVenta === 'CREDITO' && (
          <View style={[styles.fieldGroup, { zIndex: 0 }]}>
            <Text style={styles.label}>Fecha de Vencimiento *</Text>
            <TextInput
              style={[
                styles.input,
                getError('fechaVencimiento') && styles.inputError
              ]}
              value={fechaVencimiento}
              onChangeText={(text) => {
                setFechaVencimiento(text);
                if (getError('fechaVencimiento')) clearFieldError('fechaVencimiento');
              }}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#9CA3AF"
              editable={!loading && !ventaExitosa}
            />
            {getError('fechaVencimiento') && (
              <Text style={styles.errorText}>{getError('fechaVencimiento')}</Text>
            )}
            <Text style={styles.helpText}>Formato: Año-Mes-Día (ejemplo: 2024-12-31)</Text>
          </View>
        )}

        {/* Formulario Cliente Nuevo */}
        {esClienteNuevo && (
          <View style={styles.clienteNuevoContainer}>
            {/* Fila 1: DNI y Nombres */}
            <View style={styles.formRow}>
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>DNI *</Text>
                <TextInput
                  style={[styles.input, getError('clienteNuevoDni') && styles.inputError]}
                  value={clienteNuevoDni}
                  onChangeText={(text) => {
                    setClienteNuevoDni(text.replace(/[^0-9]/g, ''));
                    if (getError('clienteNuevoDni')) clearFieldError('clienteNuevoDni');
                  }}
                  placeholder="DNI (8 dígitos)"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  maxLength={8}
                  editable={!loading && !ventaExitosa}
                />
                {getError('clienteNuevoDni') && (
                  <Text style={styles.errorText}>{getError('clienteNuevoDni')}</Text>
                )}
              </View>
              
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Nombres *</Text>
                <TextInput
                  style={[styles.input, getError('clienteNuevoNombres') && styles.inputError]}
                  value={clienteNuevoNombres}
                  onChangeText={(text) => {
                    setClienteNuevoNombres(text);
                    if (getError('clienteNuevoNombres')) clearFieldError('clienteNuevoNombres');
                  }}
                  placeholder="Nombres"
                  placeholderTextColor="#9CA3AF"
                  editable={!loading && !ventaExitosa}
                />
                {getError('clienteNuevoNombres') && (
                  <Text style={styles.errorText}>{getError('clienteNuevoNombres')}</Text>
                )}
              </View>
            </View>
            
            {/* Fila 2: Apellido Paterno y Materno */}
            <View style={styles.formRow}>
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Apellido Paterno *</Text>
                <TextInput
                  style={[styles.input, getError('clienteNuevoApellidoPaterno') && styles.inputError]}
                  value={clienteNuevoApellidoPaterno}
                  onChangeText={(text) => {
                    setClienteNuevoApellidoPaterno(text);
                    if (getError('clienteNuevoApellidoPaterno')) clearFieldError('clienteNuevoApellidoPaterno');
                  }}
                  placeholder="Apellido paterno"
                  placeholderTextColor="#9CA3AF"
                  editable={!loading && !ventaExitosa}
                />
                {getError('clienteNuevoApellidoPaterno') && (
                  <Text style={styles.errorText}>{getError('clienteNuevoApellidoPaterno')}</Text>
                )}
              </View>
              
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Apellido Materno</Text>
                <TextInput
                  style={styles.input}
                  value={clienteNuevoApellidoMaterno}
                  onChangeText={setClienteNuevoApellidoMaterno}
                  placeholder="(Opcional)"
                  placeholderTextColor="#9CA3AF"
                  editable={!loading && !ventaExitosa}
                />
              </View>
            </View>
            
            {/* Fila 3: Teléfono */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Teléfono (9 dígitos)</Text>
              <TextInput
                style={[styles.input, getError('clienteNuevoTelefono') && styles.inputError]}
                value={clienteNuevoTelefono}
                onChangeText={(text) => {
                  setClienteNuevoTelefono(text.replace(/[^0-9]/g, ''));
                  if (getError('clienteNuevoTelefono')) clearFieldError('clienteNuevoTelefono');
                }}
                placeholder="Teléfono (opcional)"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
                maxLength={9}
                editable={!loading && !ventaExitosa}
              />
              {getError('clienteNuevoTelefono') && (
                <Text style={styles.errorText}>{getError('clienteNuevoTelefono')}</Text>
              )}
            </View>
          </View>
        )}

        {/* Formulario Cliente Nuevo Crédito */}
        {esClienteCreditoNuevo && (
          <View style={styles.clienteNuevoContainer}>
            {/* Nombre/Entidad */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nombre / Entidad *</Text>
              <TextInput
                style={[styles.input, getError('clienteCreditoNuevoNombre') && styles.inputError]}
                value={clienteCreditoNuevoNombre}
                onChangeText={(text) => {
                  setClienteCreditoNuevoNombre(text);
                  if (getError('clienteCreditoNuevoNombre')) clearFieldError('clienteCreditoNuevoNombre');
                }}
                placeholder="Ej: Restaurante Bitel, Juan Pérez, etc."
                placeholderTextColor="#9CA3AF"
                editable={!loading && !ventaExitosa}
              />
              {getError('clienteCreditoNuevoNombre') && (
                <Text style={styles.errorText}>{getError('clienteCreditoNuevoNombre')}</Text>
              )}
            </View>
            
            {/* Teléfono con código de país */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Teléfono (WhatsApp) *</Text>
              <TextInput
                style={[styles.input, getError('clienteCreditoNuevoTelefono') && styles.inputError]}
                value={clienteCreditoNuevoTelefono}
                onChangeText={(text) => {
                  // Mantener el +51 y solo permitir números después
                  if (text.startsWith('+51')) {
                    const numeros = text.slice(3).replace(/[^0-9]/g, '');
                    setClienteCreditoNuevoTelefono('+51' + numeros);
                  } else if (text === '+5' || text === '+') {
                    setClienteCreditoNuevoTelefono('+51');
                  }
                  if (getError('clienteCreditoNuevoTelefono')) clearFieldError('clienteCreditoNuevoTelefono');
                }}
                placeholder="+51997207410"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
                maxLength={12}
                editable={!loading && !ventaExitosa}
              />
              {getError('clienteCreditoNuevoTelefono') && (
                <Text style={styles.errorText}>{getError('clienteCreditoNuevoTelefono')}</Text>
              )}
              <Text style={styles.helpText}>Formato: +51 seguido de 9 dígitos (para WhatsApp)</Text>
            </View>
          </View>
        )}

        {/* Agregar Productos */}
        <View style={[styles.fieldGroup, { zIndex: 100 }]}>
          <Text style={styles.label}>Agregar Productos</Text>
          <View style={styles.autocompleteContainer}>
            <TextInput
              style={[styles.input, getError('productos') && styles.inputError]}
              value={busquedaProducto}
              onChangeText={(text) => {
                setBusquedaProducto(text);
                setMostrarProductos(text.length > 0);
                if (getError('productos')) clearFieldError('productos');
              }}
              placeholder="Buscar producto por nombre"
              placeholderTextColor="#9CA3AF"
              editable={!loading && !ventaExitosa}
            />
            {getError('productos') && (
              <Text style={styles.errorText}>{getError('productos')}</Text>
            )}
            {mostrarProductos && productosFiltrados.length > 0 && (
              <View style={styles.autocompleteList} pointerEvents={(loading || ventaExitosa) ? 'none' : 'auto'}>
                <ScrollView
                  nestedScrollEnabled={true}
                  scrollEnabled={true}
                  keyboardShouldPersistTaps="always"
                  showsVerticalScrollIndicator={true}
                >
                  {productosFiltrados.slice(0, 20).map(producto => (
                    <TouchableOpacity
                      key={producto.id}
                      style={styles.autocompleteItem}
                      onPress={() => agregarProducto(producto)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.productoAutoItem}>
                        <Text style={styles.autocompleteText}>{producto.nombre}</Text>
                        <Text style={styles.productoAutoInfo}>
                          Stock: {producto.stockActual} | S/ {producto.precio.toFixed(2)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        {/* Lista de Productos Agregados */}
        {productosVenta.length > 0 && (
          <View style={[styles.productosAgregadosContainer, { zIndex: 0 }]}>
            <Text style={styles.productosAgregadosTitle}>Productos en la Venta</Text>
            {productosVenta.map(producto => (
              <View key={producto.productoId} style={styles.productoCard}>
                <View style={styles.productoCardHeader}>
                  <Text style={styles.productoNombre}>{producto.productoNombre}</Text>
                  <TouchableOpacity
                    onPress={() => eliminarProducto(producto.productoId)}
                    style={styles.eliminarButton}
                    disabled={loading || ventaExitosa}
                  >
                    <Ionicons name="trash" size={18} color={(loading || ventaExitosa) ? '#9CA3AF' : '#EF4444'} />
                  </TouchableOpacity>
                </View>
                <View style={styles.productoCardBody}>
                  <View style={styles.cantidadContainer}>
                    <Text style={styles.cantidadLabel}>Cantidad:</Text>
                    <TextInput
                      style={styles.cantidadInput}
                      value={producto.cantidad.toString()}
                      onChangeText={(text) => actualizarCantidad(producto.productoId, text.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      editable={!loading && !ventaExitosa}
                    />
                  </View>
                  <View style={styles.precioContainer}>
                    <Text style={styles.precioLabel}>P. Unit.:</Text>
                    <Text style={styles.precioValor}>S/ {producto.precioUnitario.toFixed(2)}</Text>
                  </View>
                </View>
                <View style={styles.subtotalContainer}>
                  <Text style={styles.subtotalLabel}>Subtotal:</Text>
                  <Text style={styles.subtotalValor}>S/ {producto.subtotal.toFixed(2)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Total */}
        {productosVenta.length > 0 && (
          <View style={styles.totalContainer}>
            <Text style={styles.totalLabel}>TOTAL A PAGAR</Text>
            <Text style={styles.totalValor}>S/ {total.toFixed(2)}</Text>
          </View>
        )}

        <View style={{ height: 400 }} />
      </ScrollView>

      {/* Botones Fijos */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.button, styles.cancelButton, (loading || ventaExitosa) && styles.cancelButtonDisabled]}
          onPress={() => {
            limpiarFormulario();
            router.replace('/(admin)/ventas');
          }}
          disabled={loading || ventaExitosa}
        >
          <Text style={[styles.cancelButtonText, (loading || ventaExitosa) && styles.cancelButtonTextDisabled]}>Cancelar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.saveButton, (loading || ventaExitosa) && styles.saveButtonDisabled]}
          onPress={guardarVenta}
          disabled={loading || ventaExitosa}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>Guardar Venta</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Toast de éxito */}
      {showSuccessToast && (
        <Animated.View style={[styles.successToast, { transform: [{ translateY: slideAnim }] }]}>
          <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
          <Text style={styles.successToastText}>Venta registrada correctamente</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EFEFEF',
    paddingTop: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  fieldGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  autocompleteContainer: {
    position: 'relative',
    zIndex: 1000,
  },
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
  inputDisabled: {
    backgroundColor: '#F3F4F6',
    color: '#9CA3AF',
  },
  autocompleteList: {
    position: 'absolute',
    top: 45,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    maxHeight: 200,
    zIndex: 2000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  autocompleteItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  autocompleteText: {
    fontSize: 14,
    color: '#111827',
  },
  productoAutoItem: {
    flex: 1,
  },
  productoAutoInfo: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  productosAgregadosContainer: {
    marginTop: 8,
    zIndex: 0,
  },
  productosAgregadosTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#315762',
    marginBottom: 12,
  },
  productoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  productoCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  productoNombre: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  eliminarButton: {
    padding: 4,
  },
  productoCardBody: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  cantidadContainer: {
    flex: 1,
  },
  cantidadLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  cantidadInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  precioContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  precioLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  precioValor: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginTop: 2,
  },
  subtotalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  subtotalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  subtotalValor: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#10B981',
  },
  totalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#10B981',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#374151',
    letterSpacing: 0.5,
  },
  totalValor: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#10B981',
  },
  footer: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
  },
  cancelButtonDisabled: {
    opacity: 0.5,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  cancelButtonTextDisabled: {
    color: '#9CA3AF',
  },
  saveButton: {
    backgroundColor: '#315762',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  toggleContainer: {
    marginBottom: 16,
    zIndex: 0,
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleText: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '500',
  },
  tipoVentaContainer: {
    marginBottom: 16,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  tipoVentaLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  tipoVentaButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  tipoVentaButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#315762',
    backgroundColor: '#FFFFFF',
  },
  tipoVentaButtonActive: {
    backgroundColor: '#315762',
  },
  tipoVentaButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#315762',
  },
  tipoVentaButtonTextActive: {
    color: '#FFFFFF',
  },
  helpText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
  clienteNuevoContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    zIndex: 0,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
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
  inputError: {
    borderWidth: 2,
    borderColor: '#EF4444',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 4,
  },
});

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import { useFormValidation } from '@/hooks/useFormValidation';

type TipoEgreso = 'COMPRA_PRODUCTOS' | 'SUELDO_EMPLEADO' | 'SERVICIOS' | 'OTROS';

interface Empleado {
  id: number;
  dni: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  nombreCompleto: string;
  telefono?: string;
  direccion?: string;
  email?: string;
  fechaNacimiento?: string;
  sueldo: number;
  activo: boolean;
}

interface Producto {
  id: number;
  nombre: string;
  precio: number;
  stockActual: number;
  tipo: string;
}

interface ProductoCompra {
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

interface NuevoEgresoProps {
  visible: boolean;
  onClose: () => void;
  onEgresoGuardado: () => void;
}

export default function NuevoEgreso({ visible, onClose, onEgresoGuardado }: NuevoEgresoProps) {
  const { user } = useAuth();
  const { getError, setFieldError, clearFieldError, clearAllErrors } = useFormValidation();
  
  // Estado del formulario
  const [tipoSeleccionado, setTipoSeleccionado] = useState<TipoEgreso>('COMPRA_PRODUCTOS');
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [fechaEgreso, setFechaEgreso] = useState(new Date());
  const [mostrarPickerFecha, setMostrarPickerFecha] = useState(false);
  const [guardando, setGuardando] = useState(false);
  
  // Estado para sueldos
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState<number | null>(null);
  const [mesPago, setMesPago] = useState('');
  const [cargandoEmpleados, setCargandoEmpleados] = useState(false);
  const [searchEmpleado, setSearchEmpleado] = useState('');
  const [esEmpleadoNuevo, setEsEmpleadoNuevo] = useState(false);
  const [empleadoNuevoNombre, setEmpleadoNuevoNombre] = useState('');
  const [empleadoNuevoSueldo, setEmpleadoNuevoSueldo] = useState('');
  
  // Estado para compras
  const [productos, setProductos] = useState<Producto[]>([]);
  const [productosCompra, setProductosCompra] = useState<ProductoCompra[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [searchProducto, setSearchProducto] = useState('');

  // Limpiar errores cuando el modal se cierre
  useEffect(() => {
    if (!visible) {
      clearAllErrors();
    }
  }, [visible]);

  // Cargar empleados activos
  useEffect(() => {
    if (visible && tipoSeleccionado === 'SUELDO_EMPLEADO') {
      cargarEmpleados();
    }
  }, [visible, tipoSeleccionado]);

  // Cargar productos activos
  useEffect(() => {
    if (visible && tipoSeleccionado === 'COMPRA_PRODUCTOS') {
      cargarProductos();
    }
  }, [visible, tipoSeleccionado]);

  const cargarEmpleados = async () => {
    setCargandoEmpleados(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EMPLEADOS_ACTIVOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('Empleados cargados:', data);
        console.log('Cantidad de empleados:', data.length);
        if (data.length > 0) {
          console.log('Primer empleado ejemplo:', data[0]);
        }
        setEmpleados(data);
      }
    } catch (error) {
      console.error('Error al cargar empleados:', error);
    } finally {
      setCargandoEmpleados(false);
    }
  };

  const cargarProductos = async () => {
    setCargandoProductos(true);
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PRODUCTOS_ACTIVOS}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const productosDisponibles = data.filter((p: any) => p.stockActual > 0);
        setProductos(productosDisponibles);
      }
    } catch (error) {
      console.error('Error al cargar productos:', error);
    } finally {
      setCargandoProductos(false);
    }
  };

  const formatearFechaInput = (fecha: Date) => {
    const año = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${año}-${mes}-${dia}`;
  };

  const formatearFechaParaMostrar = (fecha: Date) => {
    return fecha.toLocaleDateString('es-PE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const handleFechaWeb = (e: any) => {
    const fechaSeleccionada = new Date(e.target.value + 'T00:00:00');
    setFechaEgreso(fechaSeleccionada);
  };

  const onChangeFecha = (event: any, selectedDate?: Date) => {
    setMostrarPickerFecha(false);
    if (selectedDate) {
      setFechaEgreso(selectedDate);
    }
  };

  const handleCambioTipo = (tipo: TipoEgreso) => {
    setTipoSeleccionado(tipo);
    // Limpiar campos al cambiar tipo
    setDescripcion('');
    setMonto('');
    setEmpleadoSeleccionado(null);
    setMesPago('');
    setSearchEmpleado('');
    setProductosCompra([]);
    setSearchProducto('');
    setEsEmpleadoNuevo(false);
  };

  const handleSeleccionarEmpleado = (empleado: Empleado) => {
    setEmpleadoSeleccionado(empleado.id);
    setMonto(empleado.sueldo.toString());
    setSearchEmpleado('');
    
    // Limpiar error de empleado cuando se selecciona uno
    if (getError('empleado')) {
      clearFieldError('empleado');
    }
  };

  const getEmpleadoSeleccionado = () => {
    return empleados.find(e => e.id === empleadoSeleccionado);
  };

  const getEmpleadosFiltrados = () => {
    if (!searchEmpleado.trim()) return [];
    console.log('=== DEBUG BÚSQUEDA EMPLEADOS ===');
    console.log('Total empleados disponibles:', empleados.length);
    console.log('Texto de búsqueda:', searchEmpleado);
    console.log('Todos los empleados:', empleados);
    const filtrados = empleados.filter(emp => {
      const nombreCompleto = emp.nombreCompleto?.toLowerCase() || '';
      const busqueda = searchEmpleado.toLowerCase();
      const coincide = nombreCompleto.includes(busqueda);
      console.log(`Empleado: ${emp.nombreCompleto} - Coincide: ${coincide}`);
      return coincide;
    }).slice(0, 3);
    console.log('Empleados filtrados:', filtrados);
    console.log('================================');
    return filtrados;
  };

  const getProductosFiltrados = () => {
    if (!searchProducto.trim()) return [];
    return productos.filter(prod => 
      prod.nombre.toLowerCase().includes(searchProducto.toLowerCase())
    ).slice(0, 3);
  };

  const agregarProducto = (producto: Producto) => {
    const existe = productosCompra.find(p => p.productoId === producto.id);
    if (existe) {
      Alert.alert('Info', 'Este producto ya está agregado. Puedes modificar la cantidad.');
      return;
    }

    const nuevoProducto: ProductoCompra = {
      productoId: producto.id,
      productoNombre: producto.nombre,
      cantidad: 1,
      precioUnitario: producto.precio,
      subtotal: producto.precio,
    };

    setProductosCompra([...productosCompra, nuevoProducto]);
    setSearchProducto('');
    actualizarMontoTotal([...productosCompra, nuevoProducto]);
    
    // Limpiar error de productos cuando se agrega uno
    if (getError('productos')) {
      clearFieldError('productos');
    }
  };

  const actualizarCantidadProducto = (productoId: number, nuevaCantidad: string) => {
    const cantidad = parseInt(nuevaCantidad) || 0;
    const productosActualizados = productosCompra.map(p =>
      p.productoId === productoId
        ? { ...p, cantidad, subtotal: p.precioUnitario * cantidad }
        : p
    );
    setProductosCompra(productosActualizados);
    actualizarMontoTotal(productosActualizados);
  };

  const eliminarProducto = (productoId: number) => {
    const productosActualizados = productosCompra.filter(p => p.productoId !== productoId);
    setProductosCompra(productosActualizados);
    actualizarMontoTotal(productosActualizados);
  };

  const actualizarMontoTotal = (productos: ProductoCompra[]) => {
    const total = productos.reduce((sum, p) => sum + p.subtotal, 0);
    setMonto(total.toFixed(2));
  };

  const limpiarFormulario = () => {
    setTipoSeleccionado('COMPRA_PRODUCTOS');
    setDescripcion('');
    setMonto('');
    setFechaEgreso(new Date());
    setEmpleadoSeleccionado(null);
    setMesPago('');
    setSearchEmpleado('');
    setProductosCompra([]);
    setSearchProducto('');
    setEsEmpleadoNuevo(false);
    setEmpleadoNuevoNombre('');
    setEmpleadoNuevoSueldo('');
  };

  const validarFormulario = () => {
    clearAllErrors();
    let hasErrors = false;

    if (tipoSeleccionado === 'SUELDO_EMPLEADO') {
      if (esEmpleadoNuevo) {
        if (!empleadoNuevoNombre.trim()) {
          setFieldError('empleadoNuevoNombre', 'El nombre del empleado es obligatorio');
          hasErrors = true;
        }
        if (!empleadoNuevoSueldo.trim() || parseFloat(empleadoNuevoSueldo) <= 0) {
          setFieldError('empleadoNuevoSueldo', 'El sueldo debe ser mayor a 0');
          hasErrors = true;
        }
      } else if (!empleadoSeleccionado) {
        setFieldError('empleado', 'Debe seleccionar un empleado');
        hasErrors = true;
      }
      if (!mesPago.trim()) {
        setFieldError('mesPago', 'Debe especificar el mes de pago');
        hasErrors = true;
      }
    } else if (tipoSeleccionado === 'COMPRA_PRODUCTOS') {
      if (productosCompra.length === 0) {
        setFieldError('productos', 'Debe agregar al menos un producto');
        hasErrors = true;
      }
      if (!descripcion.trim()) {
        setFieldError('descripcion', 'La descripción es obligatoria');
        hasErrors = true;
      }
    } else {
      if (!descripcion.trim()) {
        setFieldError('descripcion', 'La descripción es obligatoria');
        hasErrors = true;
      }
    }

    if (!monto.trim()) {
      setFieldError('monto', 'El monto es obligatorio');
      hasErrors = true;
    } else {
      const montoNumerico = parseFloat(monto);
      if (isNaN(montoNumerico) || montoNumerico <= 0) {
        setFieldError('monto', 'El monto debe ser un número positivo');
        hasErrors = true;
      }
    }

    return !hasErrors;
  };

  const guardarEgreso = async () => {
    if (!validarFormulario()) {
      return;
    }

    setGuardando(true);

    try {
      // Formatear fecha como LocalDateTime (YYYY-MM-DDTHH:mm:ss)
      const fechaISO = fechaEgreso.toISOString().split('.')[0]; // Elimina los milisegundos

      // Generar descripción automática para sueldos
      let descripcionFinal = descripcion.trim();
      if (tipoSeleccionado === 'SUELDO_EMPLEADO') {
        if (esEmpleadoNuevo) {
          descripcionFinal = `Pago de sueldo - ${empleadoNuevoNombre} - ${mesPago}`;
        } else {
          const empleado = getEmpleadoSeleccionado();
          descripcionFinal = `Pago de sueldo - ${empleado?.nombreCompleto} - ${mesPago}`;
        }
      } else if (tipoSeleccionado === 'COMPRA_PRODUCTOS') {
        const resumenProductos = productosCompra.map(p => `${p.cantidad}x ${p.productoNombre}`).join(', ');
        descripcionFinal = `${descripcion.trim()} - Productos: ${resumenProductos}`;
      }

      const egresoData = {
        fechaEgreso: fechaISO,
        descripcion: descripcionFinal,
        monto: parseFloat(monto),
        tipo: tipoSeleccionado,
      };

      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.EGRESOS}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.token}`,
        },
        body: JSON.stringify(egresoData),
      });

      if (!response.ok) {
        throw new Error('Error al guardar el egreso');
      }

      Alert.alert('Éxito', 'Egreso registrado correctamente', [
        {
          text: 'OK',
          onPress: () => {
            limpiarFormulario();
            onEgresoGuardado();
            onClose();
          },
        },
      ]);
    } catch (error) {
      console.error('Error al guardar egreso:', error);
      Alert.alert('Error', 'No se pudo guardar el egreso. Intente nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  const getTipoLabel = (tipo: TipoEgreso) => {
    switch (tipo) {
      case 'COMPRA_PRODUCTOS':
        return 'Compra';
      case 'SUELDO_EMPLEADO':
        return 'Sueldo';
      case 'SERVICIOS':
        return 'Servicio';
      case 'OTROS':
        return 'Otros';
    }
  };

  const getTipoIcon = (tipo: TipoEgreso) => {
    switch (tipo) {
      case 'COMPRA_PRODUCTOS':
        return 'cart';
      case 'SUELDO_EMPLEADO':
        return 'cash';
      case 'SERVICIOS':
        return 'build';
      case 'OTROS':
        return 'ellipsis-horizontal';
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['bottom']}>
        {/* Header personalizado */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="arrow-back" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.title}>Registrar Egreso</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Contenido del formulario */}
        <ScrollView style={styles.body}>
          <View style={styles.formContainer}>
            {/* Tipo de Egreso */}
            <View>
              <Text style={styles.label}>Tipo de Egreso *</Text>
              <View style={styles.tipoButtons}>
                {['COMPRA_PRODUCTOS', 'SUELDO_EMPLEADO', 'SERVICIOS', 'OTROS'].map((tipo) => (
                  <TouchableOpacity
                    key={tipo}
                    style={[
                      styles.tipoBtn,
                      tipoSeleccionado === tipo && styles.tipoBtnActive,
                    ]}
                    onPress={() => handleCambioTipo(tipo as TipoEgreso)}
                  >
                    <Ionicons
                      name={getTipoIcon(tipo as TipoEgreso) as any}
                      size={20}
                      color={tipoSeleccionado === tipo ? '#FFFFFF' : '#315762'}
                    />
                    <Text
                      style={[
                        styles.tipoBtnText,
                        tipoSeleccionado === tipo && styles.tipoBtnTextActive,
                      ]}
                    >
                      {getTipoLabel(tipo as TipoEgreso)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Campos dinámicos según tipo */}
            {tipoSeleccionado === 'SUELDO_EMPLEADO' ? (
              <>
                {/* Selector de Empleado */}
                <View style={{ zIndex: 10 }}>
                  <Text style={styles.label}>Empleado *</Text>
                  {!esEmpleadoNuevo && empleadoSeleccionado ? (
                    <View style={styles.empleadoSeleccionado}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.empleadoNombre}>
                          {getEmpleadoSeleccionado()?.nombreCompleto}
                        </Text>
                        <Text style={styles.empleadoCargo}>
                          DNI: {getEmpleadoSeleccionado()?.dni}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => setEmpleadoSeleccionado(null)}>
                        <Ionicons name="close-circle" size={24} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ) : !esEmpleadoNuevo ? (
                    <>
                      {cargandoEmpleados ? (
                        <View style={styles.loadingContainer}>
                          <ActivityIndicator size="small" color="#315762" />
                          <Text style={styles.loadingText}>Cargando empleados...</Text>
                        </View>
                      ) : (
                        <>
                          <TextInput
                            style={[styles.input, getError('empleado') && styles.inputError]}
                            placeholder="Buscar empleado..."
                            placeholderTextColor="#9CA3AF"
                            value={searchEmpleado}
                            onChangeText={(texto) => {
                              setSearchEmpleado(texto);
                              console.log('Buscando:', texto, 'Total empleados:', empleados.length);
                              if (getError('empleado')) clearFieldError('empleado');
                            }}
                          />
                          {getError('empleado') && (
                            <Text style={styles.errorText}>{getError('empleado')}</Text>
                          )}
                          {searchEmpleado.trim() && (
                            <ScrollView style={styles.empleadosLista} nestedScrollEnabled>
                              {getEmpleadosFiltrados().length > 0 ? (
                                getEmpleadosFiltrados().map((emp) => (
                                  <TouchableOpacity
                                    key={emp.id}
                                    style={styles.empleadoItem}
                                    onPress={() => handleSeleccionarEmpleado(emp)}
                                  >
                                    <View style={{ flex: 1 }}>
                                      <Text style={styles.empleadoNombre}>{emp.nombreCompleto}</Text>
                                      <Text style={styles.empleadoCargo}>DNI: {emp.dni}</Text>
                                    </View>
                                    <Text style={styles.empleadoSueldo}>S/ {emp.sueldo.toFixed(2)}</Text>
                                  </TouchableOpacity>
                                ))
                              ) : (
                                <Text style={styles.noResultados}>No se encontraron empleados</Text>
                              )}
                            </ScrollView>
                          )}
                        </>
                      )}
                    </>
                  ) : null}
                </View>

                {/* Toggle Empleado Nuevo */}
                <View style={styles.toggleContainer}>
                  <TouchableOpacity
                    style={styles.toggleButton}
                    onPress={() => {
                      setEsEmpleadoNuevo(!esEmpleadoNuevo);
                      if (!esEmpleadoNuevo) {
                        setSearchEmpleado('');
                        setEmpleadoSeleccionado(null);
                        setMonto('');
                      } else {
                        setEmpleadoNuevoNombre('');
                        setEmpleadoNuevoSueldo('');
                        setMonto('');
                      }
                    }}
                  >
                    <Ionicons
                      name={esEmpleadoNuevo ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={esEmpleadoNuevo ? '#315762' : '#9CA3AF'}
                    />
                    <Text style={styles.toggleText}>Empleado Nuevo</Text>
                  </TouchableOpacity>
                </View>

                {/* Formulario Empleado Nuevo */}
                {esEmpleadoNuevo && (
                  <>
                    <View>
                      <Text style={styles.label}>Nombre Completo *</Text>
                      <TextInput
                        style={[styles.input, getError('empleadoNuevoNombre') && styles.inputError]}
                        placeholder="Nombre completo del empleado"
                        placeholderTextColor="#9CA3AF"
                        value={empleadoNuevoNombre}
                        onChangeText={(text) => {
                          setEmpleadoNuevoNombre(text);
                          if (getError('empleadoNuevoNombre')) clearFieldError('empleadoNuevoNombre');
                        }}
                      />
                      {getError('empleadoNuevoNombre') && (
                        <Text style={styles.errorText}>{getError('empleadoNuevoNombre')}</Text>
                      )}
                    </View>

                    <View>
                      <Text style={styles.label}>Sueldo (S/) *</Text>
                      <TextInput
                        style={[styles.input, getError('empleadoNuevoSueldo') && styles.inputError]}
                        placeholder="0.00"
                        placeholderTextColor="#9CA3AF"
                        value={empleadoNuevoSueldo}
                        onChangeText={(text) => {
                          setEmpleadoNuevoSueldo(text);
                          setMonto(text);
                          if (getError('empleadoNuevoSueldo')) clearFieldError('empleadoNuevoSueldo');
                        }}
                        keyboardType="decimal-pad"
                      />
                      {getError('empleadoNuevoSueldo') && (
                        <Text style={styles.errorText}>{getError('empleadoNuevoSueldo')}</Text>
                      )}
                    </View>
                  </>
                )}

                {/* Mes de Pago */}
                <View>
                  <Text style={styles.label}>Mes de Pago *</Text>
                  <TextInput
                    style={[styles.input, getError('mesPago') && styles.inputError]}
                    placeholder="Ej: Enero 2026"
                    placeholderTextColor="#9CA3AF"
                    value={mesPago}
                    onChangeText={(text) => {
                      setMesPago(text);
                      if (getError('mesPago')) clearFieldError('mesPago');
                    }}
                  />
                  {getError('mesPago') && (
                    <Text style={styles.errorText}>{getError('mesPago')}</Text>
                  )}
                </View>
              </>
            ) : tipoSeleccionado === 'COMPRA_PRODUCTOS' ? (
              <>
                {/* Descripción */}
                <View>
                  <Text style={styles.label}>Descripción de la compra *</Text>
                  <TextInput
                    style={[styles.input, getError('descripcion') && styles.inputError]}
                    placeholder="Ej: Compra de bidones y productos"
                    placeholderTextColor="#9CA3AF"
                    value={descripcion}
                    onChangeText={(text) => {
                      setDescripcion(text);
                      if (getError('descripcion')) clearFieldError('descripcion');
                    }}
                  />
                  {getError('descripcion') && (
                    <Text style={styles.errorText}>{getError('descripcion')}</Text>
                  )}
                </View>

                {/* Selector de Productos */}
                <View style={{ zIndex: 10 }}>
                  <Text style={styles.label}>Agregar Productos</Text>
                  {cargandoProductos ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="small" color="#315762" />
                      <Text style={styles.loadingText}>Cargando productos...</Text>
                    </View>
                  ) : (
                    <>
                      <TextInput
                        style={[styles.input, getError('productos') && styles.inputError]}
                        placeholder="Buscar producto..."
                        placeholderTextColor="#9CA3AF"
                        value={searchProducto}
                        onChangeText={(text) => {
                          setSearchProducto(text);
                          if (getError('productos')) clearFieldError('productos');
                        }}
                      />
                      {getError('productos') && (
                        <Text style={styles.errorText}>{getError('productos')}</Text>
                      )}
                      {searchProducto.trim() && (
                        <ScrollView style={styles.productosLista} nestedScrollEnabled>
                          {getProductosFiltrados().length > 0 ? (
                            getProductosFiltrados().map((prod) => (
                              <TouchableOpacity
                                key={prod.id}
                                style={styles.productoItem}
                                onPress={() => agregarProducto(prod)}
                              >
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.productoNombre}>{prod.nombre}</Text>
                                  <Text style={styles.productoStock}>Stock: {prod.stockActual}</Text>
                                </View>
                                <Text style={styles.productoPrecio}>S/ {prod.precio.toFixed(2)}</Text>
                              </TouchableOpacity>
                            ))
                          ) : (
                            <Text style={styles.noResultados}>No se encontraron productos</Text>
                          )}
                        </ScrollView>
                      )}
                    </>
                  )}
                </View>

                {/* Lista de Productos Seleccionados */}
                {productosCompra.length > 0 && (
                  <View style={styles.productosSeleccionadosContainer}>
                    <Text style={styles.label}>Productos seleccionados</Text>
                    {productosCompra.map((prod) => (
                      <View key={prod.productoId} style={styles.productoSeleccionado}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.productoNombre}>{prod.productoNombre}</Text>
                          <Text style={styles.productoPrecio}>S/ {prod.precioUnitario.toFixed(2)} c/u</Text>
                        </View>
                        <View style={styles.cantidadContainer}>
                          <TextInput
                            style={styles.cantidadInput}
                            value={prod.cantidad.toString()}
                            onChangeText={(texto) => actualizarCantidadProducto(prod.productoId, texto)}
                            keyboardType="numeric"
                          />
                        </View>
                        <Text style={styles.subtotal}>S/ {prod.subtotal.toFixed(2)}</Text>
                        <TouchableOpacity onPress={() => eliminarProducto(prod.productoId)}>
                          <Ionicons name="trash" size={20} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </>
            ) : (
              /* Descripción para otros tipos */
              <View>
                <Text style={styles.label}>Descripción *</Text>
                <TextInput
                  style={[
                    styles.input, 
                    styles.inputMultiline,
                    getError('descripcion') && styles.inputError
                  ]}
                  placeholder="Ej: Compra de 20 bidones de agua"
                  placeholderTextColor="#9CA3AF"
                  value={descripcion}
                  onChangeText={(text) => {
                    setDescripcion(text);
                    if (getError('descripcion')) clearFieldError('descripcion');
                  }}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
                {getError('descripcion') && (
                  <Text style={styles.errorText}>{getError('descripcion')}</Text>
                )}
              </View>
            )}

            {/* Monto */}
            <View>
              <Text style={styles.label}>
                Monto (S/) * {tipoSeleccionado === 'COMPRA_PRODUCTOS' && productosCompra.length > 0 && '(Calculado automáticamente)'}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  (tipoSeleccionado === 'COMPRA_PRODUCTOS' && productosCompra.length > 0) && styles.inputDisabled,
                  getError('monto') && styles.inputError
                ]}
                placeholder="0.00"
                placeholderTextColor="#9CA3AF"
                value={monto}
                onChangeText={(text) => {
                  setMonto(text);
                  if (getError('monto')) clearFieldError('monto');
                }}
                keyboardType="decimal-pad"
                editable={
                  tipoSeleccionado !== 'COMPRA_PRODUCTOS' || productosCompra.length === 0
                }
              />
              {getError('monto') && (
                <Text style={styles.errorText}>{getError('monto')}</Text>
              )}
            </View>

            {/* Fecha */}
            <View>
              <Text style={styles.label}>Fecha</Text>
              {Platform.OS === 'web' ? (
                <View style={styles.input}>
                  <input
                    type="date"
                    value={formatearFechaInput(fechaEgreso)}
                    onChange={handleFechaWeb}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#111827',
                      fontSize: '15px',
                      outline: 'none',
                      width: '100%',
                    }}
                  />
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.input}
                  onPress={() => setMostrarPickerFecha(true)}
                >
                  <Text style={{ color: '#111827' }}>
                    {formatearFechaParaMostrar(fechaEgreso)}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ScrollView>

        {/* DatePicker para móvil */}
        {Platform.OS !== 'web' && mostrarPickerFecha && (
          <DateTimePicker
            value={fechaEgreso}
            mode="date"
            display="default"
            onChange={onChangeFecha}
          />
        )}

        {/* Botones de acción */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.btnCancelar}
            onPress={onClose}
            disabled={guardando}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btnGuardar, guardando && styles.btnGuardarDisabled]}
            onPress={guardarEgreso}
            disabled={guardando}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Text style={styles.btnGuardarText}>
              {guardando ? 'Guardando...' : 'Guardar Egreso'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#315762',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
  },
  formContainer: {
    padding: 16,
    gap: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
  },
  inputMultiline: {
    height: 80,
    textAlignVertical: 'top',
  },
  tipoButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tipoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: 110,
  },
  tipoBtnActive: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  tipoBtnText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#315762',
  },
  tipoBtnTextActive: {
    color: '#FFFFFF',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  btnCancelar: {
    flex: 1,
    backgroundColor: '#E5E7EB',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnCancelarText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
  btnGuardar: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 14,
  },
  btnGuardarDisabled: {
    opacity: 0.6,
  },
  btnGuardarText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
  },
  empleadoSeleccionado: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#315762',
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  empleadosLista: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    maxHeight: 180,
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  empleadoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  empleadoNombre: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  empleadoCargo: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  empleadoSueldo: {
    fontSize: 14,
    fontWeight: '600',
    color: '#315762',
  },
  noResultados: {
    padding: 16,
    textAlign: 'center',
    color: '#9CA3AF',
    fontSize: 14,
  },
  toggleContainer: {
    marginVertical: 8,
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#374151',
  },
  inputDisabled: {
    backgroundColor: '#F3F4F6',
    color: '#9CA3AF',
  },
  productosLista: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    maxHeight: 180,
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  productoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  productoNombre: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  productoStock: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  productoPrecio: {
    fontSize: 14,
    fontWeight: '600',
    color: '#315762',
  },
  productosSeleccionadosContainer: {
    gap: 8,
  },
  productoSeleccionado: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  cantidadContainer: {
    width: 60,
  },
  cantidadInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 14,
    textAlign: 'center',
    color: '#111827',
  },
  subtotal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#315762',
    minWidth: 70,
    textAlign: 'right',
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

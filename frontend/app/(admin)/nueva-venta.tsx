import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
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
  Platform,
  BackHandler,
  Switch,
  useWindowDimensions,
  KeyboardAvoidingView,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AlContadoIcon, ACreditoIcon } from "@/components/ui/custom-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useVentasRoute } from "@/hooks/use-nueva-venta-route";
import { router, useFocusEffect } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

const noOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {};

interface Cliente {
  id: number;
  nombreCompleto: string;
  telefono?: string;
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
  precioEnvase?: number;
}

interface ItemCarrito {
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  precioInventario: number;
  precioEnvase: number;
  entregaEnvaseVacio: boolean;
  stockActual: number;
}

const limpiarNombre = (nombre: string): string =>
  (nombre || "")
    .split(" ")
    .filter(
      (p) =>
        p !== "-" && p.toLowerCase() !== "na" && p.toLowerCase() !== "null",
    )
    .join(" ")
    .trim();

const normalizarTexto = (texto: string): string =>
  texto.toLowerCase().replace(/\s+/g, "");

const formatToYMD = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const defaultFechaVencimiento = (): string => formatToYMD(new Date());

const sumarDiasLocal = (dias: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return formatToYMD(d);
};

const formatearFechaAmigable = (yyyymmdd: string): string => {
  const [y, m, d] = yyyymmdd.split("-").map(Number);
  const meses = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  return `${d} de ${meses[m - 1]}, ${y}`;
};

// Formateadores locales
const fMonto = (num: number) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);

const fCant = (num: number) => new Intl.NumberFormat("en-US").format(num);

export default function NuevaVentaScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const ventasRoute = useVentasRoute();
  const [tipoVenta, setTipoVenta] = useState<"CONTADO" | "CREDITO">("CONTADO");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clientesCredito, setClientesCredito] = useState<ClienteCredito[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [clienteSeleccionadoId, setClienteSeleccionadoId] = useState<
    number | null
  >(null);
  const [cantidadesTexto, setCantidadesTexto] = useState<
    Record<number, string>
  >({});
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [mostrarClientes, setMostrarClientes] = useState(false);
  const [esClienteNuevo, setEsClienteNuevo] = useState(false);
  const [clienteNuevoNombre, setClienteNuevoNombre] = useState("");
  const [clienteNuevoTelefono, setClienteNuevoTelefono] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState(
    defaultFechaVencimiento,
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [busquedaProducto, setBusquedaProducto] = useState("");
  const [mostrarCatalogo, setMostrarCatalogo] = useState(false);
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [preciosUnitarioTexto, setPreciosUnitarioTexto] = useState<
    Record<number, string>
  >({});
  const [preciosEnvaseTexto, setPreciosEnvaseTexto] = useState<
    Record<number, string>
  >({});
  const [isSaving, setIsSaving] = useState(false);
  const [ventaExitosa, setVentaExitosa] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const stockSlideAnim = useRef(new Animated.Value(-100)).current;
  const [showStockToast, setShowStockToast] = useState(false);
  const [stockToastMsg, setStockToastMsg] = useState("");
  const isSavingRef = useRef(false);
  const ventaExitosaRef = useRef(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const tabWasHiddenRef = useRef(false);
  const clienteNuevoNombreRef = useRef<TextInput>(null);
  const clienteNuevoTelefonoRef = useRef<TextInput>(null);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const doc = document as Document;
    const onVisibilityChange = () => {
      if (doc.visibilityState === "hidden") tabWasHiddenRef.current = true;
    };
    doc.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      doc.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    isSavingRef.current = isSaving;
  }, [isSaving]);
  useEffect(() => {
    ventaExitosaRef.current = ventaExitosa;
  }, [ventaExitosa]);

  useFocusEffect(
    useCallback(() => {
      limpiarFormulario();
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      const onBack = () => {
        if (!isSavingRef.current && !ventaExitosaRef.current) {
          limpiarFormulario();
          router.back();
        }
        return true;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
      return () => sub.remove();
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (tipoVenta === "CONTADO") cargarClientes();
      else cargarClientesCredito();
      cargarProductos();
    }, [tipoVenta]),
  );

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
      ]).start(() => setShowSuccessToast(false));
    }
  }, [showSuccessToast]);

  useEffect(() => {
    if (showStockToast) {
      stockSlideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(stockSlideAnim, {
          toValue: 60,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.delay(2000),
        Animated.timing(stockSlideAnim, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => setShowStockToast(false));
    }
  }, [showStockToast]);

  useEffect(() => {
    if (tipoVenta === "CONTADO") cargarClientes();
    else cargarClientesCredito();
    cargarProductos();
    resetCliente();
  }, [tipoVenta]);

  const cargarClientes = async () => {
    try {
      const data = await apiClient<Cliente[]>(API_ENDPOINTS.CLIENTES_ACTIVOS);
      setClientes(data);
    } catch { }
  };

  const cargarClientesCredito = async () => {
    try {
      const data = await apiClient<ClienteCredito[]>(
        API_ENDPOINTS.CLIENTES_CREDITO_ACTIVOS,
      );
      setClientesCredito(data);
    } catch { }
  };

  const cargarProductos = async () => {
    try {
      const data = await apiClient<any[]>(API_ENDPOINTS.PRODUCTOS_ACTIVOS);
      setProductos(
        data.filter((p) => p.estado === "CARGA" && p.stockActual > 0),
      );
    } catch { }
  };

  const resetCliente = () => {
    setClienteSeleccionadoId(null);
    setBusquedaCliente("");
    setMostrarClientes(false);
    setEsClienteNuevo(false);
    setClienteNuevoNombre("");
    setClienteNuevoTelefono("");
    setFechaVencimiento(defaultFechaVencimiento());
    setShowDatePicker(false);
    limpiarError("cliente");
    limpiarError("fechaVencimiento");
  };

  const seleccionarCliente = (id: number, nombre: string) => {
    setClienteSeleccionadoId(id);
    setBusquedaCliente(nombre);
    setMostrarClientes(false);
    limpiarError("cliente");
  };

  const toggleClienteNuevo = () => {
    const nuevo = !esClienteNuevo;
    setEsClienteNuevo(nuevo);
    if (nuevo) {
      setClienteSeleccionadoId(null);
      setBusquedaCliente("");
      setMostrarClientes(false);
    } else {
      setClienteNuevoNombre("");
      setClienteNuevoTelefono("");
    }
    limpiarError("cliente");
    limpiarError("clienteNuevoNombre");
  };

  const getPrecioEnvase = (p: Producto): number =>
    p.precioEnvase ?? (p.tipo?.toUpperCase().includes("GAS") ? 50.0 : 20.0);

  const agregarAlCarrito = (producto: Producto) => {
    // Cerrar teclado al seleccionar producto en móvil
    if (!esPC) Keyboard.dismiss();

    if (carrito.find((i) => i.productoId === producto.id)) {
      Alert.alert(
        "Ya agregado",
        "Este producto ya está en el carrito. Ajusta la cantidad.",
      );
      return;
    }
    setCarrito((prev) => [
      {
        productoId: producto.id,
        productoNombre: producto.nombre,
        cantidad: 1,
        precioUnitario: producto.precio,
        precioInventario: producto.precio,
        precioEnvase: getPrecioEnvase(producto),
        entregaEnvaseVacio: true,
        stockActual: producto.stockActual,
      },
      ...prev,
    ]);
    setBusquedaProducto("");
    setMostrarCatalogo(false);
    limpiarError("carrito");
  };

  const cambiarCantidad = (productoId: number, delta: number) => {
    setCantidadesTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
    setCarrito((prev) =>
      prev.map((item) => {
        if (item.productoId !== productoId) return item;
        const nuevaCantidad = Math.max(1, item.cantidad + delta);
        const producto = productos.find((p) => p.id === productoId);
        if (delta > 0 && producto && nuevaCantidad > producto.stockActual) {
          setStockToastMsg(
            `Stock insuficiente. Máximo: ${producto.stockActual}`,
          );
          setShowStockToast(true);
          return item;
        }
        return { ...item, cantidad: nuevaCantidad };
      }),
    );
  };
  const cambiarCantidadTexto = (productoId: number, val: string) => {
    const soloDigitos = val.replace(/[^0-9]/g, "");
    setCantidadesTexto((prev) => ({ ...prev, [productoId]: soloDigitos }));
    if (soloDigitos === "") return;
    const parsed = parseInt(soloDigitos, 10);
    const nuevaCantidad = isNaN(parsed) || parsed < 1 ? 1 : parsed;
    const producto = productos.find((p) => p.id === productoId);

    if (producto && nuevaCantidad > producto.stockActual) {
      setStockToastMsg(`Stock insuficiente. Máximo: ${producto.stockActual}`);
      setShowStockToast(true);
      // Actualizamos el carrito de todas formas para que puedeGuardar detecte el error
    }

    setCarrito((prev) =>
      prev.map((i) =>
        i.productoId === productoId ? { ...i, cantidad: nuevaCantidad } : i,
      ),
    );
  };
  const eliminarDelCarrito = (productoId: number) => {
    setCarrito((prev) => prev.filter((i) => i.productoId !== productoId));
    setCantidadesTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
    setPreciosEnvaseTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
    setPreciosUnitarioTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
  };

  const toggleCanje = (productoId: number) => {
    setCarrito((prev) =>
      prev.map((i) =>
        i.productoId === productoId
          ? { ...i, entregaEnvaseVacio: !i.entregaEnvaseVacio }
          : i,
      ),
    );
  };

  const actualizarPrecioEnvase = (productoId: number, texto: string) => {
    const cleaned = texto.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosEnvaseTexto((prev) => ({ ...prev, [productoId]: cleaned }));
    setCarrito((prev) =>
      prev.map((i) =>
        i.productoId === productoId
          ? { ...i, precioEnvase: parseFloat(cleaned) || 0 }
          : i,
      ),
    );
  };

  const actualizarPrecioUnitario = (productoId: number, texto: string) => {
    const cleaned = texto.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosUnitarioTexto((prev) => ({ ...prev, [productoId]: cleaned }));
    setCarrito((prev) =>
      prev.map((i) =>
        i.productoId === productoId
          ? { ...i, precioUnitario: parseFloat(cleaned) || 0 }
          : i,
      ),
    );
  };

  const limpiarError = (campo: string) =>
    setErrores((prev) => {
      const e = { ...prev };
      delete e[campo];
      return e;
    });

  const setError = (campo: string, msg: string) =>
    setErrores((prev) => ({ ...prev, [campo]: msg }));

  const clientesFiltrados = useMemo(() => {
    const q = busquedaCliente.toLowerCase();
    if (tipoVenta === "CONTADO")
      return clientes.filter((c) =>
        limpiarNombre(c.nombreCompleto).toLowerCase().includes(q),
      );
    return clientesCredito.filter((c) => c.nombre.toLowerCase().includes(q));
  }, [busquedaCliente, tipoVenta, clientes, clientesCredito]);

  const clienteYaExiste = useMemo(() => {
    if (!esClienteNuevo || clienteNuevoNombre.trim().length === 0) return false;
    const normalizado = normalizarTexto(clienteNuevoNombre.trim());
    if (tipoVenta === "CREDITO")
      return clientesCredito.some(
        (c) => normalizarTexto(c.nombre) === normalizado,
      );
    return clientes.some(
      (c) => normalizarTexto(limpiarNombre(c.nombreCompleto)) === normalizado,
    );
  }, [
    clienteNuevoNombre,
    clientes,
    clientesCredito,
    esClienteNuevo,
    tipoVenta,
  ]);

  const catalogoFiltrado = useMemo(() => {
    const q = busquedaProducto.toLowerCase();
    return productos.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) &&
        !carrito.some((item) => item.productoId === p.id)
    );
  }, [busquedaProducto, productos, carrito]);



  const total = useMemo(
    () =>
      carrito.reduce((s, i) => {
        const precioTotal = i.entregaEnvaseVacio
          ? i.precioUnitario
          : i.precioUnitario + i.precioEnvase;
        return s + precioTotal * i.cantidad;
      }, 0),
    [carrito],
  );

  const clienteValido = esClienteNuevo
    ? clienteNuevoNombre.trim().length > 0
    : clienteSeleccionadoId !== null;
  const telefonoValido =
    !esClienteNuevo ||
    (clienteNuevoTelefono.length === 0 && tipoVenta !== "CREDITO") ||
    clienteNuevoTelefono.length === 9;
  const hayEnvaseInvalido = carrito.some(
    (i) => !i.entregaEnvaseVacio && i.precioEnvase === 0,
  );
  const hayPrecioUnitarioInvalido = carrito.some((i) => i.precioUnitario <= 0);
  const hayStockInsuficiente = carrito.some((i) => {
    const prod = productos.find((p) => p.id === i.productoId);
    return prod ? i.cantidad > prod.stockActual : false;
  });

  const puedeGuardar =
    clienteValido &&
    carrito.length > 0 &&
    !isSaving &&
    !ventaExitosa &&
    !clienteYaExiste &&
    !hayStockInsuficiente &&
    telefonoValido &&
    !hayEnvaseInvalido &&
    !hayPrecioUnitarioInvalido &&
    (tipoVenta !== "CREDITO" || fechaVencimiento.length > 0);
  const isBlocked = isSaving || ventaExitosa;

  const limpiarFormulario = () => {
    resetCliente();
    setCarrito([]);
    setCantidadesTexto({});
    setPreciosUnitarioTexto({});
    setPreciosEnvaseTexto({});
    setBusquedaProducto("");
    setMostrarCatalogo(false);
    setTipoVenta("CONTADO");
    setErrores({});
    setIsSaving(false);
    setVentaExitosa(false);
  };

  const guardarVenta = async () => {
    setErrores({});
    let hasErrors = false;

    if (!clienteValido) {
      setError(
        "cliente",
        esClienteNuevo ? "El nombre es obligatorio" : "Selecciona un cliente",
      );
      hasErrors = true;
    }
    if (tipoVenta === "CREDITO" && !fechaVencimiento.trim()) {
      setError("fechaVencimiento", "La fecha de vencimiento es obligatoria");
      hasErrors = true;
    }
    if (esClienteNuevo) {
      if (tipoVenta === "CREDITO" && clienteNuevoTelefono.length === 0) {
        setError(
          "clienteNuevoTelefono",
          "El teléfono es obligatorio para crédito (WhatsApp)",
        );
        hasErrors = true;
      } else if (
        clienteNuevoTelefono.length > 0 &&
        clienteNuevoTelefono.length < 9
      ) {
        setError(
          "clienteNuevoTelefono",
          "El teléfono debe tener exactamente 9 dígitos",
        );
        hasErrors = true;
      }
    }
    if (carrito.length === 0) {
      setError("carrito", "Agrega al menos un producto");
      hasErrors = true;
    }
    if (hasErrors) return;

    setIsSaving(true);
    try {
      if (tipoVenta === "CREDITO") {
        let clienteCreditoId = clienteSeleccionadoId;

        if (esClienteNuevo) {
          try {
            const nuevoClienteCredito = await apiClient<ClienteCredito>(
              API_ENDPOINTS.CLIENTES_CREDITO,
              {
                method: "POST",
                body: {
                  nombre: clienteNuevoNombre.trim(),
                  telefono: clienteNuevoTelefono.trim() || null,
                },
              },
            );
            clienteCreditoId = nuevoClienteCredito.id;
            setClientesCredito((prev) => [...prev, nuevoClienteCredito]);
            setEsClienteNuevo(false);
            setClienteNuevoNombre("");
            setClienteNuevoTelefono("");
            setBusquedaCliente(nuevoClienteCredito.nombre);
            setClienteSeleccionadoId(nuevoClienteCredito.id);
          } catch (error: any) {
            setIsSaving(false);
            Alert.alert("Error", error.message || "Error al registrar cliente");
            return;
          }
        }

        await apiClient(API_ENDPOINTS.VENTAS_CREDITO, {
          method: "POST",
          body: {
            clienteCreditoId,
            fechaVencimiento,
            observaciones: null,
            detalles: carrito.map((i) => ({
              productoId: i.productoId,
              cantidad: i.cantidad,
              precioUnitario: i.precioUnitario,
              canje: i.entregaEnvaseVacio,
              precioEnvaseAplicado: i.entregaEnvaseVacio ? 0 : i.precioEnvase,
            })),
          },
        });

        setCarrito([]);
        setCantidadesTexto({});
        setPreciosUnitarioTexto({});
        setPreciosEnvaseTexto({});

        setVentaExitosa(true);
        setShowSuccessToast(true);
        setTimeout(() => router.back(), 2800);
        return;
      }

      let clienteId = clienteSeleccionadoId;

      if (esClienteNuevo) {
        try {
          const nuevoClienteContado = await apiClient<Cliente>(
            API_ENDPOINTS.CLIENTES,
            {
              method: "POST",
              body: {
                dni: null,
                nombres: clienteNuevoNombre.trim(),
                apellidoPaterno: "NA",
                apellidoMaterno: "NA",
                telefono: clienteNuevoTelefono.trim() || "000000000",
                direccion: null,
                email: null,
                fechaNacimiento: null,
              },
            },
          );
          clienteId = nuevoClienteContado.id;
          setClientes((prev) => [...prev, nuevoClienteContado]);
          setEsClienteNuevo(false);
          setClienteNuevoNombre("");
          setClienteNuevoTelefono("");
          setBusquedaCliente(limpiarNombre(nuevoClienteContado.nombreCompleto));
          setClienteSeleccionadoId(nuevoClienteContado.id);
        } catch (error: any) {
          Alert.alert("Error", error.message || "Error al crear cliente");
          return;
        }
      }

      await apiClient(API_ENDPOINTS.VENTAS, {
        method: "POST",
        body: {
          clienteId,
          tipoVenta,
          detalles: carrito.map((i) => ({
            productoId: i.productoId,
            cantidad: i.cantidad,
            precioUnitario: i.precioUnitario,
            canje: i.entregaEnvaseVacio,
            precioEnvaseAplicado: i.entregaEnvaseVacio ? 0 : i.precioEnvase,
          })),
        },
      });

      setCarrito([]);
      setCantidadesTexto({});
      setPreciosUnitarioTexto({});
      setPreciosEnvaseTexto({});

      setVentaExitosa(true);
      setShowSuccessToast(true);
      setTimeout(() => router.back(), 2800);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.message || "No se pudo conectar con el servidor",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              limpiarFormulario();
              router.back();
            }}
            style={[styles.backButton, isBlocked && { opacity: 0.6 }]}
            disabled={isBlocked}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color={isBlocked ? colors.tabInactive : colors.text}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Nueva Venta</Text>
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
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Tipo de Venta</Text>
              <View style={styles.tipoRow}>
                {(["CONTADO", "CREDITO"] as const).map((tipo) => (
                  <TouchableOpacity
                    key={tipo}
                    style={[
                      styles.tipoBtn,
                      tipoVenta === tipo && styles.tipoBtnActive,
                      isBlocked && { opacity: 0.6 },
                    ]}
                    onPress={() => setTipoVenta(tipo)}
                    disabled={isBlocked}
                  >
                    {tipo === "CONTADO" ? (
                      <AlContadoIcon
                        size={18}
                        color={
                          tipoVenta === tipo
                            ? colors.textOnPrimary
                            : colors.text
                        }
                      />
                    ) : (
                      <ACreditoIcon
                        size={18}
                        color={
                          tipoVenta === tipo
                            ? colors.textOnPrimary
                            : colors.text
                        }
                      />
                    )}
                    <Text
                      style={[
                        styles.tipoBtnText,
                        tipoVenta === tipo && styles.tipoBtnTextActive,
                      ]}
                    >
                      {tipo === "CONTADO" ? "Al Contado" : "A Crédito"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View
              style={[
                styles.card,
                { zIndex: 100 },
                isBlocked && { opacity: 0.55 },
              ]}
              pointerEvents={isBlocked ? "none" : "auto"}
            >
              <Text style={styles.sectionTitle}>Cliente</Text>
              <View
                style={[
                  styles.autocompleteWrapper,
                  esClienteNuevo && { opacity: 0.45 },
                ]}
              >
                <View
                  style={[
                    styles.inputRow,
                    errores.cliente ? styles.inputRowError : null,
                    esClienteNuevo && { backgroundColor: colors.surfaceAlt },
                  ]}
                >
                  <Ionicons
                    name="search-outline"
                    size={16}
                    color={colors.tabInactive}
                  />
                  <TextInput
                    style={[styles.inputInline, noOutline]}
                    value={busquedaCliente}
                    onChangeText={(t) => {
                      if (esClienteNuevo) return;
                      setBusquedaCliente(t);
                      setMostrarClientes(t.length > 0);
                      if (!t) setClienteSeleccionadoId(null);
                      limpiarError("cliente");
                    }}
                    placeholder="Buscar cliente..."
                    placeholderTextColor={colors.tabInactive}
                    editable={!isBlocked && !esClienteNuevo}
                  />
                  {busquedaCliente.length > 0 &&
                    !isBlocked &&
                    !esClienteNuevo && (
                      <TouchableOpacity
                        onPress={() => {
                          setBusquedaCliente("");
                          setClienteSeleccionadoId(null);
                          setMostrarClientes(false);
                        }}
                      >
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color={colors.tabInactive}
                        />
                      </TouchableOpacity>
                    )}
                </View>
                {errores.cliente && (
                  <Text style={styles.errorText}>{errores.cliente}</Text>
                )}

                {!esClienteNuevo &&
                  mostrarClientes &&
                  clientesFiltrados.length > 0 &&
                  !isBlocked && (
                    <View style={styles.dropdown}>
                      <ScrollView
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="always"
                        style={{ maxHeight: 180 }}
                      >
                        {clientesFiltrados.slice(0, 20).map((c) => {
                          const nombre =
                            tipoVenta === "CONTADO"
                              ? limpiarNombre((c as Cliente).nombreCompleto)
                              : (c as ClienteCredito).nombre;
                          const telefono =
                            tipoVenta === "CREDITO"
                              ? (c as ClienteCredito).telefono
                              : (c as Cliente).telefono;
                          const telefonoLimpio = telefono?.trim();
                          const mostrarTelefono =
                            !!telefonoLimpio && telefonoLimpio !== "000000000";
                          return (
                            <TouchableOpacity
                              key={c.id}
                              style={styles.dropdownItem}
                              onPress={() => seleccionarCliente(c.id, nombre)}
                            >
                              <Ionicons
                                name="person-outline"
                                size={14}
                                color={colors.textMuted}
                              />
                              <Text style={[styles.dropdownText, { flex: 1 }]}>
                                {nombre}
                              </Text>
                              {mostrarTelefono ? (
                                <Text
                                  style={[styles.dropdownSub, { marginLeft: 8 }]}
                                >
                                  {telefonoLimpio}
                                </Text>
                              ) : null}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
              </View>

              <TouchableOpacity
                style={[styles.checkRow, isBlocked && { opacity: 0.6 }]}
                onPress={toggleClienteNuevo}
                disabled={isBlocked}
              >
                <View
                  style={[
                    styles.customCheck,
                    esClienteNuevo && {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  {esClienteNuevo && (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  )}
                </View>
                <Text style={styles.checkLabel}>Registrar cliente nuevo</Text>
              </TouchableOpacity>

              {esClienteNuevo && (
                <View style={styles.nuevoClienteForm}>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      {tipoVenta === "CREDITO"
                        ? "Nombre completo o Negocio *"
                        : "Nombre completo *"}
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        errores.clienteNuevoNombre ? styles.inputError : null,
                        noOutline,
                      ]}
                      ref={clienteNuevoNombreRef}
                      value={clienteNuevoNombre}
                      onChangeText={(t) => {
                        setClienteNuevoNombre(t);
                        limpiarError("clienteNuevoNombre");
                      }}
                      returnKeyType="next"
                      onSubmitEditing={() => clienteNuevoTelefonoRef.current?.focus()}
                      onFocus={() => {
                        if (!esPC) {
                          setTimeout(() => {
                            scrollViewRef.current?.scrollTo({
                              y: 235,
                              animated: true,
                            });
                          }, 250);
                        }
                      }}
                      placeholder={
                        tipoVenta === "CREDITO"
                          ? "Ej: Bodega El Sol"
                          : "Ej: Bruce Wayne"
                      }
                      placeholderTextColor={colors.tabInactive}
                      editable={!isBlocked}
                    />
                    {errores.clienteNuevoNombre && (
                      <Text style={styles.errorText}>
                        {errores.clienteNuevoNombre}
                      </Text>
                    )}
                    {clienteYaExiste && (
                      <Text style={styles.errorText}>
                        Este cliente ya está registrado. Búscalo en la lista
                        superior.
                      </Text>
                    )}
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      {tipoVenta === "CREDITO"
                        ? "Teléfono WhatsApp *"
                        : "Teléfono (opcional)"}
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        errores.clienteNuevoTelefono ? styles.inputError : null,
                        noOutline,
                      ]}
                      ref={clienteNuevoTelefonoRef}
                      value={clienteNuevoTelefono}
                      onChangeText={(t) => {
                        setClienteNuevoTelefono(t.replace(/[^0-9]/g, ""));
                        limpiarError("clienteNuevoTelefono");
                      }}
                      placeholder="9 dígitos"
                      placeholderTextColor={colors.tabInactive}
                      keyboardType="number-pad"
                      maxLength={9}
                      returnKeyType="done"
                      editable={!isBlocked}
                    />
                    {errores.clienteNuevoTelefono && (
                      <Text style={styles.errorText}>
                        {errores.clienteNuevoTelefono}
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </View>

            {tipoVenta === "CREDITO" && (
              <View
                style={[styles.card, isBlocked && { opacity: 0.55 }]}
                pointerEvents={isBlocked ? "none" : "auto"}
              >
                <Text style={styles.sectionTitle}>Fecha de Vencimiento</Text>
                {Platform.OS === "web" ? (
                  <View
                    style={[
                      styles.dateButton,
                      errores.fechaVencimiento ? styles.inputError : null,
                    ]}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={isDark ? "#FFFFFF" : colors.primary}
                    />
                    <input
                      type="date"
                      value={fechaVencimiento}
                      min={formatToYMD(new Date())}
                      disabled={isBlocked}
                      onChange={(e: any) => {
                        setFechaVencimiento(e.target.value);
                        limpiarError("fechaVencimiento");
                      }}
                      style={
                        {
                          flex: 1,
                          border: "none",
                          outline: "none",
                          fontSize: 15,
                          color: fechaVencimiento
                            ? (isDark ? "#FFFFFF" : colors.text)
                            : colors.tabInactive,
                          colorScheme: isDark ? "dark" : "light",
                          backgroundColor: "transparent",
                          cursor: isBlocked ? "not-allowed" : "pointer",
                        } as any
                      }
                    />
                    {/* Estilo para que solo el icono nativo sea blanco en Web */}
                    <style>
                      {`
                        input[type="date"]::-webkit-calendar-picker-indicator {
                          filter: ${isDark ? "invert(1)" : "none"};
                        }
                      `}
                    </style>
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.dateButton,
                        errores.fechaVencimiento ? styles.inputError : null,
                      ]}
                      onPress={() => {
                        if (!isBlocked) setShowDatePicker(true);
                      }}
                      disabled={isBlocked}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={isDark ? "#FFFFFF" : colors.primary}
                      />
                      <Text
                        style={[
                          styles.dateButtonText,
                          !fechaVencimiento && { color: colors.tabInactive },
                        ]}
                      >
                        {fechaVencimiento
                          ? formatearFechaAmigable(fechaVencimiento)
                          : "Seleccionar fecha"}
                      </Text>
                      <Ionicons
                        name="chevron-down-outline"
                        size={16}
                        color={isDark ? "#FFFFFF" : colors.textMuted}
                      />
                    </TouchableOpacity>
                    {showDatePicker && (
                      <DateTimePicker
                        value={
                          fechaVencimiento
                            ? new Date(`${fechaVencimiento}T12:00:00`)
                            : new Date()
                        }
                        mode="date"
                        display="default"
                        minimumDate={new Date()}
                        onChange={(_: any, date?: Date) => {
                          setShowDatePicker(false);
                          if (date) {
                            setFechaVencimiento(formatToYMD(date));
                            limpiarError("fechaVencimiento");
                          }
                        }}
                      />
                    )}
                  </>
                )}
                {!isBlocked && (
                  <View style={styles.quickDaysRow}>
                    {[3, 5, 10].map((dias) => (
                      <TouchableOpacity
                        key={dias}
                        style={styles.quickDayBtn}
                        onPress={() => {
                          setFechaVencimiento(sumarDiasLocal(dias));
                          limpiarError("fechaVencimiento");
                        }}
                      >
                        <Text style={styles.quickDayText}>+{dias} Días</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {errores.fechaVencimiento && (
                  <Text style={styles.errorText}>{errores.fechaVencimiento}</Text>
                )}
              </View>
            )}

            <View style={[styles.card, { zIndex: 50 }]}>
              <Text style={styles.sectionTitle}>Agregar Productos</Text>
              <View
                style={[
                  styles.inputRow,
                  errores.carrito ? styles.inputRowError : null,
                ]}
              >
                <Ionicons
                  name="search-outline"
                  size={16}
                  color={colors.tabInactive}
                />
                <TextInput
                  style={[styles.inputInline, noOutline]}
                  value={busquedaProducto}
                  onChangeText={(t) => {
                    setBusquedaProducto(t);
                    setMostrarCatalogo(t.length > 0);
                  }}
                  placeholder="Buscar producto del catalogo..."
                  placeholderTextColor={colors.tabInactive}
                  editable={!isBlocked}
                  onFocus={() => {
                    if (tabWasHiddenRef.current) {
                      tabWasHiddenRef.current = false;
                      return;
                    }
                    if (carrito.length === 0) {
                      setTimeout(
                        () =>
                          scrollViewRef.current?.scrollTo({
                            y: tipoVenta === "CREDITO" ? 640 : 452,
                            animated: true,
                          }),
                        250,
                      );
                    }
                  }}
                />
                {busquedaProducto.length > 0 && !isBlocked && (
                  <TouchableOpacity
                    onPress={() => {
                      setBusquedaProducto("");
                      setMostrarCatalogo(false);
                    }}
                  >
                    <Ionicons
                      name="close-circle"
                      size={16}
                      color={colors.tabInactive}
                    />
                  </TouchableOpacity>
                )}
              </View>
              {errores.carrito && (
                <Text style={styles.errorText}>{errores.carrito}</Text>
              )}
              {mostrarCatalogo && catalogoFiltrado.length > 0 && !isBlocked && (
                <View style={styles.dropdown}>
                  <ScrollView
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="always"
                    style={{ maxHeight: 242 }}
                  >
                    {catalogoFiltrado.slice(0, 20).map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={styles.dropdownItem}
                        onPress={() => agregarAlCarrito(p)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.dropdownText}>{p.nombre}</Text>
                          <Text style={styles.dropdownSub}>
                            Carga: {fCant(p.stockActual)} · S/ {fMonto(p.precio)}
                          </Text>
                        </View>
                        <Ionicons
                          name="add-circle"
                          size={22}
                          color={colors.primary}
                        />
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
              {mostrarCatalogo &&
                catalogoFiltrado.length === 0 &&
                busquedaProducto.length > 1 && (
                  <Text style={styles.emptyHint}>
                    Sin resultados para "{busquedaProducto}"
                  </Text>
                )}
            </View>

            {carrito.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Carrito · {carrito.length} producto
                  {carrito.length > 1 ? "s" : ""}
                </Text>
                {carrito.map((item, idx) => (
                  <View
                    key={item.productoId}
                    style={[
                      styles.carritoItem,
                      esPC && { padding: 18, gap: 14 },
                    ]}
                  >
                    <View style={styles.carritoItemHeader}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[styles.carritoNombre, esPC && { fontSize: 17 }]}
                          numberOfLines={2}
                        >
                          {item.productoNombre}
                          <Text style={styles.carritoNombreBase}>
                            {` (Base S/ ${fMonto(item.precioInventario)})`}
                          </Text>
                        </Text>
                        <Text
                          style={[styles.precioUnit, esPC && { fontSize: 15 }]}
                        >
                          Carga disponible: {fCant(item.stockActual)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => eliminarDelCarrito(item.productoId)}
                        style={[
                          styles.eliminarBtn,
                          isBlocked && { opacity: 0.4 },
                        ]}
                        disabled={isBlocked}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={20}
                          color="#EF4444"
                        />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.qtyPriceRow}>
                      <View style={styles.precioEditableCol}>
                        <View style={styles.precioEditableHeader}>
                          <Text style={styles.precioEditableLabel}>
                            Precio Unitario
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.precioInputWrapper,
                            esPC && styles.precioInputWrapperPC,
                            item.precioUnitario <= 0 &&
                            styles.precioInputWrapperError,
                          ]}
                        >
                          <View
                            style={[
                              styles.precioInputPrefixWrap,
                              esPC && styles.precioInputPrefixWrapPC,
                            ]}
                          >
                            <Text style={styles.precioInputPrefix}>S/</Text>
                          </View>
                          <TextInput
                            style={[
                              styles.precioInput,
                              noOutline,
                              esPC && styles.precioInputPC,
                            ]}
                            value={
                              preciosUnitarioTexto[item.productoId] !== undefined
                                ? preciosUnitarioTexto[item.productoId]
                                : item.precioUnitario > 0
                                  ? String(item.precioUnitario)
                                  : ""
                            }
                            onChangeText={(t) =>
                              actualizarPrecioUnitario(item.productoId, t)
                            }
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            placeholderTextColor={colors.tabInactive}
                            editable={!isBlocked}
                          />
                        </View>
                      </View>

                      <View style={styles.vntaQtyCol}>
                        <Text style={styles.vntaQtyLabel}>Cant.</Text>
                        <View style={styles.cantidadRow}>
                          <TouchableOpacity
                            style={[
                              styles.cantidadBtn,
                              isBlocked && { opacity: 0.5 },
                              esPC && { width: 50, height: 50 },
                            ]}
                            onPress={() => cambiarCantidad(item.productoId, -1)}
                            disabled={isBlocked}
                          >
                            <Ionicons
                              name="remove"
                              size={esPC ? 22 : 18}
                              color={colors.text}
                            />
                          </TouchableOpacity>
                          <TextInput
                            style={[
                              styles.cantidadValor,
                              noOutline,
                              esPC && { fontSize: 18 },
                            ]}
                            value={
                              cantidadesTexto[item.productoId] !== undefined
                                ? cantidadesTexto[item.productoId]
                                : String(item.cantidad)
                            }
                            onChangeText={(v) =>
                              cambiarCantidadTexto(item.productoId, v)
                            }
                            onBlur={() => {
                              if (cantidadesTexto[item.productoId] === "") {
                                setCantidadesTexto((prev) => {
                                  const next = { ...prev };
                                  delete next[item.productoId];
                                  return next;
                                });
                                setCarrito((prev) =>
                                  prev.map((i) =>
                                    i.productoId === item.productoId
                                      ? { ...i, cantidad: 1 }
                                      : i,
                                  ),
                                );
                              }
                            }}
                            keyboardType="number-pad"
                            editable={!isBlocked}
                            selectTextOnFocus
                          />
                          <TouchableOpacity
                            style={[
                              styles.cantidadBtn,
                              isBlocked && { opacity: 0.5 },
                              esPC && { width: 50, height: 50 },
                            ]}
                            onPress={() => cambiarCantidad(item.productoId, +1)}
                            disabled={isBlocked}
                          >
                            <Ionicons
                              name="add"
                              size={esPC ? 22 : 18}
                              color={colors.text}
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={styles.subtotalBox}>
                        <Text style={styles.subtotalLabel}>Subtotal prod.</Text>
                        <Text
                          style={[styles.subtotalValor, esPC && { fontSize: 18 }]}
                        >
                          S/ {fMonto(item.precioUnitario * item.cantidad)}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.envaseCard,
                        item.entregaEnvaseVacio && styles.envaseCardCanje,
                        isBlocked && { opacity: 0.6 },
                      ]}
                    >
                      <View style={styles.envaseCardHeader}>
                        <View style={styles.envaseCardTitleRow}>
                          <Text
                            style={[
                              styles.envaseCardTitle,
                              item.entregaEnvaseVacio &&
                              styles.envaseCardTitleCanje,
                            ]}
                          >
                            Depósito de envase
                          </Text>
                        </View>
                        {item.entregaEnvaseVacio && (
                          <View style={styles.canjeBadge}>
                            <Ionicons
                              name="checkmark-circle"
                              size={12}
                              color={colors.success}
                            />
                            <Text style={styles.canjeBadgeText}>
                              Canje activo
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.envaseCardPrecioRow}>
                        <Text
                          style={[
                            styles.envaseCardLabel,
                            item.entregaEnvaseVacio &&
                            styles.envaseCardLabelCanje,
                          ]}
                        >
                          Precio del envase:
                        </Text>
                        {item.entregaEnvaseVacio ? (
                          <Text style={styles.envasePrecioTachado}>
                            S/ {item.precioEnvase > 0 ? fMonto(item.precioEnvase) : "0.00"}
                          </Text>
                        ) : (
                          <View
                            style={[
                              styles.envaseInputWrapper,
                              item.precioEnvase === 0 &&
                              styles.envaseInputWrapperError,
                            ]}
                          >
                            <Text style={styles.envasePrefix}>S/</Text>
                            <TextInput
                              style={[
                                styles.envaseInput,
                                noOutline,
                                esPC && { fontSize: 16, width: 80 },
                              ]}
                              value={
                                preciosEnvaseTexto[item.productoId] !== undefined
                                  ? preciosEnvaseTexto[item.productoId]
                                  : item.precioEnvase > 0
                                    ? String(item.precioEnvase)
                                    : ""
                              }
                              onChangeText={(t) =>
                                actualizarPrecioEnvase(item.productoId, t)
                              }
                              keyboardType="decimal-pad"
                              placeholder="0.00"
                              placeholderTextColor={colors.tabInactive}
                              editable={!isBlocked}
                            />
                          </View>
                        )}
                      </View>
                      {!item.entregaEnvaseVacio && item.precioEnvase === 0 && (
                        <Text style={styles.envaseErrorText}>
                          Debe ingresar el precio del envase
                        </Text>
                      )}
                      <View style={styles.envaseCardToggleRow}>
                        <View style={styles.envaseCardToggleLabel}>
                          <Ionicons
                            name="swap-horizontal-outline"
                            size={14}
                            color={colors.textMuted}
                          />
                          <Text style={styles.envaseCardToggleText}>
                            Entrega envase vacío (canje)
                          </Text>
                        </View>
                        <Switch
                          value={item.entregaEnvaseVacio}
                          onValueChange={() => {
                            if (!isBlocked) toggleCanje(item.productoId);
                          }}
                          disabled={isBlocked}
                          trackColor={{
                            false: colors.border,
                            true: colors.success,
                          }}
                          thumbColor={
                            item.entregaEnvaseVacio
                              ? colors.success
                              : colors.tabInactive
                          }
                          ios_backgroundColor={colors.border}
                        />
                      </View>
                    </View>

                    <View style={styles.priceSummary}>
                      <View style={styles.priceSummaryRow}>
                        <Text style={styles.priceSummaryLabel}>
                          Producto × {fCant(item.cantidad)}
                        </Text>
                        <Text style={styles.priceSummaryValue}>
                          S/ {fMonto(item.precioUnitario * item.cantidad)}
                        </Text>
                      </View>
                      {item.entregaEnvaseVacio ? (
                        <View style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabelCanje}>
                            Depósito de envase (canjeado)
                          </Text>
                          <Text style={styles.priceSummaryValueCanje}>
                            S/ 0.00
                          </Text>
                        </View>
                      ) : item.precioEnvase > 0 ? (
                        <View style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabelAmber}>
                            + Depósito × {fCant(item.cantidad)}
                          </Text>
                          <Text style={styles.priceSummaryValueAmber}>
                            S/ {fMonto(item.precioEnvase * item.cantidad)}
                          </Text>
                        </View>
                      ) : null}
                      <View style={styles.priceSummaryDivider} />
                      <View style={styles.priceSummaryRow}>
                        <Text style={styles.priceSummaryTotal}>Total ítem</Text>
                        <Text style={styles.priceSummaryTotalVal}>
                          S/{" "}
                          {fMonto(
                            (item.entregaEnvaseVacio
                              ? item.precioUnitario
                              : item.precioUnitario + item.precioEnvase) *
                            item.cantidad
                          )}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {carrito.length > 0 && (
              <View style={[styles.totalCard, !esPC && styles.totalCardMobile]}>
                <View style={[styles.totalRow, !esPC && styles.totalRowMobile]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons
                      name="cash"
                      size={esPC ? 22 : 20}
                      color={isDark ? colors.text : colors.primary}
                    />
                    <Text style={styles.totalLabel}>TOTAL A PAGAR</Text>
                  </View>
                  <Text style={[styles.totalValor, !esPC && styles.totalValorMobile]}>
                    S/ {fMonto(total)}
                  </Text>
                </View>
              </View>
            )}

            <View style={{ height: 200 }} />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
            <TouchableOpacity
              style={[styles.btnCancelar, isBlocked && { opacity: 0.5 }]}
              onPress={() => {
                limpiarFormulario();
                router.back();
              }}
              disabled={isBlocked}
            >
              <Text style={styles.btnCancelarText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.btnGuardar,
                !puedeGuardar && styles.btnGuardarDisabled,
              ]}
              onPress={guardarVenta}
              disabled={!puedeGuardar}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color={colors.textOnPrimary} />
              ) : (
                <Text style={styles.btnGuardarText}>Guardar Venta</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {showSuccessToast && (
          <Animated.View
            style={[styles.toast, { transform: [{ translateY: slideAnim }] }]}
          >
            <Ionicons
              name="checkmark-circle"
              size={22}
              color={colors.textOnPrimary}
            />
            <Text style={styles.toastText}>Venta registrada</Text>
          </Animated.View>
        )}

        {showStockToast && (
          <Animated.View
            style={[
              styles.toast,
              styles.toastError,
              { transform: [{ translateY: stockSlideAnim }] },
            ]}
          >
            <Ionicons
              name="warning-outline"
              size={22}
              color={colors.textOnPrimary}
            />
            <Text style={styles.toastText}>{stockToastMsg}</Text>
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surfaceAlt },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 20, fontWeight: "bold", color: colors.text },
    scroll: { flex: 1 },
    scrollContent: {},
    formInner: { padding: 16, gap: 12 },
    formInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    tipoRow: { flexDirection: "row", gap: 10 },
    tipoBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 12,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    tipoBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    tipoBtnText: { fontSize: 14, fontWeight: "600", color: colors.text },
    tipoBtnTextActive: { color: colors.textOnPrimary },
    autocompleteWrapper: { gap: 4 },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: colors.surface,
    },
    inputRowError: { borderColor: colors.error, borderWidth: 2 },
    inputInline: { flex: 1, fontSize: 15, color: colors.text, padding: 0 },
    dropdown: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 8,
      backgroundColor: colors.surface,
      elevation: 4,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
    },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    dropdownText: { fontSize: 14, color: colors.text, fontWeight: "500" },
    dropdownSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
    emptyHint: {
      fontSize: 13,
      color: colors.tabInactive,
      textAlign: "center",
      paddingVertical: 8,
    },
    checkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
    },
    customCheck: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: colors.tabInactive,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
    checkLabel: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    nuevoClienteForm: { gap: 10 },
    fieldGroup: { gap: 4 },
    fieldLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    inputError: { borderWidth: 2, borderColor: colors.error },
    errorText: { fontSize: 12, color: colors.error, marginTop: 2 },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 11,
      backgroundColor: colors.surface,
    },
    dateButtonText: { fontSize: 15, color: colors.text, flex: 1 },
    quickDaysRow: { flexDirection: "row", gap: 8, marginTop: 10 },
    quickDayBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surfaceAlt,
    },
    quickDayText: { fontSize: 13, fontWeight: "600", color: colors.text },
    carritoItem: {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 16,
      padding: 14,
      marginBottom: 14,
      gap: 12,
    },
    carritoItemHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 8,
    },
    carritoNombre: {
      flex: 1,
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    carritoNombreBase: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    eliminarBtn: { padding: 6 },
    precioUnit: { fontSize: 13, color: colors.textMuted, fontWeight: "500" },
    qtyPriceRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      flexWrap: "wrap",
      gap: 10,
    },
    precioEditableCol: {
      flexDirection: "column",
      alignItems: "stretch",
      gap: 3,
      width: 168,
    },
    precioEditableHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    precioEditableLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    precioEditableHint: {
      fontSize: 10,
      color: colors.text,
      fontWeight: "700",
      textTransform: "uppercase",
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 999,
      overflow: "hidden",
    },
    precioInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 8,
      height: 44,
      backgroundColor: colors.surface,
      overflow: "hidden",
    },
    precioInputWrapperPC: { height: 50 },
    precioInputPrefixWrap: {
      height: 44,
      paddingHorizontal: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceAlt,
      borderRightWidth: 1,
      borderRightColor: colors.borderStrong,
    },
    precioInputPrefixWrapPC: { height: 50 },
    precioInputPrefix: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    precioInput: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
      flex: 0,
      height: 44,
      paddingVertical: 0,
      paddingHorizontal: 10,
      width: 78,
      textAlign: "left",
    },
    precioInputPC: { height: 50, fontSize: 16 },
    precioInputWrapperError: { borderColor: colors.error, borderWidth: 1.5 },
    precioErrorText: { fontSize: 12, color: colors.error, marginTop: 2 },
    vntaQtyCol: { flexDirection: "column", alignItems: "flex-start", gap: 3 },
    vntaQtyLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: "600",
      letterSpacing: 0.3,
    },
    cantidadRow: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 8,
      overflow: "hidden",
    },
    cantidadBtn: {
      padding: 10,
      backgroundColor: colors.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
      width: 44,
      height: 44,
    },
    cantidadValor: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      width: 80,
      textAlign: "center",
      paddingHorizontal: 2,
    },
    subtotalBox: { flex: 1, minWidth: 110, alignItems: "flex-end" },
    subtotalLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: "600",
      letterSpacing: 0.3,
    },
    subtotalValor: { fontSize: 16, fontWeight: "700", color: colors.text },
    envaseCard: {
      borderWidth: 1.5,
      borderColor: colors.warning,
      borderRadius: 10,
      backgroundColor: colors.surfaceAlt,
      padding: 10,
      gap: 8,
    },
    envaseCardCanje: {
      borderColor: colors.success,
      backgroundColor: colors.surface,
    },
    envaseCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    envaseCardTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    envaseCardTitle: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.warning,
      letterSpacing: 0.3,
    },
    envaseCardTitleCanje: { color: colors.success },
    canjeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      backgroundColor: colors.roleBadgeBg,
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    canjeBadgeText: { fontSize: 11, fontWeight: "700", color: colors.success },
    envaseCardPrecioRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    envaseCardLabel: { fontSize: 13, color: colors.warning, fontWeight: "500" },
    envaseCardLabelCanje: { color: colors.success },
    envasePrecioTachado: {
      fontSize: 14,
      color: colors.tabInactive,
      textDecorationLine: "line-through",
      fontWeight: "600",
    },
    envaseInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.warning,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      backgroundColor: colors.surface,
      gap: 4,
      overflow: "hidden",
    },
    envasePrefix: { fontSize: 13, fontWeight: "700", color: colors.warning },
    envaseInput: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.warning,
      minWidth: 0,
      width: 70,
      padding: 0,
      textAlign: "right",
    },
    envaseInputWrapperError: { borderColor: colors.error },
    envaseErrorText: { fontSize: 12, color: colors.error, fontWeight: "500" },
    envaseCardToggleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 2,
    },
    envaseCardToggleLabel: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      flex: 1,
    },
    envaseCardToggleText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "500",
      flexShrink: 1,
    },
    priceSummary: {
      backgroundColor: colors.surface,
      borderRadius: 8,
      padding: 10,
      gap: 5,
    },
    priceSummaryRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    priceSummaryLabel: { fontSize: 12, color: colors.textMuted },
    priceSummaryValue: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    priceSummaryLabelAmber: {
      fontSize: 12,
      color: colors.warning,
      fontWeight: "500",
    },
    priceSummaryValueAmber: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.warning,
    },
    priceSummaryLabelCanje: {
      fontSize: 12,
      color: colors.success,
      fontWeight: "500",
    },
    priceSummaryValueCanje: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.success,
    },
    priceSummaryDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 3,
    },
    priceSummaryTotal: { fontSize: 13, fontWeight: "700", color: colors.text },
    priceSummaryTotalVal: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.text,
    },
    totalCard: {
      backgroundColor: colors.primary,
      borderRadius: 16,
      padding: 20,
      marginTop: 8,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 8,
    },
    totalCardMobile: {
      paddingVertical: 16,
      paddingHorizontal: 16,
    },
    totalRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    totalRowMobile: {
      flexDirection: "column",
      alignItems: "flex-start",
      gap: 10,
    },
    totalLabel: {
      fontSize: 14,
      fontWeight: "800",
      color: "#FFFFFF",
      letterSpacing: 1,
    },
    totalValor: {
      fontSize: 28,
      fontWeight: "900",
      color: "#FFFFFF",
    },
    totalValorMobile: {
      fontSize: 32,
      alignSelf: "flex-end",
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
      padding: 16,
    },
    footerInner: { flexDirection: "row", gap: 12 },
    footerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    btnCancelar: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: colors.surfaceAlt,
    },
    btnCancelarText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    btnGuardar: {
      flex: 2,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: colors.primary,
    },
    btnGuardarDisabled: { backgroundColor: colors.tabInactive },
    btnGuardarText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textOnPrimary,
    },
    toast: {
      position: "absolute",
      top: 0,
      alignSelf: "center",
      backgroundColor: colors.success,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      elevation: 8,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      zIndex: 9999,
    },
    toastText: { color: colors.textOnPrimary, fontSize: 15, fontWeight: "600" },
    toastError: { backgroundColor: colors.error },
  });

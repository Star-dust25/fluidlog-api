import React, { useState, useEffect, useMemo, useRef } from "react";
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
  Switch,
  Animated,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/contexts/ThemeContext";

const noOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {};

const formatToYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatFechaAmigable = (d: Date): string =>
  d.toLocaleDateString("es-PE", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const limpiarNombre = (nombre: string): string =>
  nombre
    .split(" ")
    .filter((t) => t !== "NA")
    .join(" ")
    .trim();

type TipoEgreso = "COMPRA_PRODUCTOS" | "SUELDO_EMPLEADO";

interface Proveedor {
  id: number;
  nombre: string;
  telefono?: string;
}
interface Empleado {
  id: number;
  nombreCompleto: string;
  dni: string;
  sueldo: number;
}
interface ProductoCatalogo {
  id: number;
  nombre: string;
  tipo: string;
  precio: number;
  precioEnvase: number;
  stockActual: number;
  estado: string;
}
interface ItemCompra {
  productoId: number;
  productoNombre: string;
  productoTipo: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvase: number;
  entregaEnvaseVacio: boolean;
  stockVaciosDisponibles: number;
  cantidadCanje: number;
  stockCarga: number;
}

export default function NuevoEgresoScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const insets = useSafeAreaInsets();

  const [tipo, setTipo] = useState<TipoEgreso>("COMPRA_PRODUCTOS");
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [queryProveedor, setQueryProveedor] = useState("");
  const [mostrarProveedores, setMostrarProveedores] = useState(false);
  const [proveedorSel, setProveedorSel] = useState<Proveedor | null>(null);
  const [esProveedorNuevo, setEsProveedorNuevo] = useState(false);
  const [provNuevoNombre, setProvNuevoNombre] = useState("");
  const [provNuevoTel, setProvNuevoTel] = useState("");
  const [catalogo, setCatalogo] = useState<ProductoCatalogo[]>([]);
  const [queryCatalogo, setQueryCatalogo] = useState("");
  const [mostrarCatalogo, setMostrarCatalogo] = useState(false);
  const [carrito, setCarrito] = useState<ItemCompra[]>([]);
  const [loadingCatalogo, setLoadingCatalogo] = useState(false);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [queryEmpleado, setQueryEmpleado] = useState("");
  const [mostrarEmpleados, setMostrarEmpleados] = useState(false);
  const [empleadoSel, setEmpleadoSel] = useState<Empleado | null>(null);
  const [loadingEmpleados, setLoadingEmpleados] = useState(false);
  const [monto, setMonto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [egresoExitoso, setEgresoExitoso] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [preciosTexto, setPreciosTexto] = useState<Record<number, string>>({});
  const [preciosEnvaseTexto, setPreciosEnvaseTexto] = useState<
    Record<number, string>
  >({});
  const [cantidadesTexto, setCantidadesTexto] = useState<
    Record<number, string>
  >({});

  const slideAnim = useRef(new Animated.Value(-100)).current;
  const scrollViewRef = useRef<ScrollView>(null);
  const isSubmittingRef = useRef(false);
  useFocusEffect(
    React.useCallback(() => {
      resetFormulario();
    }, []),
  );
  const proveedoresFiltrados = useMemo(() => {
    const q = queryProveedor.trim().toLowerCase();
    if (!q) return [];
    return proveedores
      .filter((p) => p.nombre.toLowerCase().includes(q))
      .slice(0, 6);
  }, [proveedores, queryProveedor]);

  const catalogoFiltrado = useMemo(() => {
    const q = queryCatalogo.trim().toLowerCase();
    if (!q) return [];
    const coincidentes = catalogo.filter((p) =>
      p.nombre.toLowerCase().includes(q),
    );
    const grupos: {
      carga: ProductoCatalogo;
      vacio: ProductoCatalogo | null;
    }[] = [];
    const nombres = Array.from(new Set(coincidentes.map((p) => p.nombre)));
    for (const nombre of nombres.slice(0, 8)) {
      const carga =
        coincidentes.find((p) => p.nombre === nombre && p.estado === "CARGA") ??
        null;
      const vacio =
        coincidentes.find((p) => p.nombre === nombre && p.estado === "VACIO") ??
        null;
      if (carga) grupos.push({ carga, vacio });
    }
    return grupos;
  }, [catalogo, queryCatalogo]);

  useEffect(() => {
    if (
      mostrarCatalogo &&
      catalogoFiltrado.length > 0 &&
      carrito.length === 0
    ) {
      setTimeout(
        () => scrollViewRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    }
  }, [mostrarCatalogo, catalogoFiltrado.length, carrito.length]);

  const empleadosFiltrados = useMemo(() => {
    const q = queryEmpleado.trim().toLowerCase();
    if (!q) return [];
    return empleados
      .filter((e) => e.nombreCompleto.toLowerCase().includes(q))
      .slice(0, 6);
  }, [empleados, queryEmpleado]);

  const totalCompra = useMemo(
    () =>
      carrito.reduce((s, i) => {
        const sinCanje = i.cantidad - i.cantidadCanje;
        return s + i.precioUnitario * i.cantidad + sinCanje * i.precioEnvase;
      }, 0),
    [carrito],
  );

  const canjePorTipo = useMemo(() => {
    const acumulado: Record<
      string,
      { solicitado: number; disponible: number }
    > = {};

    for (const item of carrito) {
      if (!acumulado[item.productoTipo]) {
        acumulado[item.productoTipo] = {
          solicitado: 0,
          disponible: item.stockVaciosDisponibles,
        };
      }

      acumulado[item.productoTipo].solicitado += item.cantidadCanje;
      acumulado[item.productoTipo].disponible = Math.max(
        acumulado[item.productoTipo].disponible,
        item.stockVaciosDisponibles,
      );
    }

    return acumulado;
  }, [carrito]);

  const puedeGuardarEgreso = useMemo(() => {
    if (tipo === "COMPRA_PRODUCTOS") {
      const hayEnvaseSinPrecio = carrito.some((i) => {
        const cantidadSinCanje = i.cantidad - i.cantidadCanje;
        return cantidadSinCanje > 0 && (!i.precioEnvase || i.precioEnvase <= 0);
      });
      const hayCanjeExcedido = Object.values(canjePorTipo).some(
        ({ solicitado, disponible }) => solicitado > disponible,
      );
      const hayCantidadVacia = carrito.some(
        (i) => cantidadesTexto[i.productoId] === "",
      );
      return (
        carrito.length > 0 &&
        !hayEnvaseSinPrecio &&
        !hayCanjeExcedido &&
        !hayCantidadVacia &&
        !carrito.some((i) => i.precioUnitario <= 0) &&
        (esProveedorNuevo
          ? provNuevoNombre.trim().length > 0
          : proveedorSel !== null)
      );
    }
    if (tipo === "SUELDO_EMPLEADO")
      return empleadoSel !== null && parseFloat(monto || "0") > 0;
    return false;
  }, [
    tipo,
    carrito,
    canjePorTipo,
    cantidadesTexto,
    esProveedorNuevo,
    provNuevoNombre,
    proveedorSel,
    empleadoSel,
    monto,
  ]);

  const isBlocked = guardando || egresoExitoso;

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
    cargarProveedores();
  }, []);
  useEffect(() => {
    if (tipo === "COMPRA_PRODUCTOS") cargarCatalogo();
  }, [tipo]);
  useEffect(() => {
    if (tipo === "SUELDO_EMPLEADO") cargarEmpleados();
  }, [tipo]);

  async function cargarProveedores() {
    try {
      const data = await apiClient<Proveedor[]>(API_ENDPOINTS.PROVEEDORES);
      setProveedores(data);
    } catch { }
  }

  async function cargarCatalogo() {
    setLoadingCatalogo(true);
    try {
      const data = await apiClient<ProductoCatalogo[]>(
        API_ENDPOINTS.PRODUCTOS_ACTIVOS,
      );
      setCatalogo(
        data.filter((p) => p.estado === "CARGA" || p.estado === "VACIO"),
      );
    } catch {
    } finally {
      setLoadingCatalogo(false);
    }
  }

  async function cargarEmpleados() {
    setLoadingEmpleados(true);
    try {
      const data = await apiClient<Empleado[]>(API_ENDPOINTS.EMPLEADOS_ACTIVOS);
      setEmpleados(data);
    } catch {
    } finally {
      setLoadingEmpleados(false);
    }
  }

  function cambiarTipo(t: TipoEgreso) {
    setTipo(t);
    setQueryProveedor("");
    setMostrarProveedores(false);
    setProveedorSel(null);
    setEsProveedorNuevo(false);
    setProvNuevoNombre("");
    setProvNuevoTel("");
    setQueryCatalogo("");
    setMostrarCatalogo(false);
    setCarrito([]);
    setQueryEmpleado("");
    setMostrarEmpleados(false);
    setEmpleadoSel(null);
    setMonto("");
    setDescripcion("");
    setErrores({});
  }

  function toggleProveedorNuevo() {
    const next = !esProveedorNuevo;
    setEsProveedorNuevo(next);
    if (next) {
      setProveedorSel(null);
      setQueryProveedor("");
      setMostrarProveedores(false);
    } else {
      setProvNuevoNombre("");
      setProvNuevoTel("");
    }
    borrarError("proveedor");
  }

  function seleccionarProveedor(p: Proveedor) {
    setProveedorSel(p);
    setQueryProveedor(p.nombre);
    setMostrarProveedores(false);
    borrarError("proveedor");
  }

  function seleccionarEmpleado(e: Empleado) {
    setEmpleadoSel(e);
    setQueryEmpleado(limpiarNombre(e.nombreCompleto));
    setMostrarEmpleados(false);
    setMonto(String(e.sueldo));
    borrarError("empleado");
  }

  function getPrecioEnvaseDefault(p: ProductoCatalogo): number {
    if (p.precioEnvase > 0) return p.precioEnvase;
    const upper = p.nombre.toUpperCase();
    return upper.includes("GAS") || upper.includes("BALON") ? 50.0 : 20.0;
  }

  async function agregarAlCarrito(prod: ProductoCatalogo) {
    if (carrito.find((i) => i.productoId === prod.id)) {
      Alert.alert("Info", "Este producto ya está en el carrito.");
      return;
    }
    setCarrito((prev) => [
      {
        productoId: prod.id,
        productoNombre: prod.nombre,
        productoTipo: prod.tipo,
        cantidad: 1,
        precioUnitario: prod.precio,
        precioEnvase: getPrecioEnvaseDefault(prod),
        entregaEnvaseVacio: false,
        stockVaciosDisponibles: 0,
        cantidadCanje: 0,
        stockCarga: prod.stockActual,
      },
      ...prev,
    ]);
    setQueryCatalogo("");
    setMostrarCatalogo(false);
    borrarError("carrito");
    try {
      const stock = await apiClient<number>(
        `/productos/${prod.id}/vacio-disponible`,
      );
      setCarrito((prev) =>
        prev.map((i) => {
          if (i.productoId !== prod.id) return i;
          const sinStock = stock === 0;
          return {
            ...i,
            stockVaciosDisponibles: stock,
            entregaEnvaseVacio: sinStock ? false : i.entregaEnvaseVacio,
            cantidadCanje: sinStock ? 0 : i.cantidadCanje,
          };
        }),
      );
    } catch { }
  }

  function cambiarCantidad(productoId: number, delta: number) {
    setCantidadesTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
    setCarrito((prev) =>
      prev.map((i) => {
        if (i.productoId !== productoId) return i;
        const nuevaCantidad = Math.max(1, i.cantidad + delta);
        const nuevoCanje = i.entregaEnvaseVacio
          ? Math.min(nuevaCantidad, i.stockVaciosDisponibles)
          : 0;
        return { ...i, cantidad: nuevaCantidad, cantidadCanje: nuevoCanje };
      }),
    );
  }

  function cambiarCantidadTexto(productoId: number, val: string) {
    const soloDigitos = val.replace(/[^0-9]/g, "");
    setCantidadesTexto((prev) => ({ ...prev, [productoId]: soloDigitos }));
    if (soloDigitos === "") return;
    const parsed = parseInt(soloDigitos, 10);
    const nuevaCantidad = isNaN(parsed) || parsed < 1 ? 1 : parsed;
    setCarrito((prev) =>
      prev.map((i) => {
        if (i.productoId !== productoId) return i;
        const nuevoCanje = i.entregaEnvaseVacio
          ? Math.min(nuevaCantidad, i.stockVaciosDisponibles)
          : 0;
        return { ...i, cantidad: nuevaCantidad, cantidadCanje: nuevoCanje };
      }),
    );
  }

  function cambiarPrecio(productoId: number, val: string) {
    const cleaned = val.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosTexto((prev) => ({ ...prev, [productoId]: cleaned }));
    setCarrito((prev) =>
      prev.map((i) =>
        i.productoId === productoId
          ? { ...i, precioUnitario: parseFloat(cleaned) || 0 }
          : i,
      ),
    );
  }

  function quitarDelCarrito(productoId: number) {
    setCarrito((prev) => prev.filter((i) => i.productoId !== productoId));
    setPreciosTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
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
  }

  function cambiarPrecioEnvase(productoId: number, val: string) {
    const cleaned = val.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosEnvaseTexto((prev) => ({ ...prev, [productoId]: cleaned }));
    setCarrito((prev) =>
      prev.map((i) =>
        i.productoId === productoId
          ? { ...i, precioEnvase: parseFloat(cleaned) || 0 }
          : i,
      ),
    );
  }

  function toggleCanje(productoId: number) {
    setCarrito((prev) =>
      prev.map((i) => {
        if (i.productoId !== productoId) return i;
        const activando = !i.entregaEnvaseVacio;
        return {
          ...i,
          entregaEnvaseVacio: activando,
          cantidadCanje: activando
            ? Math.min(i.cantidad, i.stockVaciosDisponibles)
            : 0,
        };
      }),
    );
  }

  function borrarError(key: string) {
    setErrores((prev) => {
      const n = { ...prev };
      delete n[key];
      return n;
    });
  }

  function validar(): boolean {
    const e: Record<string, string> = {};
    if (tipo === "COMPRA_PRODUCTOS") {
      if (esProveedorNuevo) {
        if (!provNuevoNombre.trim())
          e.provNuevoNombre = "El nombre del proveedor es obligatorio.";
      } else {
        if (!proveedorSel) e.proveedor = "Selecciona un proveedor.";
      }
      if (carrito.length === 0) e.carrito = "Agrega al menos un producto.";
      const tipoExcedido = Object.entries(canjePorTipo).find(
        ([, data]) => data.solicitado > data.disponible,
      );
      if (tipoExcedido) {
        const [tipoProducto, data] = tipoExcedido;
        e.carrito =
          tipoProducto === "BIDON_AGUA"
            ? `Canje excedido en bidones: solicitaste ${data.solicitado} y solo hay ${data.disponible} vacíos disponibles.`
            : `Canje excedido en balones: solicitaste ${data.solicitado} y solo hay ${data.disponible} vacíos disponibles.`;
      }
      if (carrito.some((i) => i.precioUnitario <= 0))
        e.precios = "Todos los precios deben ser mayores a 0.";
    } else if (tipo === "SUELDO_EMPLEADO") {
      if (!empleadoSel) e.empleado = "Selecciona un empleado.";
      if (!monto || parseFloat(monto) <= 0)
        e.monto = "Ingresa un monto válido.";
    }
    setErrores(e);
    return Object.keys(e).length === 0;
  }

  async function guardarEgreso() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    if (!validar()) {
      isSubmittingRef.current = false;
      return;
    }
    setGuardando(true);
    try {
      let proveedorId: number | undefined;
      if (tipo === "COMPRA_PRODUCTOS" && esProveedorNuevo) {
        try {
          const nuevoProv = await apiClient<Proveedor>(
            API_ENDPOINTS.PROVEEDORES,
            {
              method: "POST",
              body: {
                nombre: provNuevoNombre.trim(),
                telefono: provNuevoTel.trim() || null,
              },
            },
          );
          proveedorId = nuevoProv.id;
          setProveedores((prev) => [...prev, nuevoProv]);
        } catch (e: any) {
          throw new Error(e.message || "No se pudo registrar el proveedor.");
        }
      }

      const now = new Date();
      const fechaISO = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      const payload: any = { tipo, fechaEgreso: fechaISO };

      if (tipo === "COMPRA_PRODUCTOS") {
        payload.proveedorId = proveedorId ?? proveedorSel!.id;
        if (descripcion.trim()) payload.descripcion = descripcion.trim();
        payload.detalles = carrito.map((i) => ({
          productoId: i.productoId,
          cantidad: i.cantidad,
          precioUnitario: i.precioUnitario,
          precioEnvaseAplicado: i.precioEnvase,
          entregaEnvaseVacio: i.entregaEnvaseVacio,
          cantidadCanje: i.cantidadCanje,
        }));
      } else if (tipo === "SUELDO_EMPLEADO") {
        payload.empleadoId = empleadoSel!.id;
        payload.monto = parseFloat(monto);
        if (descripcion.trim()) payload.descripcion = descripcion.trim();
      }

      await apiClient(API_ENDPOINTS.EGRESOS, { method: "POST", body: payload });

      setEgresoExitoso(true);
      setShowSuccessToast(true);
      setTimeout(() => {
        resetFormulario();
        router.replace("/(admin)/finanzas");
      }, 2800);
    } catch (e: any) {
      Alert.alert("Error", e.message || "No se pudo guardar.");
    } finally {
      isSubmittingRef.current = false;
      setGuardando(false);
    }
  }

  function resetFormulario() {
    cambiarTipo("COMPRA_PRODUCTOS");
    setFecha(new Date());
    setEgresoExitoso(false);
    setGuardando(false);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.backButton, isBlocked && { opacity: 0.5 }]}
          onPress={() => router.replace("/(admin)/finanzas")}
          disabled={isBlocked}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={isBlocked ? colors.tabInactive : colors.primary}
          />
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
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Tipo de Egreso</Text>
            <View style={styles.tipoRow}>
              {(
                [
                  {
                    key: "COMPRA_PRODUCTOS",
                    label: "Compra",
                    icon: "cart-outline",
                  },
                  {
                    key: "SUELDO_EMPLEADO",
                    label: "Sueldo",
                    icon: "cash-outline",
                  },
                ] as { key: TipoEgreso; label: string; icon: string }[]
              ).map(({ key, label, icon }) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.tipoBtn, tipo === key && styles.tipoBtnActive]}
                  onPress={() => cambiarTipo(key)}
                >
                  <Ionicons
                    name={icon as any}
                    size={18}
                    color={tipo === key ? colors.textOnPrimary : colors.primary}
                  />
                  <Text
                    style={[
                      styles.tipoBtnText,
                      tipo === key && styles.tipoBtnTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {tipo === "COMPRA_PRODUCTOS" && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Proveedor</Text>
                <View
                  style={[
                    styles.autocompleteWrapper,
                    esProveedorNuevo && { opacity: 0.45 },
                  ]}
                >
                  <View
                    style={[
                      styles.inputRow,
                      esProveedorNuevo && { backgroundColor: colors.surfaceAlt },
                    ]}
                  >
                    <Ionicons
                      name="search-outline"
                      size={16}
                      color={colors.textMuted}
                    />
                    <TextInput
                      style={[styles.inputInline, noOutline]}
                      value={queryProveedor}
                      onChangeText={(t) => {
                        if (esProveedorNuevo) return;
                        setQueryProveedor(t);
                        setMostrarProveedores(t.length > 0);
                        if (!t) setProveedorSel(null);
                        borrarError("proveedor");
                      }}
                      placeholder="Buscar proveedor..."
                      placeholderTextColor="#9CA3AF"
                      editable={!esProveedorNuevo && !isBlocked}
                    />
                    {queryProveedor.length > 0 && !esProveedorNuevo && (
                      <TouchableOpacity
                        onPress={() => {
                          setQueryProveedor("");
                          setProveedorSel(null);
                          setMostrarProveedores(false);
                        }}
                      >
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color="#9CA3AF"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                  {errores.proveedor && (
                    <Text style={styles.errorText}>{errores.proveedor}</Text>
                  )}
                  {!esProveedorNuevo &&
                    mostrarProveedores &&
                    proveedoresFiltrados.length > 0 && (
                      <View style={styles.dropdown}>
                        <ScrollView
                          nestedScrollEnabled
                          keyboardShouldPersistTaps="always"
                          style={{ maxHeight: 160 }}
                        >
                          {proveedoresFiltrados.map((p) => (
                            <TouchableOpacity
                              key={p.id}
                              style={styles.dropdownItem}
                              onPress={() => seleccionarProveedor(p)}
                            >
                              <Ionicons
                                name="storefront-outline"
                                size={14}
                                color={isDark ? colors.textOnPrimary : colors.primary}
                              />
                              <View style={{ flex: 1 }}>
                                <Text style={styles.dropdownText}>
                                  {p.nombre}
                                </Text>
                                {p.telefono && (
                                  <Text style={styles.dropdownSub}>
                                    {p.telefono}
                                  </Text>
                                )}
                              </View>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                  {!esProveedorNuevo &&
                    mostrarProveedores &&
                    proveedoresFiltrados.length === 0 &&
                    queryProveedor.length > 1 && (
                      <Text style={styles.emptyHint}>
                        Sin resultados para "{queryProveedor}"
                      </Text>
                    )}
                </View>
                <TouchableOpacity
                  style={styles.checkRow}
                  onPress={toggleProveedorNuevo}
                >
                  <Ionicons
                    name={esProveedorNuevo ? "checkbox" : "square-outline"}
                    size={22}
                    color={esProveedorNuevo ? colors.primary : colors.textMuted}
                  />
                  <Text style={styles.checkLabel}>
                    Registrar proveedor nuevo
                  </Text>
                </TouchableOpacity>
                {esProveedorNuevo && (
                  <View style={styles.nuevoForm}>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        Nombre del proveedor *
                      </Text>
                      <TextInput
                        style={[
                          styles.input,
                          errores.provNuevoNombre ? styles.inputError : null,
                          noOutline,
                        ]}
                        value={provNuevoNombre}
                        onChangeText={(t) => {
                          setProvNuevoNombre(t);
                          borrarError("provNuevoNombre");
                        }}
                        placeholder="Ej: Distribuidora San José"
                        placeholderTextColor="#9CA3AF"
                      />
                      {errores.provNuevoNombre && (
                        <Text style={styles.errorText}>
                          {errores.provNuevoNombre}
                        </Text>
                      )}
                    </View>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Teléfono (opcional)</Text>
                      <TextInput
                        style={[styles.input, noOutline]}
                        value={provNuevoTel}
                        onChangeText={(text) =>
                          setProvNuevoTel(
                            Platform.OS === "web"
                              ? text.replace(/[^0-9]/g, "")
                              : text,
                          )
                        }
                        placeholder="9 dígitos"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="phone-pad"
                        maxLength={9}
                      />
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Descripción <Text style={styles.opcional}>(opcional)</Text>
                </Text>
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

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Fecha del Egreso</Text>
                {Platform.OS === "web" ? (
                  <View style={styles.dateButton}>
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={isDark ? colors.textOnPrimary : colors.primary}
                    />
                    <input
                      type="date"
                      value={formatToYMD(fecha)}
                      onChange={(e: any) => {
                        const now = new Date();
                        setFecha(
                          new Date(
                            e.target.value +
                            `T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`,
                          ),
                        );
                      }}
                      style={
                        {
                          flex: 1,
                          border: "none",
                          outline: "none",
                          fontSize: 15,
                          color: isDark ? colors.textOnPrimary : colors.text,
                          backgroundColor: "transparent",
                        } as any
                      }
                    />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.dateButton}
                      onPress={() => setShowDatePicker(true)}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={isDark ? colors.textOnPrimary : colors.primary}
                      />
                      <Text style={styles.dateButtonText}>
                        {formatFechaAmigable(fecha)}
                      </Text>
                      <Ionicons
                        name="chevron-down-outline"
                        size={16}
                        color={isDark ? colors.textOnPrimary : colors.primary}
                      />
                    </TouchableOpacity>
                    {showDatePicker && (
                      <DateTimePicker
                        value={fecha}
                        mode="date"
                        display="default"
                        onChange={(_: any, d?: Date) => {
                          setShowDatePicker(false);
                          if (d) {
                            const now = new Date();
                            d.setHours(
                              now.getHours(),
                              now.getMinutes(),
                              now.getSeconds(),
                            );
                            setFecha(d);
                          }
                        }}
                      />
                    )}
                  </>
                )}
              </View>

              <View style={[styles.card, { zIndex: 50 }]}>
                <Text style={styles.sectionTitle}>Agregar Productos</Text>
                {loadingCatalogo ? (
                  <ActivityIndicator color={isDark ? colors.textOnPrimary : colors.primary} />
                ) : (
                  <>
                    <View
                      style={[
                        styles.inputRow,
                        errores.carrito ? styles.inputRowError : null,
                      ]}
                    >
                      <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                      <TextInput
                        style={[styles.inputInline, noOutline]}
                        value={queryCatalogo}
                        onChangeText={(t) => {
                          setQueryCatalogo(t);
                          setMostrarCatalogo(t.length > 0);
                          borrarError("carrito");
                        }}
                        placeholder="Buscar producto del catálogo..."
                        placeholderTextColor="#9CA3AF"
                        editable={!isBlocked}
                        onFocus={() => {
                          if (carrito.length === 0)
                            setTimeout(
                              () =>
                                scrollViewRef.current?.scrollTo({
                                  y: 550,
                                  animated: true,
                                }),
                              150,
                            );
                        }}
                      />
                      {queryCatalogo.length > 0 && (
                        <TouchableOpacity
                          onPress={() => {
                            setQueryCatalogo("");
                            setMostrarCatalogo(false);
                          }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={16}
                            color="#9CA3AF"
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                    {errores.carrito && (
                      <Text style={styles.errorText}>{errores.carrito}</Text>
                    )}
                    {mostrarCatalogo && catalogoFiltrado.length > 0 && (
                      <View style={styles.dropdown}>
                        <ScrollView
                          nestedScrollEnabled
                          keyboardShouldPersistTaps="always"
                          style={{ maxHeight: 253 }}
                        >
                          {catalogoFiltrado.map(({ carga, vacio }) => (
                            <TouchableOpacity
                              key={carga.id}
                              style={styles.dropdownItem}
                              onPress={() => agregarAlCarrito(carga)}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={styles.dropdownText}>
                                  {carga.nombre}
                                </Text>
                                <Text style={styles.dropdownSub}>
                                  Carga: {carga.stockActual}
                                  {vacio
                                    ? `  |  Vacio: ${vacio.stockActual}`
                                    : ""}
                                </Text>
                              </View>
                              <View style={{
                                backgroundColor: isDark ? colors.background : '#FFFFFF',
                                width: 24,
                                height: 24,
                                borderRadius: 12,
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                <Ionicons
                                  name="add"
                                  size={16}
                                  color={isDark ? colors.text : '#000'}
                                />
                              </View>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                    {mostrarCatalogo &&
                      catalogoFiltrado.length === 0 &&
                      queryCatalogo.length > 1 && (
                        <Text style={styles.emptyHint}>
                          Sin resultados para "{queryCatalogo}"
                        </Text>
                      )}
                  </>
                )}
              </View>

              {carrito.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Carrito · {carrito.length} producto
                    {carrito.length > 1 ? "s" : ""}
                  </Text>
                  {carrito.map((item, idx) => {
                    const esCanjeParcial =
                      item.entregaEnvaseVacio &&
                      item.cantidadCanje > 0 &&
                      item.cantidadCanje < item.cantidad;
                    const esCanjeTotal =
                      item.entregaEnvaseVacio &&
                      item.cantidadCanje >= item.cantidad;
                    const sinCanje = item.cantidad - item.cantidadCanje;
                    const costoEnvase = sinCanje * item.precioEnvase;
                    const totalItem =
                      item.precioUnitario * item.cantidad + costoEnvase;
                    const cardStyle = esCanjeTotal
                      ? styles.envaseCardCanjeTotal
                      : esCanjeParcial
                        ? styles.envaseCardCanjeParcial
                        : styles.envaseCard;
                    return (
                      <View
                        key={item.productoId}
                        style={[
                          styles.carritoItem,
                          idx === 0 && { borderTopWidth: 0 },
                        ]}
                      >
                        <View style={styles.carritoItemHeader}>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={styles.carritoNombre}
                              numberOfLines={2}
                            >
                              {item.productoNombre}
                            </Text>
                            <Text style={styles.carritoStock}>
                              Carga: {item.stockCarga} · Vacíos por tipo:{" "}
                              {item.stockVaciosDisponibles}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => quitarDelCarrito(item.productoId)}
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
                          <View style={styles.precioCol}>
                            <Text style={styles.precioLabel}>Cant.</Text>
                            <View style={styles.cantidadRow}>
                              <TouchableOpacity
                                style={[
                                  styles.cantidadBtn,
                                  isBlocked && { opacity: 0.5 },
                                ]}
                                onPress={() =>
                                  cambiarCantidad(item.productoId, -1)
                                }
                                disabled={isBlocked}
                              >
                                <Ionicons
                                  name="remove"
                                  size={18}
                                  color={colors.textOnPrimary}
                                />
                              </TouchableOpacity>
                              <TextInput
                                style={[styles.cantidadValor, noOutline]}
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
                                ]}
                                onPress={() =>
                                  cambiarCantidad(item.productoId, +1)
                                }
                                disabled={isBlocked}
                              >
                                <Ionicons
                                  name="add"
                                  size={18}
                                  color={colors.textOnPrimary}
                                />
                              </TouchableOpacity>
                            </View>
                          </View>
                          <View style={styles.precioCol}>
                            <Text style={styles.precioLabel}>C. Unit.</Text>
                            <View style={styles.precioWrapper}>
                              <Text style={styles.precioPrefix}>S/</Text>
                              <TextInput
                                style={[styles.precioInput, noOutline]}
                                value={
                                  preciosTexto[item.productoId] !== undefined
                                    ? preciosTexto[item.productoId]
                                    : item.precioUnitario > 0
                                      ? String(item.precioUnitario)
                                      : ""
                                }
                                onChangeText={(v) =>
                                  cambiarPrecio(item.productoId, v)
                                }
                                keyboardType="decimal-pad"
                                placeholder="0.00"
                                placeholderTextColor="#9CA3AF"
                                editable={!isBlocked}
                              />
                            </View>
                          </View>
                          <View style={styles.subtotalBox}>
                            <Text style={styles.subtotalLabel}>
                              Subtotal prod.
                            </Text>
                            <Text style={styles.subtotalValor}>
                              S/{" "}
                              {(item.precioUnitario * item.cantidad).toFixed(2)}
                            </Text>
                          </View>
                        </View>

                        <View style={cardStyle}>
                          <View style={styles.envaseCardHeader}>
                            <View style={styles.envaseCardTitleRow}>
                              <Text
                                style={[
                                  styles.envaseCardTitle,
                                  esCanjeTotal && styles.envaseCardTitleCanje,
                                  esCanjeParcial &&
                                  styles.envaseCardTitleParcial,
                                ]}
                              >
                                Depósito de envase
                              </Text>
                            </View>
                            {esCanjeTotal && (
                              <View style={styles.canjeBadge}>
                                <Ionicons
                                  name="checkmark-circle"
                                  size={12}
                                  color="#166534"
                                />
                                <Text style={styles.canjeBadgeText}>
                                  Canje total
                                </Text>
                              </View>
                            )}
                            {esCanjeParcial && (
                              <View style={styles.canjeBadgeParcial}>
                                <Ionicons
                                  name="alert-circle"
                                  size={12}
                                  color="#92400E"
                                />
                                <Text style={styles.canjeBadgeParcialText}>
                                  Parcial
                                </Text>
                              </View>
                            )}
                          </View>
                          <View style={styles.envaseCardPrecioRow}>
                            <Text
                              style={[
                                styles.envaseCardLabel,
                                esCanjeTotal && styles.envaseCardLabelCanje,
                                esCanjeParcial && styles.envaseCardTitleParcial,
                              ]}
                            >
                              Precio por envase:
                            </Text>
                            {esCanjeTotal ? (
                              <Text style={styles.envasePrecioTachado}>
                                S/{" "}
                                {item.precioEnvase > 0
                                  ? item.precioEnvase.toFixed(2)
                                  : "0.00"}
                              </Text>
                            ) : (
                              <View style={styles.envaseInputWrapper}>
                                <Text style={styles.envasePrefix}>S/</Text>
                                <TextInput
                                  style={[
                                    styles.envaseInput,
                                    noOutline,
                                    !(item.precioEnvase > 0) &&
                                    styles.envaseInputError,
                                  ]}
                                  value={
                                    preciosEnvaseTexto[item.productoId] !==
                                      undefined
                                      ? preciosEnvaseTexto[item.productoId]
                                      : item.precioEnvase > 0
                                        ? String(item.precioEnvase)
                                        : ""
                                  }
                                  onChangeText={(t) =>
                                    cambiarPrecioEnvase(item.productoId, t)
                                  }
                                  keyboardType="decimal-pad"
                                  placeholder="0.00"
                                  placeholderTextColor="#EF4444"
                                  editable={!isBlocked}
                                />
                              </View>
                            )}
                          </View>
                          {!(item.precioEnvase > 0) && !esCanjeTotal && (
                            <Text style={styles.envasePrecioAviso}>
                              ⚠ Ingresa el precio del envase para continuar
                            </Text>
                          )}

                          {esCanjeParcial && (
                            <>
                              <View style={styles.envaseCardPrecioRow}>
                                <Text style={styles.parcialLineLabel}>
                                  Canje: {item.cantidadCanje} u.
                                </Text>
                                <Text style={styles.parcialLineValCanje}>
                                  S/ 0.00
                                </Text>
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
                                Solo tienes {item.stockVaciosDisponibles}{" "}
                                envases vacíos disponibles para este tipo
                              </Text>
                            </>
                          )}
                          <View style={styles.envaseCardToggleRow}>
                            <View style={styles.envaseCardToggleLabel}>
                              <Ionicons
                                name="swap-horizontal-outline"
                                size={14}
                                color={isDark ? colors.textOnPrimary : colors.primary}
                              />
                              <Text style={styles.envaseCardToggleText}>
                                Entrega envase vacío (canje)
                              </Text>
                            </View>
                            <Switch
                              value={
                                item.stockVaciosDisponibles === 0
                                  ? false
                                  : item.entregaEnvaseVacio
                              }
                              onValueChange={() => {
                                if (
                                  !isBlocked &&
                                  item.stockVaciosDisponibles > 0
                                )
                                  toggleCanje(item.productoId);
                              }}
                              trackColor={{
                                false: "#E5E7EB",
                                true: "#86EFAC",
                              }}
                              thumbColor={
                                item.entregaEnvaseVacio &&
                                  item.stockVaciosDisponibles > 0
                                  ? "#166534"
                                  : "#9CA3AF"
                              }
                              ios_backgroundColor="#E5E7EB"
                              disabled={
                                isBlocked || item.stockVaciosDisponibles === 0
                              }
                            />
                          </View>
                          {item.stockVaciosDisponibles === 0 && (
                            <Text
                              style={{
                                fontSize: 12,
                                color: "#9CA3AF",
                                marginTop: 4,
                              }}
                            >
                              Sin vacíos disponibles para canje
                            </Text>
                          )}
                        </View>

                        <View style={styles.priceSummary}>
                          <View style={styles.priceSummaryRow}>
                            <Text style={styles.priceSummaryLabel}>
                              Producto × {item.cantidad}
                            </Text>
                            <Text style={styles.priceSummaryValue}>
                              S/{" "}
                              {(item.precioUnitario * item.cantidad).toFixed(2)}
                            </Text>
                          </View>
                          {item.entregaEnvaseVacio &&
                            item.cantidadCanje > 0 && (
                              <View style={styles.priceSummaryRow}>
                                <Text style={styles.priceSummaryLabelCanje}>
                                  Depósito canjeado × {item.cantidadCanje}
                                </Text>
                                <Text style={styles.priceSummaryValueCanje}>
                                  S/ 0.00
                                </Text>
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
                            <Text style={styles.priceSummaryTotal}>
                              Total ítem
                            </Text>
                            <Text style={styles.priceSummaryTotalVal}>
                              S/ {totalItem.toFixed(2)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                  {errores.precios && (
                    <Text style={styles.errorText}>{errores.precios}</Text>
                  )}
                  <View style={styles.totalCard}>
                    <Text style={styles.totalLabel}>TOTAL COMPRA</Text>
                    <Text style={styles.totalValor}>
                      S/ {totalCompra.toFixed(2)}
                    </Text>
                  </View>
                </View>
              )}
            </>
          )}

          {tipo === "SUELDO_EMPLEADO" && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Empleado</Text>
                <View style={styles.autocompleteWrapper}>
                  {loadingEmpleados ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <View
                        style={[
                          styles.inputRow,
                          errores.empleado ? styles.inputRowError : null,
                        ]}
                      >
                        <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                        <TextInput
                          style={[styles.inputInline, noOutline]}
                          value={queryEmpleado}
                          onChangeText={(t) => {
                            setQueryEmpleado(t);
                            setMostrarEmpleados(t.length > 0);
                            if (!t) setEmpleadoSel(null);
                            borrarError("empleado");
                          }}
                          placeholder="Buscar empleado..."
                          placeholderTextColor="#9CA3AF"
                          editable={!isBlocked}
                        />
                        {queryEmpleado.length > 0 && (
                          <TouchableOpacity
                            onPress={() => {
                              setQueryEmpleado("");
                              setEmpleadoSel(null);
                              setMostrarEmpleados(false);
                              setMonto("");
                            }}
                          >
                            <Ionicons
                              name="close-circle"
                              size={16}
                              color="#9CA3AF"
                            />
                          </TouchableOpacity>
                        )}
                      </View>
                      {errores.empleado && (
                        <Text style={styles.errorText}>{errores.empleado}</Text>
                      )}
                      {mostrarEmpleados && empleadosFiltrados.length > 0 && (
                        <View style={styles.dropdown}>
                          <ScrollView
                            nestedScrollEnabled
                            keyboardShouldPersistTaps="always"
                            style={{ maxHeight: 176 }}
                          >
                            {empleadosFiltrados.map((e) => (
                              <TouchableOpacity
                                key={e.id}
                                style={styles.dropdownItem}
                                onPress={() => seleccionarEmpleado(e)}
                              >
                                <Ionicons
                                  name="person-outline"
                                  size={14}
                                  color={isDark ? colors.textOnPrimary : colors.primary}
                                />
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.dropdownText}>
                                    {limpiarNombre(e.nombreCompleto)}
                                  </Text>
                                  <Text style={styles.dropdownSub}>
                                    DNI: {e.dni} · Sueldo: S/{" "}
                                    {e.sueldo.toFixed(2)}
                                  </Text>
                                </View>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        </View>
                      )}
                      {mostrarEmpleados &&
                        empleadosFiltrados.length === 0 &&
                        queryEmpleado.length > 1 && (
                          <Text style={styles.emptyHint}>
                            Sin resultados para "{queryEmpleado}"
                          </Text>
                        )}
                    </>
                  )}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Monto a Pagar</Text>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Monto (S/) *</Text>
                  <TextInput
                    style={[
                      styles.input,
                      errores.monto ? styles.inputError : null,
                      noOutline,
                      { backgroundColor: colors.surfaceAlt, color: colors.textSecondary },
                    ]}
                    value={monto}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="decimal-pad"
                    editable={false}
                  />
                  {errores.monto && (
                    <Text style={styles.errorText}>{errores.monto}</Text>
                  )}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Descripción <Text style={styles.opcional}>(opcional)</Text>
                </Text>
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

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Fecha del Egreso</Text>
                {Platform.OS === "web" ? (
                  <View style={styles.dateButton}>
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={isDark ? colors.primary : "#315762"}
                    />
                    <input
                      type="date"
                      value={formatToYMD(fecha)}
                      onChange={(e: any) => {
                        if (!isBlocked) {
                          const now = new Date();
                          setFecha(
                            new Date(
                              e.target.value +
                              `T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`,
                            ),
                          );
                        }
                      }}
                      disabled={isBlocked}
                      style={
                        {
                          flex: 1,
                          border: "none",
                          outline: "none",
                          fontSize: 15,
                          color: isDark ? colors.text : "black",
                          WebkitTextFillColor: isDark ? colors.text : "black",
                          backgroundColor: "transparent",
                          opacity: 1,
                        } as any
                      }
                    />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.dateButton}
                      onPress={() => setShowDatePicker(true)}
                      disabled={isBlocked}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={isDark ? colors.primary : "#315762"}
                      />
                      <Text style={styles.dateButtonText}>
                        {formatFechaAmigable(fecha)}
                      </Text>
                      <Ionicons
                        name="chevron-down-outline"
                        size={16}
                        color={isDark ? colors.textSecondary : "#374151"}
                      />
                    </TouchableOpacity>
                    {showDatePicker && (
                      <DateTimePicker
                        value={fecha}
                        mode="date"
                        display="default"
                        onChange={(_: any, d?: Date) => {
                          setShowDatePicker(false);
                          if (d) {
                            const now = new Date();
                            d.setHours(
                              now.getHours(),
                              now.getMinutes(),
                              now.getSeconds(),
                            );
                            setFecha(d);
                          }
                        }}
                      />
                    )}
                  </>
                )}
              </View>
            </>
          )}
          <View style={{ height: 120 }} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: esPC ? 24 : 70 }]}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.6 }]}
            onPress={() => router.replace("/(admin)/finanzas")}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btnGuardar,
              (!puedeGuardarEgreso || isBlocked) && styles.btnGuardarDisabled,
            ]}
            onPress={guardarEgreso}
            disabled={!puedeGuardarEgreso || isBlocked}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.btnGuardarText}>Guardar Egreso</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {showSuccessToast && (
        <Animated.View
          style={[styles.toast, { transform: [{ translateY: slideAnim }] }]}
        >
          <Ionicons name="checkmark-circle" size={24} color={colors.textOnPrimary} />
          <Text style={styles.toastText}>Egreso registrado correctamente</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingTop: 0 },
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
    color: colors.text,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  opcional: {
    fontSize: 12,
    fontWeight: "400",
    color: colors.textMuted,
    textTransform: "none",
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
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  tipoBtnActive: { backgroundColor: colors.primary },
  tipoBtnText: { fontSize: 14, fontWeight: "600", color: colors.primary },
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
    shadowColor: "#000",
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
    color: colors.textMuted,
    textAlign: "center",
    paddingVertical: 8,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  checkLabel: { fontSize: 14, color: colors.textSecondary, fontWeight: "500" },
  nuevoForm: { gap: 10 },
  fieldGroup: { gap: 4 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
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
  inputMultiline: { height: 72, textAlignVertical: "top" },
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
  dateButtonText: { fontSize: 15, color: isDark ? colors.text : "#000000", flex: 1 },
  carritoItem: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: 14,
    gap: 10,
  },
  carritoItemHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  carritoNombre: { fontSize: 15, fontWeight: "700", color: colors.text },
  carritoStock: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: "500",
  },
  eliminarBtn: { padding: 6 },
  qtyPriceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    flexWrap: "wrap",
    gap: 10,
  },
  precioCol: { flexDirection: "column", alignItems: "flex-start", gap: 3 },
  precioLabel: {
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
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    width: 36,
    height: 36,
  },
  cantidadValor: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    width: 80,
    textAlign: "center",
    paddingHorizontal: 2,
  },
  precioWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 40,
    width: 110,
    backgroundColor: colors.surface,
    gap: 4,
    overflow: "hidden",
  },
  precioPrefix: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  precioInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    padding: 0,
    textAlign: "right",
  },
  subtotalBox: { flex: 1, minWidth: 110, alignItems: "flex-end" },
  subtotalLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  subtotalValor: { fontSize: 16, fontWeight: "700", color: colors.primary },
  envaseCard: {
    borderWidth: 1.5,
    borderColor: colors.warning,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#FFFBEB",
    padding: 10,
    gap: 8,
  },
  envaseCardCanjeTotal: {
    borderWidth: 1.5,
    borderColor: colors.success,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#F0FDF4",
    padding: 10,
    gap: 8,
  },
  envaseCardCanjeParcial: {
    borderWidth: 1.5,
    borderColor: colors.warning,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#FFFBEB",
    padding: 10,
    gap: 8,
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
  envaseCardTitleParcial: { color: colors.warning },
  canjeBadgeParcial: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: isDark ? colors.surface : "#FEF3C7",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  canjeBadgeParcialText: { fontSize: 11, fontWeight: "700", color: colors.warning },
  parcialLineLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: "500" },
  parcialLineValCanje: { fontSize: 13, fontWeight: "700", color: colors.success },
  parcialLineValAmber: { fontSize: 13, fontWeight: "700", color: colors.warning },
  parcialAviso: {
    fontSize: 11,
    color: colors.warning,
    fontWeight: "600",
    marginTop: 2,
  },
  envasePrecioAviso: {
    fontSize: 11,
    color: colors.error,
    fontWeight: "600",
    marginTop: 3,
    marginLeft: 2,
  },
  envaseInputError: { borderColor: colors.error, color: colors.error },
  canjeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: isDark ? colors.surface : "#DCFCE7",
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
    color: colors.textMuted,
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
    backgroundColor: colors.surfaceAlt,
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
  priceSummaryValue: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  priceSummaryLabelAmber: { fontSize: 12, color: colors.warning, fontWeight: "500" },
  priceSummaryValueAmber: { fontSize: 12, fontWeight: "700", color: colors.warning },
  priceSummaryLabelCanje: { fontSize: 12, color: colors.success, fontWeight: "500" },
  priceSummaryValueCanje: { fontSize: 12, fontWeight: "700", color: colors.success },
  priceSummaryDivider: {
    height: 1,
    backgroundColor: colors.divider,
    marginVertical: 3,
  },
  priceSummaryTotal: { fontSize: 13, fontWeight: "700", color: colors.text },
  priceSummaryTotalVal: { fontSize: 15, fontWeight: "800", color: colors.text },
  totalCard: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 2,
    borderColor: colors.primary,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  totalValor: { fontSize: 24, fontWeight: "bold", color: colors.text },
  footer: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 70,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerInner: { flexDirection: "row", gap: 12, flex: 1, minHeight: 51 },
  footerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  btnCancelar: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  btnCancelarText: { fontSize: 16, fontWeight: "700", color: colors.textSecondary },
  btnGuardar: {
    flex: 2,
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  btnGuardarDisabled: { backgroundColor: colors.tabInactive },
  btnGuardarText: { fontSize: 16, fontWeight: "700", color: colors.textOnPrimary },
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    zIndex: 9999,
  },
  toastText: { color: colors.textOnPrimary, fontSize: 15, fontWeight: "600" },
});
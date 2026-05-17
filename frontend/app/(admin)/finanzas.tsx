import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ActivityIndicator,
  Alert,
  RefreshControl,
  TextInput,
  ScrollView,
  Platform,
  Modal,
  Pressable,
  Animated,
  useWindowDimensions,
  StatusBar,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  FluentMoneyCalculator20RegularIcon,
  VaadinStockIcon,
  WhhCashregisterIcon,
} from "@/components/ui/custom-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useFocusEffect, router, useLocalSearchParams } from "expo-router";
import FechaPersonalizadaModal from "@/components/modals/FechaPersonalizadaModal";
import { useTheme } from "@/contexts/ThemeContext";
import { ThemePalette } from "@/constants/colors";

interface Venta {
  id: number;
  fechaVenta: string;
  total: number;
  tipoVenta: "CONTADO" | "CREDITO";
  estado?: string;
  usuarioId: number;
  usuarioNombre: string;
  clienteId: number;
  clienteNombre: string;
  detalles: DetalleVenta[];
  montoPagado?: number;
  saldoPendiente?: number;
}
interface DetalleVenta {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvaseAplicado: number;
  subtotal: number;
  canje: boolean;
}
interface DetalleEgreso {
  id: number;
  productoId: number;
  productoNombre: string;
  productoOrigenId?: number;
  productoOrigenNombre?: string;
  productoOrigenTipo?: string;
  productoOrigenEstado?: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  precioEnvaseAplicado?: number;
  entregaEnvaseVacio?: boolean;
  cantidadCanje?: number;
}
interface Egreso {
  id: number;
  fechaEgreso: string;
  descripcion: string;
  monto: number;
  tipo: "COMPRA_PRODUCTOS" | "SUELDO_EMPLEADO";
  usuarioRegistroId: number;
  usuarioRegistroNombre: string;
  proveedorId?: number;
  proveedorNombre?: string;
  empleadoId?: number;
  empleadoNombre?: string;
  detalles?: DetalleEgreso[];
}

const ventaCuentaEnIngresos = (venta: Venta): boolean =>
  venta.tipoVenta !== "CREDITO" || venta.estado === "PAGADO";

const formatMontoInteligente = (monto: number): string => {
  if (monto >= 1000000) {
    return `S/ ${(monto / 1000000).toFixed(1)}M`;
  }
  if (monto >= 10000) {
    return `S/ ${(monto / 1000).toFixed(1)}K`;
  }
  return `S/ ${monto.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const ItemMenuButton = ({
  onPress,
  size,
}: {
  onPress: (pos: { x: number; y: number }) => void;
  size: number;
}) => {
  const btnRef = useRef<View>(null);
  return (
    <TouchableOpacity
      ref={btnRef as any}
      onPress={() => {
        btnRef.current?.measure((x, y, width, height, pageX, pageY) => {
          onPress({ x: pageX, y: pageY + height });
        });
      }}
      style={{ padding: 4 }}
    >
      <Ionicons name="ellipsis-vertical" size={size} color="#9CA3AF" />
    </TouchableOpacity>
  );
};

type TabType = "ingresos" | "egresos";

export default function FinanzasScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const params = useLocalSearchParams();
  const tabParamRaw = params.tab;
  const tabParam = Array.isArray(tabParamRaw) ? tabParamRaw[0] : tabParamRaw;

  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const insets = useSafeAreaInsets();

  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerAnim = useRef(new Animated.Value(-400)).current;
  const DRAWER_WIDTH = esPC ? 420 : 300;
  const [topeToastVisible, setTopeToastVisible] = useState(false);
  const topeToastAnim = useRef(new Animated.Value(-80)).current;

  const mostrarTopeToast = () => {
    setTopeToastVisible(true);
    topeToastAnim.setValue(-80);
    Animated.sequence([
      Animated.timing(topeToastAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(2200),
      Animated.timing(topeToastAnim, {
        toValue: -80,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setTopeToastVisible(false));
  };

  const abrirDrawer = () => {
    setDrawerVisible(true);
    Animated.timing(drawerAnim, {
      toValue: 0,
      duration: 280,
      useNativeDriver: true,
    }).start();
  };
  const cerrarDrawer = () => {
    Animated.timing(drawerAnim, {
      toValue: -400,
      duration: 240,
      useNativeDriver: true,
    }).start(() => setDrawerVisible(false));
  };

  const [activeTab, setActiveTab] = useState<TabType>(
    tabParam === "egresos" ? "egresos" : "ingresos",
  );
  const [ventasSeleccionadas, setVentasSeleccionadas] = useState<Set<string>>(
    new Set(),
  );
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [paginaVentas, setPaginaVentas] = useState(1);
  const [egresosSeleccionados, setEgresosSeleccionados] = useState<Set<number>>(
    new Set(),
  );
  const [todosLosEgresos, setTodosLosEgresos] = useState<Egreso[]>([]);
  const [fechaInicio, setFechaInicio] = useState<Date | null>(null);
  const [fechaFin, setFechaFin] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"TODOS" | "CONTADO" | "CREDITO">(
    "TODOS",
  );
  const [filtroFechaRapida, setFiltroFechaRapida] = useState<
    "TODOS" | "HOY" | "AYER" | "PERSONALIZADO"
  >("TODOS");
  const [searchDescripcion, setSearchDescripcion] = useState("");
  const [tipoEgreso, setTipoEgreso] = useState<string>("");
  const [todasLasVentas, setTodasLasVentas] = useState<Venta[]>([]);
  const [mostrarModalFechaPersonalizada, setMostrarModalFechaPersonalizada] =
    useState(false);
  const [modalFiltrosIngresosVisible, setModalFiltrosIngresosVisible] =
    useState(false);
  const [modalFiltrosEgresosVisible, setModalFiltrosEgresosVisible] =
    useState(false);
  const [filtroFechaEgresos, setFiltroFechaEgresos] = useState<
    "TODOS" | "HOY" | "AYER" | "PERSONALIZADO"
  >("TODOS");
  const [fechaInicioEgresos, setFechaInicioEgresos] = useState<Date | null>(
    null,
  );
  const [fechaFinEgresos, setFechaFinEgresos] = useState<Date | null>(null);
  const [
    mostrarFechaPersonalizadaEgresos,
    setMostrarFechaPersonalizadaEgresos,
  ] = useState(false);
  const [mostrarModalResumen, setMostrarModalResumen] = useState(false);
  const [mostrarModalResumenEgresos, setMostrarModalResumenEgresos] =
    useState(false);
  const [paginaEgresos, setPaginaEgresos] = useState(1);

  const [modalOpcionesVisible, setModalOpcionesVisible] = useState(false);
  const [opcionesPos, setOpcionesPos] = useState({ x: 0, y: 0 });
  const [ventaParaOpciones, setVentaParaOpciones] = useState<Venta | null>(null);
  const [egresoParaOpciones, setEgresoParaOpciones] = useState<Egreso | null>(null);
  const [tipoOpciones, setTipoOpciones] = useState<"INGRESO" | "EGRESO">("INGRESO");

  const hasVentasRef = useRef(false);
  const hasEgresosRef = useRef(false);
  const isActiveRef = useRef(true);
  const obtenerFechaStringLima = (offsetDias = 0) => {
    const now = new Date();
    const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
    const limaDate = new Date(utcMs - (5 * 3600000));
    if (offsetDias !== 0) {
      limaDate.setDate(limaDate.getDate() + offsetDias);
    }
    const y = limaDate.getFullYear();
    const m = String(limaDate.getMonth() + 1).padStart(2, '0');
    const d = String(limaDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const toYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  useFocusEffect(
    React.useCallback(() => {
      isActiveRef.current = true;
      if (activeTab === "ingresos") cargarVentas(hasVentasRef.current);
      else cargarEgresos(hasEgresosRef.current);
      return () => {
        isActiveRef.current = false;
      };
    }, [activeTab]),
  );

  useEffect(() => {
    if (tabParam === "ingresos" || tabParam === "egresos") {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const ventasFiltradas = useMemo(() => {
    let base = [...todasLasVentas];
    if (filtroTipo !== "TODOS")
      base = base.filter((v) => v.tipoVenta === filtroTipo);

    if (filtroFechaRapida === "HOY") {
      const hoyStr = obtenerFechaStringLima();
      base = base.filter((v) => (v.fechaVenta || "").split("T")[0] === hoyStr);
    } else if (filtroFechaRapida === "AYER") {
      const ayerStr = obtenerFechaStringLima(-1);
      base = base.filter((v) => (v.fechaVenta || "").split("T")[0] === ayerStr);
    } else if (filtroFechaRapida === "PERSONALIZADO") {
      if (fechaInicio) {
        const inicioStr = toYMD(fechaInicio);
        base = base.filter((v) => (v.fechaVenta || "").split("T")[0] >= inicioStr);
      }
      if (fechaFin) {
        const finStr = toYMD(fechaFin);
        base = base.filter((v) => (v.fechaVenta || "").split("T")[0] <= finStr);
      }
    }


    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      base = base.filter((v) => v.clienteNombre.toLowerCase().includes(q));
    }
    return base.sort((a, b) =>
      (b.fechaVenta || "").localeCompare(a.fechaVenta || "")
    );
  }, [
    todasLasVentas,
    searchQuery,
    fechaInicio,
    fechaFin,
    filtroTipo,
    filtroFechaRapida,
  ]);

  const TIPO_EGRESO_LABELS: { [k: string]: string } = {
    COMPRA_PRODUCTOS: "Compra de Productos",
    SUELDO_EMPLEADO: "Sueldo de Empleado",
  };

  const egresosFiltrados = useMemo(() => {
    let base = [...todosLosEgresos];
    if (searchDescripcion.trim()) {
      const q = searchDescripcion.toLowerCase();
      base = base.filter(
        (e) =>
          e.tipo.toLowerCase().includes(q) ||
          (TIPO_EGRESO_LABELS[e.tipo] ?? "").toLowerCase().includes(q),
      );
    }
    if (tipoEgreso) base = base.filter((e) => e.tipo === tipoEgreso);
    if (fechaInicioEgresos) {
      const iStr = toYMD(fechaInicioEgresos);
      base = base.filter((e) => (e.fechaEgreso || "").split("T")[0] >= iStr);
    }
    if (fechaFinEgresos) {
      const fStr = toYMD(fechaFinEgresos);
      base = base.filter((e) => (e.fechaEgreso || "").split("T")[0] <= fStr);
    }
    return base.sort((a, b) =>
      (b.fechaEgreso || "").localeCompare(a.fechaEgreso || "")
    );
  }, [
    todosLosEgresos,
    searchDescripcion,
    tipoEgreso,
    fechaInicioEgresos,
    fechaFinEgresos,
  ]);



  useEffect(() => {
    setPaginaVentas(1);
  }, [
    searchQuery,
    fechaInicio,
    fechaFin,
    filtroTipo,
    filtroFechaRapida,
    todasLasVentas,
  ]);
  useEffect(() => {
    setPaginaEgresos(1);
  }, [
    searchDescripcion,
    tipoEgreso,
    fechaInicioEgresos,
    fechaFinEgresos,
    filtroFechaEgresos,
    todosLosEgresos,
  ]);

  const cargarVentas = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const [ventasData, creditosData] = await Promise.all([
        apiClient<any[]>(API_ENDPOINTS.VENTAS),
        apiClient<any[]>(API_ENDPOINTS.VENTAS_CREDITO),
      ]);
      if (!isActiveRef.current) return;
      const normales: Venta[] = ventasData.map((v) => ({
        ...v,
        tipoVenta: "CONTADO" as const,
      }));
      const creditos: Venta[] = creditosData.map((c) => ({
        id: c.id,
        fechaVenta: c.fechaVenta,
        total: Number(c.montoTotal ?? 0),
        tipoVenta: "CREDITO" as const,
        estado: c.estado ?? "PENDIENTE",
        usuarioId: c.usuarioRegistroId ?? 0,
        usuarioNombre: c.usuarioRegistroNombre ?? "",
        clienteId: c.clienteCreditoId ?? 0,
        clienteNombre: c.clienteCreditoNombre ?? "",
        montoPagado: Number(c.montoPagado ?? 0),
        saldoPendiente: Number(c.saldoPendiente ?? 0),
        detalles: (c.detalles ?? []).map((d: any) => ({
          id: d.id,
          productoId: d.productoId,
          productoNombre: d.productoNombre,
          cantidad: d.cantidad,
          precioUnitario: Number(d.precioUnitario ?? 0),
          subtotal: Number(d.subtotal ?? 0),
          entregaEnvaseVacio: d.canje ?? false,
        })),
      }));
      const sorted = [...normales, ...creditos].sort((a, b) =>
        (b.fechaVenta || "").localeCompare(a.fechaVenta || "")
      );
      if (!isActiveRef.current) return;
      setTodasLasVentas(sorted);
      hasVentasRef.current = true;
    } catch {
      if (isActiveRef.current)
        Alert.alert("Error", "No se pudo conectar con el servidor");
    } finally {
      if (isActiveRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const cargarEgresos = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const data = await apiClient<Egreso[]>(API_ENDPOINTS.EGRESOS);
      if (!isActiveRef.current) return;
      const sorted = data.sort((a, b) => (b.fechaEgreso || "").localeCompare(a.fechaEgreso || ""));
      if (!isActiveRef.current) return;
      setTodosLosEgresos(sorted);
      hasEgresosRef.current = true;
    } catch {
      if (isActiveRef.current)
        Alert.alert("Error", "No se pudieron cargar los egresos");
    } finally {
      if (isActiveRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const MAX_SELECCION = 100;

  const toggleSeleccionVenta = (idUnico: string) => {
    setVentasSeleccionadas((prev) => {
      const s = new Set(prev);
      if (s.has(idUnico)) {
        s.delete(idUnico);
      } else {
        if (s.size >= MAX_SELECCION) {
          mostrarTopeToast();
          return prev;
        }
        s.add(idUnico);
      }
      return s;
    });
  };
  const toggleSeleccionEgreso = (id: number) => {
    setEgresosSeleccionados((prev) => {
      const s = new Set(prev);
      if (s.has(id)) {
        s.delete(id);
      } else {
        if (s.size >= MAX_SELECCION) {
          mostrarTopeToast();
          return prev;
        }
        s.add(id);
      }
      return s;
    });
  };

  const calcularResumenFinanciero = () =>
    ventasFiltradas.reduce(
      (acc, v) => {
        const m = v.total ?? 0;
        if (v.tipoVenta === "CREDITO") {
          acc.porCobrar += v.saldoPendiente ?? 0;
          if (ventaCuentaEnIngresos(v)) {
            acc.credito += m;
            acc.total += m;
          }
        } else {
          acc.contado += m;
          acc.total += m;
        }
        return acc;
      },
      { contado: 0, credito: 0, total: 0, porCobrar: 0 },
    );

  const calcularTotalSeleccionadas = () =>
    todasLasVentas
      .filter((v) => ventasSeleccionadas.has(`${v.tipoVenta}-${v.id}`))
      .reduce((s, v) => s + v.total, 0);

  const calcularTotalEgresosSeleccionados = () =>
    egresosFiltrados
      .filter((e) => egresosSeleccionados.has(e.id))
      .reduce((s, e) => s + e.monto, 0);

  const obtenerVentasSeleccionadasDetalle = () =>
    todasLasVentas.filter((v) =>
      ventasSeleccionadas.has(`${v.tipoVenta}-${v.id}`),
    );

  const obtenerEgresosSeleccionadosDetalle = () =>
    egresosFiltrados.filter((e) => egresosSeleccionados.has(e.id));

  const calcularDesglosePorProducto = () => {
    const desglose: {
      [k: string]: {
        cantidad: number;
        total: number;
        intercambio: { cantidad: number; total: number };
        pagadoPorPrecio: {
          [precio: string]: { cantidad: number; total: number };
        };
      };
    } = {};
    obtenerVentasSeleccionadasDetalle().forEach((v) => {
      v.detalles.forEach((d) => {
        if (!desglose[d.productoNombre])
          desglose[d.productoNombre] = {
            cantidad: 0,
            total: 0,
            intercambio: { cantidad: 0, total: 0 },
            pagadoPorPrecio: {},
          };
        desglose[d.productoNombre].cantidad += d.cantidad;
        desglose[d.productoNombre].total += d.subtotal;
        if (esEnvaseEntregado(d)) {
          desglose[d.productoNombre].intercambio.cantidad += d.cantidad;
          desglose[d.productoNombre].intercambio.total += d.subtotal;
        } else {
          const precioKey = String(d.precioEnvaseAplicado ?? 0);
          if (!desglose[d.productoNombre].pagadoPorPrecio[precioKey])
            desglose[d.productoNombre].pagadoPorPrecio[precioKey] = {
              cantidad: 0,
              total: 0,
            };
          desglose[d.productoNombre].pagadoPorPrecio[precioKey].cantidad +=
            d.cantidad;
          desglose[d.productoNombre].pagadoPorPrecio[precioKey].total +=
            d.subtotal;
        }
      });
    });
    return Object.entries(desglose).map(([nombre, d]) => ({
      nombre,
      cantidad: d.cantidad,
      total: d.total,
      intercambio: d.intercambio,
      pagadoGrupos: Object.entries(d.pagadoPorPrecio)
        .map(([precio, v]) => ({ precio: parseFloat(precio), ...v }))
        .sort((a, b) => a.precio - b.precio),
    }));
  };

  const calcularDesglosePorTipo = () => {
    const tipoLabels: { [k: string]: string } = {
      COMPRA_PRODUCTOS: "Compra de Productos",
      SUELDO_EMPLEADO: "Sueldo de Empleado",
      SERVICIOS: "Servicios",
    };
    const desglose: { [k: string]: { cantidad: number; total: number } } = {};
    obtenerEgresosSeleccionadosDetalle().forEach((e) => {
      const l = tipoLabels[e.tipo];
      if (!desglose[l]) desglose[l] = { cantidad: 0, total: 0 };
      desglose[l].cantidad += 1;
      desglose[l].total += e.monto;
    });
    return Object.entries(desglose).map(([nombre, d]) => ({
      nombre,
      cantidad: d.cantidad,
      total: d.total,
    }));
  };

  function limpiarNombre(nombre: string): string {
    return (
      (nombre ?? "")
        .split(" ")
        .filter(
          (p) =>
            p.toLowerCase() !== "na" &&
            p.toLowerCase() !== "null" &&
            p.trim() !== "",
        )
        .join(" ")
        .trim() || "Cliente General"
    );
  }

  const parseFechaEgreso = (str: string): Date => {
    if (!str) return new Date();
    if (str.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(str)) return new Date(str);
    return new Date(str);
  };

  const esEnvaseEntregado = (d: DetalleVenta): boolean =>
    d.canje === true || (d.precioEnvaseAplicado ?? 0) === 0;

  const renderVentaItem = ({ item }: { item: Venta }) => {
    const esCredito = item.tipoVenta === "CREDITO";
    const nombreCliente = limpiarNombre(item.clienteNombre ?? "");
    const idUnico = `${item.tipoVenta}-${item.id}`;
    const isSelected = ventasSeleccionadas.has(idUnico);
    const fecha = new Date(item.fechaVenta);
    const fechaCorta = fecha.toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const horaCorta = fecha.toLocaleTimeString("es-PE", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const modoSeleccion = ventasSeleccionadas.size > 0;
    return (
      <TouchableOpacity
        style={[styles.ventaCard, isSelected && styles.ventaCardSelected]}
        onPress={() => {
          if (modoSeleccion) {
            toggleSeleccionVenta(idUnico);
          } else {
            router.push({
              pathname: "/(admin)/detalle-ingreso",
              params: { id: item.id.toString(), tipo: item.tipoVenta }
            });
          }
        }}
        onLongPress={() => toggleSeleccionVenta(idUnico)}
        delayLongPress={200}
        activeOpacity={0.82}
      >
        <View style={styles.ventaCardRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ventaCardCliente} numberOfLines={1}>
              {nombreCliente}
            </Text>
            <Text style={styles.ventaCardFechaHora}>
              {fechaCorta} {horaCorta}
            </Text>
          </View>
          {!modoSeleccion && (
            <ItemMenuButton
              size={20}
              onPress={(pos) => {
                setVentaParaOpciones(item);
                setTipoOpciones("INGRESO");
                setOpcionesPos(pos);
                setModalOpcionesVisible(true);
              }}
            />
          )}
        </View>
        <View style={[styles.ventaCardRow, { marginTop: 6 }]}>
          <View
            style={[
              styles.ventaCardBadge,
              esCredito
                ? styles.ventaCardBadgeCredito
                : styles.ventaCardBadgeContado,
            ]}
          >
            <Text
              style={[
                styles.ventaCardBadgeText,
                { color: esCredito ? colors.warning : (isDark ? "#FFFFFF" : colors.success) },
              ]}
            >
              {esCredito ? "Crédito" : "Contado"}
            </Text>
          </View>
          <Text
            style={[
              styles.ventaCardTotal,
              { color: isDark ? colors.textOnPrimary : colors.primary },
            ]}
          >
            {formatMontoInteligente(item.total)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEgresoItem = ({ item }: { item: Egreso }) => {
    const esCompra = item.tipo === "COMPRA_PRODUCTOS";
    const nombrePrincipal = esCompra
      ? limpiarNombre(item.proveedorNombre ?? "") || "Proveedor"
      : limpiarNombre(item.empleadoNombre ?? "") || "Empleado";
    const isSelected = egresosSeleccionados.has(item.id);
    const modoSeleccion = egresosSeleccionados.size > 0;
    const fecha = parseFechaEgreso(item.fechaEgreso);
    const fechaCorta = fecha.toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const horaCorta = fecha.toLocaleTimeString("es-PE", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <TouchableOpacity
        style={[styles.ventaCard, isSelected && styles.egresoCardSelected]}
        onPress={() => {
          if (modoSeleccion) {
            toggleSeleccionEgreso(item.id);
          } else {
            router.push({
              pathname: "/(admin)/detalle-egreso",
              params: { id: item.id.toString() }
            });
          }
        }}
        onLongPress={() => toggleSeleccionEgreso(item.id)}
        delayLongPress={200}
        activeOpacity={0.82}
      >
        <View style={styles.ventaCardRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ventaCardCliente} numberOfLines={1}>
              {nombrePrincipal}
            </Text>
            <Text style={styles.ventaCardFechaHora}>
              {fechaCorta} {horaCorta}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {!modoSeleccion && (
              <ItemMenuButton
                size={20}
                onPress={(pos) => {
                  setEgresoParaOpciones(item);
                  setTipoOpciones("EGRESO");
                  setOpcionesPos(pos);
                  setModalOpcionesVisible(true);
                }}
              />
            )}
          </View>
        </View>
        <View style={[styles.ventaCardRow, { marginTop: 6 }]}>
          <View
            style={[
              styles.ventaCardBadge,
              esCompra
                ? styles.egresoCardBadgeCompra
                : styles.egresoCardBadgeSueldo,
            ]}
          >
            <Text
              style={[
                styles.ventaCardBadgeText,
                {
                  color: esCompra
                    ? isDark
                      ? "#38BDF8"
                      : colors.primary
                    : colors.error,
                },
              ]}
            >
              {esCompra ? "Compra" : "Sueldo"}
            </Text>
          </View>
          <Text style={[styles.ventaCardTotal, { color: colors.error }]}>
            -{formatMontoInteligente(item.monto)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const PaginacionMovil = ({
    pagina,
    totalItems,
    onAnterior,
    onSiguiente,
  }: {
    pagina: number;
    totalItems: number;
    onAnterior: () => void;
    onSiguiente: () => void;
  }) => {
    const total = Math.max(1, Math.ceil(totalItems / 10));
    if (total <= 1) return null;
    return (
      <View style={[styles.paginationRow, { flexDirection: "column", gap: 10, alignItems: "center" }]}>
        <Text style={styles.pageInfo}>
          Página {pagina} de {total}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
          <TouchableOpacity
            disabled={pagina === 1}
            onPress={onAnterior}
            style={[
              styles.pageBtn,
              pagina === 1 && styles.pageBtnDisabled,
            ]}
          >
            <Ionicons
              name="chevron-back"
              size={16}
              color={
                pagina === 1
                  ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                  : (isDark ? "#FFFFFF" : "#000000")
              }
            />
            <Text
              style={[
                styles.pageBtnText,
                pagina === 1 && styles.pageBtnTextDisabled,
              ]}
            >
              Anterior
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={pagina === total}
            onPress={onSiguiente}
            style={[
              styles.pageBtn,
              pagina === total && styles.pageBtnDisabled,
            ]}
          >
            <Text
              style={[
                styles.pageBtnText,
                pagina === total && styles.pageBtnTextDisabled,
              ]}
            >
              Siguiente
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={
                pagina === total
                  ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                  : (isDark ? "#FFFFFF" : "#000000")
              }
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const PaginacionPC = ({
    pagina,
    totalItems,
    onAnterior,
    onSiguiente,
  }: {
    pagina: number;
    totalItems: number;
    onAnterior: () => void;
    onSiguiente: () => void;
  }) => {
    const total = Math.max(1, Math.ceil(totalItems / 10));
    if (total <= 1) return null;
    return (
      <View style={styles.paginationContainer}>
        <View style={[styles.paginationInner, styles.paginationInnerPC]}>
          <TouchableOpacity
            disabled={pagina === 1}
            onPress={onAnterior}
            style={[styles.pageBtn, pagina === 1 && styles.pageBtnDisabled]}
          >
            <Ionicons
              name="chevron-back"
              size={16}
              color={pagina === 1 ? styles.pageBtnTextDisabled.color : styles.pageBtnText.color}
            />
            <Text
              style={[
                styles.pageBtnText,
                pagina === 1 && styles.pageBtnTextDisabled,
              ]}
            >
              Anterior
            </Text>
          </TouchableOpacity>
          <Text style={styles.pageInfo}>
            Página {pagina} de {total}
          </Text>
          <TouchableOpacity
            disabled={pagina === total}
            onPress={onSiguiente}
            style={[styles.pageBtn, pagina === total && styles.pageBtnDisabled]}
          >
            <Text
              style={[
                styles.pageBtnText,
                pagina === total && styles.pageBtnTextDisabled,
              ]}
            >
              Siguiente
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={pagina === total ? styles.pageBtnTextDisabled.color : styles.pageBtnText.color}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <View style={[styles.tabsContainer, esPC && styles.tabsContainerPC]}>
        <View style={[styles.tabsInner, esPC && styles.tabsInnerPC]}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "ingresos" && styles.tabActive]}
            onPress={() => setActiveTab("ingresos")}
          >
            <Ionicons
              name="trending-up"
              size={20}
              color={activeTab === "ingresos" ? styles.pageBtnText.color : colors.textMuted}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "ingresos" && styles.tabTextActive,
              ]}
            >
              Ingresos
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === "egresos" && styles.tabActive]}
            onPress={() => setActiveTab("egresos")}
          >
            <Ionicons
              name="trending-down"
              size={20}
              color={activeTab === "egresos" ? styles.pageBtnText.color : colors.textMuted}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "egresos" && styles.tabTextActive,
              ]}
            >
              Egresos
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {activeTab === "egresos" ? (
        <>
          <View
            style={[styles.searchFiltrosRow, esPC && styles.searchFiltrosRowPC]}
          >
            <View
              style={[
                styles.searchFiltrosInner,
                esPC && styles.searchFiltrosInnerPC,
              ]}
            >
              <View style={[styles.searchInputWrapper, { flex: 1 }]}>
                <Ionicons
                  name="search-outline"
                  size={15}
                  color={colors.textMuted}
                  style={{ marginRight: 6 }}
                />
                <TextInput
                  style={[
                    styles.searchInputInner,
                    Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                  ]}
                  value={searchDescripcion}
                  onChangeText={setSearchDescripcion}
                  placeholder="Buscar tipo"
                  placeholderTextColor={colors.textMuted}
                />
                {searchDescripcion.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchDescripcion("")}>
                    <Ionicons name="close-circle" size={17} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={styles.kpiBtnCompacto}
                onPress={abrirDrawer}
              >
                <Ionicons name="stats-chart-outline" size={17} color={isDark ? colors.textOnPrimary : colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.filtrosBtnCompacto}
                onPress={() => setModalFiltrosEgresosVisible(true)}
              >
                <Ionicons name="options-outline" size={17} color={colors.text} />
                {esPC && <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>}
                {(filtroFechaEgresos !== "TODOS" || tipoEgreso !== "") && (
                  <View style={styles.filtrosBadge} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.egresosMultimarcaBtn}
                onPress={() => router.push("/(admin)/compra-multimarca")}
              >
                <Ionicons
                  name="git-compare-outline"
                  size={17}
                  color={colors.surface}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.egresosAddBtn}
                onPress={() => router.push("/(admin)/nuevo-egreso")}
              >
                <Ionicons name="add" size={24} color={colors.surface} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ flex: 1 }}>
            {loading && todosLosEgresos.length === 0 ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : esPC ? (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ flexGrow: 1 }}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => {
                      setRefreshing(true);
                      cargarEgresos();
                    }}
                    colors={[colors.primary]}
                  />
                }
              >
                <View style={styles.listContentPC}>
                  {egresosFiltrados.slice(
                    (paginaEgresos - 1) * 10,
                    paginaEgresos * 10,
                  ).length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Ionicons
                        name="wallet-outline"
                        size={80}
                        color={colors.borderStrong}
                      />
                      <Text style={styles.emptyText}>
                        No hay egresos registrados
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.pcGrid}>
                      {egresosFiltrados
                        .slice((paginaEgresos - 1) * 10, paginaEgresos * 10)
                        .map((item) => (
                          <View key={item.id} style={styles.pcGridItem}>
                            {renderEgresoItem({ item })}
                          </View>
                        ))}
                    </View>
                  )}
                </View>
                <PaginacionPC
                  pagina={paginaEgresos}
                  totalItems={egresosFiltrados.length}
                  onAnterior={() => setPaginaEgresos((p) => p - 1)}
                  onSiguiente={() => setPaginaEgresos((p) => p + 1)}
                />
              </ScrollView>
            ) : (
              <FlatList
                data={egresosFiltrados.slice(
                  (paginaEgresos - 1) * 10,
                  paginaEgresos * 10,
                )}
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
                    colors={[colors.primary]}
                  />
                }
                ListFooterComponent={
                  <PaginacionMovil
                    pagina={paginaEgresos}
                    totalItems={egresosFiltrados.length}
                    onAnterior={() => setPaginaEgresos((p) => p - 1)}
                    onSiguiente={() => setPaginaEgresos((p) => p + 1)}
                  />
                }
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Ionicons name="wallet-outline" size={80} color={colors.borderStrong} />
                    <Text style={styles.emptyText}>
                      No hay egresos registrados
                    </Text>
                  </View>
                }
              />
            )}
          </View>
        </>
      ) : (
        <>
          <View
            style={[styles.searchFiltrosRow, esPC && styles.searchFiltrosRowPC]}
          >
            <View
              style={[
                styles.searchFiltrosInner,
                esPC && styles.searchFiltrosInnerPC,
              ]}
            >
              <View style={[styles.searchInputWrapper, { flex: 1 }]}>
                <Ionicons
                  name="search-outline"
                  size={15}
                  color={colors.textMuted}
                  style={{ marginRight: 6 }}
                />
                <TextInput
                  style={[
                    styles.searchInputInner,
                    Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                  ]}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Buscar cliente"
                  placeholderTextColor={colors.textMuted}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Ionicons name="close-circle" size={17} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={styles.kpiBtnCompacto}
                onPress={abrirDrawer}
              >
                <Ionicons name="stats-chart-outline" size={17} color={isDark ? colors.textOnPrimary : colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.filtrosBtnCompacto}
                onPress={() => setModalFiltrosIngresosVisible(true)}
              >
                <Ionicons name="options-outline" size={17} color={colors.text} />
                {esPC && <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>}
                {(filtroFechaRapida !== "TODOS" || filtroTipo !== "TODOS") && (
                  <View style={styles.filtrosBadge} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ flex: 1 }}>
            {loading && todasLasVentas.length === 0 ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : esPC ? (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ flexGrow: 1 }}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => {
                      setRefreshing(true);
                      cargarVentas();
                    }}
                    colors={[colors.primary]}
                  />
                }
              >
                <View style={styles.listContentPC}>
                  {ventasFiltradas.slice(
                    (paginaVentas - 1) * 10,
                    paginaVentas * 10,
                  ).length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Ionicons
                        name="receipt-outline"
                        size={80}
                        color={colors.borderStrong}
                      />
                      <Text style={styles.emptyText}>
                        No hay ventas registradas
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.pcGrid}>
                      {ventasFiltradas
                        .slice((paginaVentas - 1) * 10, paginaVentas * 10)
                        .map((item) => (
                          <View
                            key={`${item.tipoVenta}-${item.id}`}
                            style={styles.pcGridItem}
                          >
                            {renderVentaItem({ item })}
                          </View>
                        ))}
                    </View>
                  )}
                </View>
                <PaginacionPC
                  pagina={paginaVentas}
                  totalItems={ventasFiltradas.length}
                  onAnterior={() => setPaginaVentas((p) => p - 1)}
                  onSiguiente={() => setPaginaVentas((p) => p + 1)}
                />
              </ScrollView>
            ) : (
              <FlatList
                data={ventasFiltradas.slice(
                  (paginaVentas - 1) * 10,
                  paginaVentas * 10,
                )}
                renderItem={renderVentaItem}
                keyExtractor={(item) => `${item.tipoVenta}-${item.id}`}
                contentContainerStyle={styles.listContainer}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => {
                      setRefreshing(true);
                      cargarVentas();
                    }}
                    colors={[colors.primary]}
                  />
                }
                ListFooterComponent={
                  <PaginacionMovil
                    pagina={paginaVentas}
                    totalItems={ventasFiltradas.length}
                    onAnterior={() => setPaginaVentas((p) => p - 1)}
                    onSiguiente={() => setPaginaVentas((p) => p + 1)}
                  />
                }
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Ionicons
                      name="receipt-outline"
                      size={80}
                      color={colors.borderStrong}
                    />
                    <Text style={styles.emptyText}>
                      No hay ventas registradas
                    </Text>
                  </View>
                }
              />
            )}
          </View>

          {ventasSeleccionadas.size > 0 && activeTab === "ingresos" && (
            <View
              style={[
                styles.selectionFooter,
                !esPC && { paddingBottom: insets.bottom + 65 },
              ]}
            >
              <View
                style={[
                  styles.selectionFooterInner,
                  esPC && styles.selectionFooterInnerPC,
                  !esPC && styles.selectionFooterInnerMovil,
                ]}
              >
                {!esPC && (
                  <View style={styles.selectionFooterInfoMovil}>
                    <Text style={styles.selectionFooterCount}>
                      {ventasSeleccionadas.size} selec.
                    </Text>
                    <Text style={styles.selectionFooterTotal}>
                      S/ {calcularTotalSeleccionadas().toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                )}
                {esPC && (
                  <View style={styles.selectionFooterInfo}>
                    <Text style={styles.selectionFooterCount}>
                      {ventasSeleccionadas.size} selec.
                    </Text>
                    <Text style={styles.selectionFooterTotal}>
                      S/ {calcularTotalSeleccionadas().toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                )}
                <View style={styles.selectionFooterBtnsRow}>
                  <TouchableOpacity
                    style={[
                      styles.selectionFooterBtnPage,
                      !esPC && styles.selectionFooterBtnMovil,
                    ]}
                    onPress={() => {
                      const datos = ventasFiltradas.slice(
                        (paginaVentas - 1) * 10,
                        paginaVentas * 10,
                      );
                      setVentasSeleccionadas((prev) => {
                        const s = new Set(prev);
                        datos.forEach((v) => s.add(`${v.tipoVenta}-${v.id}`));
                        return s;
                      });
                    }}
                  >
                    <Ionicons name="checkmark-done-outline" size={15} color={isDark ? colors.textOnPrimary : colors.primary} />
                    <Text style={styles.selectionFooterBtnPageText}>
                      Página
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.selectionFooterBtnClear,
                      !esPC && styles.selectionFooterBtnMovil,
                    ]}
                    onPress={() => setVentasSeleccionadas(new Set())}
                  >
                    <Ionicons name="close-outline" size={15} color={colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.selectionFooterBtnResumen,
                      !esPC && styles.selectionFooterBtnMovil,
                    ]}
                    onPress={() => setMostrarModalResumen(true)}
                  >
                    <Ionicons name="stats-chart" size={15} color={colors.textOnPrimary} />
                    <Text style={styles.selectionFooterBtnResumenText}>
                      Resumen
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </>
      )}

      <Modal
        visible={modalOpcionesVisible}
        transparent
        animationType="none"
        onRequestClose={() => setModalOpcionesVisible(false)}
      >
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setModalOpcionesVisible(false)}
        >
          <View
            style={[
              styles.menuContextual,
              {
                top: Platform.OS === 'web'
                  ? opcionesPos.y
                  : opcionesPos.y - (StatusBar.currentHeight || 30),
                left: Math.min(width - 170, opcionesPos.x - 140),
              },
            ]}
          >
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setModalOpcionesVisible(false);
                if (tipoOpciones === "INGRESO" && ventaParaOpciones) {
                  router.push({
                    pathname: "/(admin)/detalle-ingreso",
                    params: { id: ventaParaOpciones.id.toString(), tipo: ventaParaOpciones.tipoVenta }
                  });
                } else if (tipoOpciones === "EGRESO" && egresoParaOpciones) {
                  router.push({
                    pathname: "/(admin)/detalle-egreso",
                    params: { id: egresoParaOpciones.id.toString() }
                  });
                }
              }}
            >
              <Ionicons
                name="eye-outline"
                size={18}
                color={isDark ? "#FFFFFF" : colors.primary}
              />
              <Text style={styles.menuItemText}>Ver detalle</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <FechaPersonalizadaModal
        visible={mostrarModalFechaPersonalizada}
        onClose={() => {
          setMostrarModalFechaPersonalizada(false);
          setModalFiltrosIngresosVisible(true);
        }}
        onAplicar={(inicio, fin) => {
          setFiltroFechaRapida("PERSONALIZADO");
          setFechaInicio(new Date(inicio + "T00:00:00"));
          setFechaFin(new Date(fin + "T23:59:59"));
          setMostrarModalFechaPersonalizada(false);
          setModalFiltrosIngresosVisible(true);
        }}
      />

      {egresosSeleccionados.size > 0 && activeTab === "egresos" && (
            <View
              style={[
                styles.selectionFooter,
                !esPC && { paddingBottom: insets.bottom + 65 },
              ]}
            >
          <View
            style={[
              styles.selectionFooterInner,
              esPC && styles.selectionFooterInnerPC,
              !esPC && styles.selectionFooterInnerMovil,
            ]}
          >
            {!esPC && (
              <View style={styles.selectionFooterInfoMovil}>
                <Text style={styles.selectionFooterCount}>
                  {egresosSeleccionados.size} selec.
                </Text>
                <Text
                  style={[styles.selectionFooterTotal, { color: colors.warning }]}
                >
                  -S/ {calcularTotalEgresosSeleccionados().toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </Text>
              </View>
            )}
            {esPC && (
              <View style={styles.selectionFooterInfo}>
                <Text style={styles.selectionFooterCount}>
                  {egresosSeleccionados.size} selec.
                </Text>
                <Text
                  style={[styles.selectionFooterTotal, { color: colors.warning }]}
                >
                  -S/ {calcularTotalEgresosSeleccionados().toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </Text>
              </View>
            )}
            <View style={styles.selectionFooterBtnsRow}>
              <TouchableOpacity
                style={[
                  styles.selectionFooterBtnPage,
                  !esPC && styles.selectionFooterBtnMovil,
                ]}
                onPress={() => {
                  const datos = egresosFiltrados.slice(
                    (paginaEgresos - 1) * 10,
                    paginaEgresos * 10,
                  );
                  setEgresosSeleccionados((prev) => {
                    const s = new Set(prev);
                    datos.forEach((e) => s.add(e.id));
                    return s;
                  });
                }}
              >
                <Ionicons name="checkmark-done-outline" size={15} color={isDark ? colors.textOnPrimary : colors.primary} />
                <Text style={styles.selectionFooterBtnPageText}>Página</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.selectionFooterBtnClear,
                  !esPC && styles.selectionFooterBtnMovil,
                ]}
                onPress={() => setEgresosSeleccionados(new Set())}
              >
                <Ionicons name="close-outline" size={15} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.selectionFooterBtnResumen,
                  !esPC && styles.selectionFooterBtnMovil,
                ]}
                onPress={() => setMostrarModalResumenEgresos(true)}
              >
                <Ionicons name="stats-chart" size={15} color={colors.textOnPrimary} />
                <Text style={styles.selectionFooterBtnResumenText}>
                  Resumen
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}



      {/* Modal Resumen Ventas */}
      <Modal
        visible={mostrarModalResumen}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarModalResumen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback
            onPress={() => setMostrarModalResumen(false)}
          >
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.modalResumenContent}>
            <View style={styles.modalResumenHeader}>
              <Text style={styles.modalResumenTitle}>Resumen de Ventas</Text>
              <TouchableOpacity onPress={() => setMostrarModalResumen(false)}>
                <Ionicons name="close" size={28} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalResumenBody}
              contentContainerStyle={styles.modalResumenBodyContent}
              showsVerticalScrollIndicator={true}
            >
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <FluentMoneyCalculator20RegularIcon
                    size={24}
                    color={isDark ? "#FFFFFF" : colors.primary}
                  />
                  <Text style={styles.resumenCardTitle}>Total Generado</Text>
                </View>
                <Text style={styles.resumenTotalAmount}>
                  S/ {calcularTotalSeleccionadas().toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </Text>
                <Text style={styles.resumenSubtitle}>
                  De {ventasSeleccionadas.size} venta
                  {ventasSeleccionadas.size !== 1 ? "s" : ""} seleccionada
                  {ventasSeleccionadas.size !== 1 ? "s" : ""}
                </Text>
              </View>
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <VaadinStockIcon
                    size={24}
                    color={isDark ? "#FFFFFF" : colors.primary}
                  />
                  <Text style={styles.resumenCardTitle}>
                    Desglose por Producto
                  </Text>
                </View>
                {calcularDesglosePorProducto().map((p, i) => (
                  <View key={i} style={styles.resumenProductoItem}>
                    <View style={styles.resumenProductoInfo}>
                      <Text style={styles.resumenProductoNombre}>
                        {p.nombre}{" "}
                        <Text style={styles.resumenProductoCantidad}>
                          — {p.cantidad} unid.
                        </Text>
                      </Text>
                      {p.intercambio.cantidad > 0 && (
                        <View style={styles.resumenDesgloseSubrow}>
                          <Text style={styles.resumenDesgloseArrow}>↳</Text>
                          <Text style={styles.resumenDesgloseIntercambio}>
                            {p.intercambio.cantidad} Envase entregado
                          </Text>
                        </View>
                      )}
                      {p.pagadoGrupos.map((g, gi) => (
                        <View key={gi} style={styles.resumenDesgloseSubrow}>
                          <Text style={styles.resumenDesgloseArrow}>↳</Text>
                          <Text style={styles.resumenDesglosePagado}>
                            {g.cantidad} Sin envase (+S/ {g.precio.toLocaleString("en-US", { minimumFractionDigits: 2 })}{" "}
                            c/u)
                          </Text>
                        </View>
                      ))}
                    </View>
                    <Text style={styles.resumenProductoTotal}>
                      S/ {p.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <WhhCashregisterIcon size={24} color="#8B5CF6" />
                  <Text style={styles.resumenCardTitle}>Ventas Incluidas</Text>
                </View>
                {obtenerVentasSeleccionadasDetalle().map((venta) => {
                  const esCredito = venta.tipoVenta === "CREDITO";
                  const todosEntregados =
                    venta.detalles.length > 0 &&
                    venta.detalles.every((d) => esEnvaseEntregado(d));
                  const sinEnvaseDetalles = venta.detalles.filter(
                    (d) => !esEnvaseEntregado(d),
                  );
                  const sinEnvase = sinEnvaseDetalles.length > 0;
                  const sinEnvasePrecioUnit =
                    sinEnvaseDetalles[0]?.precioEnvaseAplicado ?? 0;
                  const sinEnvaseCantidad = sinEnvaseDetalles.reduce(
                    (s, d) => s + d.cantidad,
                    0,
                  );
                  const envaseLabel = todosEntregados
                    ? "Envase entregado"
                    : sinEnvase
                      ? `Sin envase (+S/ ${sinEnvasePrecioUnit.toFixed(2)} x ${sinEnvaseCantidad})`
                      : "";
                  const envaseColor = todosEntregados ? "#10B981" : colors.warning;
                  const envaseIcon: "checkmark-circle" | "alert-circle" =
                    todosEntregados ? "checkmark-circle" : "alert-circle";
                  return (
                    <View
                      key={`${venta.tipoVenta}-${venta.id}`}
                      style={[
                        styles.resumenTicketItem,
                        {
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: 10,
                          marginBottom: 10,
                          backgroundColor: colors.surface,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text
                          style={styles.resumenTicketCliente}
                          numberOfLines={1}
                        >
                          {limpiarNombre(venta.clienteNombre)}
                        </Text>
                        {venta.detalles.length > 0 && (
                          <Text
                            style={styles.resumenTicketProductos}
                            numberOfLines={2}
                          >
                            {venta.detalles
                              .map((d) => `${d.productoNombre} x${d.cantidad}`)
                              .join(" · ")}
                          </Text>
                        )}
                        <Text style={styles.resumenTicketFecha}>
                          {new Date(venta.fechaVenta).toLocaleString("en-US", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                        {envaseLabel.length > 0 && (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 4,
                              marginTop: 1,
                            }}
                          >
                            <Ionicons
                              name={envaseIcon}
                              size={12}
                              color={envaseColor}
                            />
                            <Text
                              style={[
                                styles.resumenTicketEnvase,
                                { color: envaseColor },
                              ]}
                            >
                              {envaseLabel}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <Text
                          style={[
                            styles.resumenTicketMonto,
                            { color: isDark ? colors.textOnPrimary : colors.primary },
                          ]}
                        >
                          S/ {venta.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </Text>
                        <View
                          style={[
                            styles.ventaCardBadge,
                            esCredito
                              ? styles.ventaCardBadgeCredito
                              : styles.ventaCardBadgeContado,
                          ]}
                        >
                          <Text
                            style={[
                              styles.ventaCardBadgeText,
                              { color: esCredito ? colors.warning : colors.success },
                            ]}
                          >
                            {esCredito ? "Crédito" : "Contado"}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Resumen Egresos */}
      <Modal
        visible={mostrarModalResumenEgresos}
        animationType="slide"
        transparent
        onRequestClose={() => setMostrarModalResumenEgresos(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback
            onPress={() => setMostrarModalResumenEgresos(false)}
          >
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.modalResumenContent}>
            <View style={styles.modalResumenHeader}>
              <Text style={styles.modalResumenTitle}>Resumen de Egresos</Text>
              <TouchableOpacity
                onPress={() => setMostrarModalResumenEgresos(false)}
              >
                <Ionicons name="close" size={28} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalResumenBody}
              contentContainerStyle={styles.modalResumenBodyContent}
              showsVerticalScrollIndicator={true}
            >
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons name="wallet-outline" size={22} color={isDark ? "#FFFFFF" : colors.error} />
                  <Text style={styles.resumenCardTitle}>Total Gastado</Text>
                </View>
                <Text
                  style={[
                    styles.resumenTotalAmount,
                    {
                      color: isDark ? "#FFFFFF" : colors.error,
                      fontSize: 36,
                      letterSpacing: -0.5,
                    },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  -{formatMontoInteligente(calcularTotalEgresosSeleccionados())}
                </Text>
                <Text style={styles.resumenSubtitle}>
                  {egresosSeleccionados.size} registro
                  {egresosSeleccionados.size !== 1 ? "s" : ""} seleccionado
                  {egresosSeleccionados.size !== 1 ? "s" : ""}
                </Text>
              </View>
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons
                    name="pie-chart-outline"
                    size={22}
                    color={colors.error}
                  />
                  <Text style={styles.resumenCardTitle}>
                    Resumen por Categoría
                  </Text>
                </View>
                {calcularDesglosePorTipo().map((tipo, i) => (
                  <View
                    key={i}
                    style={[
                      styles.resumenProductoItem,
                      { paddingVertical: 10 },
                    ]}
                  >
                    <View style={styles.resumenProductoInfo}>
                      <Text
                        style={[
                          styles.resumenProductoNombre,
                          {
                            fontSize: 14,
                            fontWeight: "600",
                            color: isDark ? colors.textOnPrimary : colors.text,
                          },
                        ]}
                      >
                        {tipo.nombre}
                      </Text>
                      <Text
                        style={[
                          styles.resumenProductoCantidad,
                          { fontSize: 12, color: isDark ? colors.textOnPrimary : colors.textMuted, marginTop: 2 },
                        ]}
                      >
                        {tipo.cantidad} registro{tipo.cantidad !== 1 ? "s" : ""}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.resumenProductoTotal,
                        { color: colors.error, fontWeight: "700" },
                      ]}
                    >
                      -S/ {tipo.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={styles.resumenCard}>
                <View style={styles.resumenCardHeader}>
                  <Ionicons
                    name="receipt-outline"
                    size={22}
                    color={isDark ? "#FFFFFF" : colors.primary}
                  />
                  <Text style={styles.resumenCardTitle}>
                    Registros Incluidos
                  </Text>
                </View>
                {obtenerEgresosSeleccionadosDetalle().map((egreso) => {
                  const esCompra = egreso.tipo === "COMPRA_PRODUCTOS";
                  const iconName = esCompra ? "cart-outline" : "person-outline";
                  const iconColor = esCompra
                    ? isDark
                      ? "#38BDF8"
                      : "#3B82F6"
                    : colors.error;
                  const iconBg = isDark
                    ? colors.surfaceAlt
                    : esCompra
                      ? "#EFF6FF"
                      : "#FEE2E2";
                  const tipoLabel = esCompra
                    ? "Compra de Productos"
                    : "Sueldo de Empleado";
                  const entidadNombre = esCompra
                    ? limpiarNombre(egreso.proveedorNombre ?? "")
                    : limpiarNombre(egreso.empleadoNombre ?? "");
                  const tituloItem = entidadNombre || tipoLabel;
                  const subtituloItem = entidadNombre
                    ? tipoLabel
                    : egreso.descripcion || null;
                  const fechaFormateada =
                    parseFechaEgreso(egreso.fechaEgreso)
                      .toLocaleDateString("es-PE", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                      .replace(".", "") +
                    ", " +
                    parseFechaEgreso(egreso.fechaEgreso).toLocaleTimeString(
                      "es-PE",
                      { hour: "2-digit", minute: "2-digit" },
                    );
                  return (
                    <View
                      key={egreso.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "flex-start",
                        paddingVertical: 14,
                        paddingHorizontal: 16,
                        gap: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: 10,
                        marginBottom: 10,
                        backgroundColor: colors.surface,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: "600",
                            color: isDark ? colors.textOnPrimary : colors.text,
                          }}
                          numberOfLines={1}
                        >
                          {tituloItem}
                        </Text>
                        {subtituloItem ? (
                          <Text
                            style={{ fontSize: 13, color: isDark ? colors.textOnPrimary : colors.textSecondary }}
                            numberOfLines={1}
                          >
                            {subtituloItem.length > 45
                              ? subtituloItem.substring(0, 45) + "…"
                              : subtituloItem}
                          </Text>
                        ) : null}
                        <Text
                          style={{
                            fontSize: 13,
                            color: isDark ? colors.textOnPrimary : colors.textMuted,
                            marginTop: 1,
                          }}
                        >
                          {fechaFormateada}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: "700",
                          color: colors.error,
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      >
                        -S/ {egreso.monto.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Filtros Ingresos */}
      <Modal
        visible={modalFiltrosIngresosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosIngresosVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalFiltrosIngresosVisible(false)}
        >
          <Pressable onPress={() => { }} style={styles.filtrosModalCard}>
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity
                onPress={() => setModalFiltrosIngresosVisible(false)}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.filtrosModalLabel}>Período</Text>
            <View style={styles.filtrosChipsGroup}>
              {(
                [
                  { value: "TODOS", label: "Todos" },
                  { value: "HOY", label: "Hoy" },
                  { value: "AYER", label: "Ayer" },
                  { value: "PERSONALIZADO", label: "Personalizado" },
                ] as {
                  value: "TODOS" | "HOY" | "AYER" | "PERSONALIZADO";
                  label: string;
                }[]
              ).map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.filtroTipoChip,
                    filtroFechaRapida === value && styles.filtroTipoChipActive,
                  ]}
                  onPress={() => {
                    if (value === "PERSONALIZADO") {
                      setModalFiltrosIngresosVisible(false);
                      setMostrarModalFechaPersonalizada(true);
                    } else {
                      setFiltroFechaRapida(value);
                      setFechaInicio(null);
                      setFechaFin(null);
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.filtroTipoChipText,
                      filtroFechaRapida === value &&
                      styles.filtroTipoChipTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.filtrosModalLabel}>Tipo de Venta</Text>
            <View style={styles.filtrosChipsGroup}>
              <TouchableOpacity
                style={[
                  styles.filtroTipoChip,
                  filtroTipo === "TODOS" && styles.filtroTipoChipActive,
                ]}
                onPress={() => setFiltroTipo("TODOS")}
              >
                <Text
                  style={[
                    styles.filtroTipoChipText,
                    filtroTipo === "TODOS" && styles.filtroTipoChipTextActive,
                  ]}
                >
                  Todas
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroTipoChip,
                  filtroTipo === "CONTADO" && styles.filtroTipoChipActive,
                ]}
                onPress={() =>
                  setFiltroTipo(filtroTipo === "CONTADO" ? "TODOS" : "CONTADO")
                }
              >
                <Text
                  style={[
                    styles.filtroTipoChipText,
                    filtroTipo === "CONTADO" && styles.filtroTipoChipTextActive,
                  ]}
                >
                  Contado
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroTipoChip,
                  filtroTipo === "CREDITO" && styles.filtroTipoChipActive,
                ]}
                onPress={() =>
                  setFiltroTipo(filtroTipo === "CREDITO" ? "TODOS" : "CREDITO")
                }
              >
                <Text
                  style={[
                    styles.filtroTipoChipText,
                    filtroTipo === "CREDITO" && styles.filtroTipoChipTextActive,
                  ]}
                >
                  Crédito
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                setFiltroFechaRapida("TODOS");
                setFiltroTipo("TODOS");
                setFechaInicio(null);
                setFechaFin(null);
                setModalFiltrosIngresosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Filtros Egresos */}
      <Modal
        visible={modalFiltrosEgresosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosEgresosVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalFiltrosEgresosVisible(false)}
        >
          <Pressable onPress={() => { }} style={styles.filtrosModalCard}>
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity
                onPress={() => setModalFiltrosEgresosVisible(false)}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.filtrosModalLabel}>Período</Text>
            <View style={styles.filtrosChipsGroup}>
              {(
                [
                  { value: "TODOS", label: "Todos" },
                  { value: "HOY", label: "Hoy" },
                  { value: "AYER", label: "Ayer" },
                  { value: "PERSONALIZADO", label: "Personalizado" },
                ] as {
                  value: "TODOS" | "HOY" | "AYER" | "PERSONALIZADO";
                  label: string;
                }[]
              ).map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.filtroTipoChip,
                    filtroFechaEgresos === value && styles.filtroTipoChipActive,
                  ]}
                  onPress={() => {
                    if (value === "PERSONALIZADO") {
                      setModalFiltrosEgresosVisible(false);
                      setMostrarFechaPersonalizadaEgresos(true);
                    } else {
                      setFiltroFechaEgresos(value);
                      if (value === "TODOS") {
                        setFechaInicioEgresos(null);
                        setFechaFinEgresos(null);
                      } else if (value === "HOY") {
                        const i = new Date();
                        i.setHours(0, 0, 0, 0);
                        const f = new Date();
                        f.setHours(23, 59, 59, 999);
                        setFechaInicioEgresos(i);
                        setFechaFinEgresos(f);
                      } else if (value === "AYER") {
                        const i = new Date();
                        i.setDate(i.getDate() - 1);
                        i.setHours(0, 0, 0, 0);
                        const f = new Date();
                        f.setDate(f.getDate() - 1);
                        f.setHours(23, 59, 59, 999);
                        setFechaInicioEgresos(i);
                        setFechaFinEgresos(f);
                      }
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.filtroTipoChipText,
                      filtroFechaEgresos === value &&
                      styles.filtroTipoChipTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.filtrosModalLabel}>Tipo de Egreso</Text>
            <View style={styles.filtrosChipsGroup}>
              {[
                { value: "", label: "Todos" },
                { value: "COMPRA_PRODUCTOS", label: "Compras" },
                { value: "SUELDO_EMPLEADO", label: "Sueldos" },
              ].map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.filtroTipoChip,
                    tipoEgreso === value && styles.filtroTipoChipActive,
                  ]}
                  onPress={() => setTipoEgreso(value)}
                >
                  <Text
                    style={[
                      styles.filtroTipoChipText,
                      tipoEgreso === value && styles.filtroTipoChipTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                setFiltroFechaEgresos("TODOS");
                setFechaInicioEgresos(null);
                setFechaFinEgresos(null);
                setTipoEgreso("");
                setModalFiltrosEgresosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <FechaPersonalizadaModal
        visible={mostrarFechaPersonalizadaEgresos}
        onClose={() => {
          setMostrarFechaPersonalizadaEgresos(false);
          setModalFiltrosEgresosVisible(true);
        }}
        onAplicar={(inicio, fin) => {
          setFiltroFechaEgresos("PERSONALIZADO");
          setFechaInicioEgresos(new Date(inicio + "T00:00:00"));
          setFechaFinEgresos(new Date(fin + "T23:59:59"));
          setMostrarFechaPersonalizadaEgresos(false);
          setModalFiltrosEgresosVisible(true);
        }}
      />

      {drawerVisible && (
        <Pressable style={styles.drawerOverlay} onPress={cerrarDrawer}>
          <Animated.View
            style={[
              styles.drawerContainer,
              { width: DRAWER_WIDTH, transform: [{ translateX: drawerAnim }] },
            ]}
          >
            <Pressable onPress={() => { }} style={{ flex: 1 }}>
              <View style={styles.drawerHeader}>
                <Text style={styles.drawerTitle}>
                  {activeTab === "ingresos"
                    ? "Resumen de Ingresos"
                    : "Resumen de Egresos"}
                </Text>
                <TouchableOpacity onPress={cerrarDrawer}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 20, gap: 16 }}
                showsVerticalScrollIndicator={true}
              >
                {activeTab === "ingresos"
                  ? (() => {
                    const res = calcularResumenFinanciero();
                    const ventasContabilizadas = ventasFiltradas.filter(
                      ventaCuentaEnIngresos,
                    ).length;
                    return (
                      <>
                        <View style={styles.drawerKpiCard}>
                          <Text style={styles.drawerKpiLabel}>
                            Total Ingresos
                          </Text>
                          <Text
                            style={[
                              styles.drawerKpiValue,
                              { color: styles.pageBtnText.color },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                          >
                            {formatMontoInteligente(res.total)}
                          </Text>
                          <Text style={styles.drawerKpiSub}>
                            {ventasContabilizadas} venta
                            {ventasContabilizadas !== 1 ? "s" : ""}
                          </Text>
                        </View>
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View
                              style={[
                                styles.drawerKpiDot,
                                { backgroundColor: "#10B981" },
                              ]}
                            />
                            <Text style={styles.drawerKpiLabel}>Contado</Text>
                          </View>
                          <Text
                            style={[
                              styles.drawerKpiValue,
                              { color: "#10B981" },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                          >
                            {formatMontoInteligente(res.contado)}
                          </Text>
                        </View>
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View
                              style={[
                                styles.drawerKpiDot,
                                { backgroundColor: "#F59E0B" },
                              ]}
                            />
                            <Text style={styles.drawerKpiLabel}>
                              Crédito pagado
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.drawerKpiValue,
                              { color: "#F59E0B" },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                          >
                            {formatMontoInteligente(res.credito)}
                          </Text>
                          {res.porCobrar > 0 && (
                            <Text style={styles.drawerKpiSub}>
                              Por cobrar: {formatMontoInteligente(res.porCobrar)}
                            </Text>
                          )}
                        </View>
                        {ventasSeleccionadas.size > 0 && (
                          <View
                            style={[
                              styles.drawerKpiCard,
                              {
                                backgroundColor: "#F0FDF4",
                                borderColor: "#86EFAC",
                              },
                            ]}
                          >
                            <Text style={styles.drawerKpiLabel}>
                              Seleccionadas ({ventasSeleccionadas.size})
                            </Text>
                            <Text
                              style={[
                                styles.drawerKpiValue,
                                { color: colors.warning },
                              ]}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                            >
                              {formatMontoInteligente(calcularTotalSeleccionadas())}
                            </Text>
                          </View>
                        )}
                      </>
                    );
                  })()
                  : (() => {
                    const compras = egresosFiltrados
                      .filter((e) => e.tipo === "COMPRA_PRODUCTOS")
                      .reduce((s, e) => s + e.monto, 0);
                    const sueldos = egresosFiltrados
                      .filter((e) => e.tipo === "SUELDO_EMPLEADO")
                      .reduce((s, e) => s + e.monto, 0);
                    const total = compras + sueldos;
                    return (
                      <>
                        <View style={styles.drawerKpiCard}>
                          <Text style={styles.drawerKpiLabel}>
                            Total Egresos
                          </Text>
                          <Text
                            style={[
                              styles.drawerKpiValue,
                              { color: colors.warning },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                          >
                            -{formatMontoInteligente(total)}
                          </Text>
                          <Text style={styles.drawerKpiSub}>
                            {egresosFiltrados.length} registro
                            {egresosFiltrados.length !== 1 ? "s" : ""}
                          </Text>
                        </View>
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View
                              style={[
                                styles.drawerKpiDot,
                                { backgroundColor: isDark ? colors.textOnPrimary : colors.primary },
                              ]}
                            />
                            <Text style={styles.drawerKpiLabel}>Compras</Text>
                          </View>
                          <Text
                            style={[
                              styles.drawerKpiValue,
                              { color: isDark ? colors.textOnPrimary : colors.primary },
                            ]}
                          >
                            S/ {compras.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </Text>
                        </View>
                        <View style={styles.drawerKpiCard}>
                          <View style={styles.drawerKpiRow}>
                            <View
                              style={[
                                styles.drawerKpiDot,
                                { backgroundColor: colors.warning },
                              ]}
                            />
                            <Text style={styles.drawerKpiLabel}>Sueldos</Text>
                          </View>
                          <Text
                            style={[
                              styles.drawerKpiValue,
                              { color: colors.warning },
                            ]}
                          >
                            S/ {sueldos.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </Text>
                        </View>
                        {egresosSeleccionados.size > 0 && (
                          <View
                            style={[
                              styles.drawerKpiCard,
                              {
                                backgroundColor: isDark ? colors.surfaceAlt : '#FEF2F2',
                                borderColor: colors.error,
                              },
                            ]}
                          >
                            <Text style={styles.drawerKpiLabel}>
                              Seleccionados ({egresosSeleccionados.size})
                            </Text>
                            <Text
                              style={[
                                styles.drawerKpiValue,
                                { color: colors.warning },
                              ]}
                            >
                              -S/{" "}
                              {calcularTotalEgresosSeleccionados().toLocaleString("en-US", { minimumFractionDigits: 2 })}
                            </Text>
                          </View>
                        )}
                      </>
                    );
                  })()}
              </ScrollView>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) => {
  const c = colors;
  const textPrimary = isDark ? colors.textOnPrimary : c.text;
  const textSecondary = isDark ? colors.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? colors.textOnPrimary : c.textMuted;
  const actionText = isDark ? colors.textOnPrimary : colors.primary;
  const warningText = isDark ? colors.warning : colors.warning; // Mantener colores de estado
  const successText = isDark ? colors.success : colors.success;

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.surfaceAlt },
    topeToast: {
      position: "absolute",
      top: 16,
      alignSelf: "center",
      backgroundColor: c.error,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      elevation: 10,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      zIndex: 9999,
    },
    topeToastText: { color: c.textOnPrimary, fontSize: 14, fontWeight: "700" },
    tabsContainer: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    tab: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 16,
      gap: 8,
    },
    tabActive: { borderBottomWidth: 2, borderBottomColor: actionText },
    tabText: { fontSize: 15, fontWeight: "500", color: textMuted },
    tabTextActive: { color: actionText, fontWeight: "600" },
    searchFiltrosRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    filtrosBtnCompacto: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : colors.primary,
      backgroundColor: c.surface,
      position: "relative",
    },
    filtrosBtnCompactoText: { fontSize: 13, fontWeight: "600", color: textPrimary },
    filtrosBadge: {
      position: "absolute",
      top: -4,
      right: -4,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: c.error,
      borderWidth: 1.5,
      borderColor: c.surface,
    },
    filtrosModalCard: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      width: "100%",
      maxWidth: 700,
      alignSelf: "center" as const,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 36,
    },
    filtrosModalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: c.background,
      marginBottom: 16,
    },
    filtrosModalTitle: { fontSize: 22, fontWeight: "700", color: textPrimary },
    filtrosModalLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 12,
    },
    filtrosChipsGroup: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 20,
    },
    filtrosLimpiarBtn: {
      marginTop: 8,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
    },
    filtrosLimpiarText: { fontSize: 16, fontWeight: "600", color: textMuted },
    searchInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    searchInputInner: { flex: 1, fontSize: 14, color: textPrimary, padding: 0 },
    filtroTipoChip: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: actionText,
      backgroundColor: c.surfaceAlt,
    },
    filtroTipoChipActive: { backgroundColor: c.primary, borderColor: c.primary },
    filtroTipoChipContado: { backgroundColor: isDark ? c.surfaceAlt : "#D1FAE5", borderColor: successText },
    filtroTipoChipCredito: { backgroundColor: isDark ? c.surfaceAlt : '#FEF3C7', borderColor: warningText },
    filtroTipoChipText: { fontSize: 14, fontWeight: "600", color: actionText },
    filtroTipoChipTextActive: { color: c.textOnPrimary, fontWeight: "700" },
    ventaCard: {
      backgroundColor: c.surface,
      borderRadius: 10,
      paddingHorizontal: 25,
      paddingVertical: 15,
      marginBottom: 13,
      borderWidth: 1,
      borderColor: textSecondary,
    },
    ventaCardRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    filtroSectionTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: textPrimary,
      marginTop: 20,
      marginBottom: 16,
    },
    ventaCardCliente: {
      fontSize: 17,
      fontWeight: "700",
      color: textPrimary,
      flex: 1,
      marginRight: 8,
    },
    ventaCardFechaHora: { fontSize: 13, color: textMuted, flexShrink: 0 },
    ventaCardBadge: {
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    ventaCardBadgeContado: { backgroundColor: isDark ? c.surfaceAlt : '#D1FAE5' },
    ventaCardBadgeCredito: { backgroundColor: isDark ? c.surfaceAlt : '#FEF3C7' },
    ventaCardBadgeText: { fontSize: 12, fontWeight: "600" },
    ventaCardTotal: { fontSize: 18, fontWeight: "700" },
    ventaCardSelected: {
      backgroundColor: isDark ? c.surfaceAlt : "#F0FDF4",
      borderColor: c.success,
      borderWidth: 1.5,
    },
    loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: 60,
    },
    emptyText: { fontSize: 16, color: textMuted, marginTop: 8 },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "flex-end",
    },
    modalResumenContent: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: "90%",
      paddingTop: 8,
      paddingBottom: Platform.OS === "ios" ? 40 : 32,
      maxWidth: 700,
      alignSelf: "center" as const,
      width: "100%",
    },
    modalResumenHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 24,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    modalResumenTitle: { fontSize: 22, fontWeight: "700", color: textPrimary },
    modalResumenBody: { flex: 1 },
    modalResumenBodyContent: { padding: 16, paddingBottom: 8 },
    resumenCard: {
      backgroundColor: c.surfaceAlt,
      borderRadius: 16,
      padding: 16,
      marginBottom: 16,
    },
    resumenCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 16,
    },
    resumenCardTitle: { fontSize: 20, fontWeight: "700", color: textPrimary },
    resumenTotalAmount: {
      fontSize: 36,
      fontWeight: "700",
      color: isDark ? "#FFFFFF" : c.primary,
      marginBottom: 8,
    },
    resumenSubtitle: { fontSize: 14, color: textSecondary },
    resumenProductoItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: textMuted,
      borderRadius: 10,
      paddingVertical: 14,
      paddingHorizontal: 16,
      marginBottom: 10,
    },
    resumenProductoInfo: { flex: 1 },
    resumenProductoNombre: {
      fontSize: 15,
      fontWeight: "600",
      color: textPrimary,
      marginBottom: 4,
    },
    resumenProductoCantidad: { fontSize: 13, color: textSecondary },
    resumenProductoTotal: { fontSize: 16, fontWeight: "700", color: actionText },
    egresosAddBtn: {
      backgroundColor: actionText,
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    egresosMultimarcaBtn: {
      backgroundColor: actionText,
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    listContainer: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 20 },
    paginationRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 30,
      paddingVertical: 12,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    pageBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : "#000000",
      minWidth: 130,
      justifyContent: "center",
    },
    pageBtnMovil: { minWidth: 90, paddingHorizontal: 8 },
    pageBtnDisabled: {
      borderColor: isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)",
      opacity: 0.3,
    },
    pageBtnText: {
      fontSize: 13,
      fontWeight: "600",
      color: isDark ? "#FFFFFF" : "#000000",
    },
    pageBtnTextDisabled: {
      color: isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)",
    },
    pageInfo: { fontSize: 13, fontWeight: "500", color: textSecondary },
    selectionFooter: {
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 8,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    selectionFooterInner: {
      flex: 1,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 8,
    },
    selectionFooterInnerMovil: {
      flexDirection: "column" as const,
      alignItems: "center" as const,
      gap: 8,
    },
    selectionFooterInnerPC: {
      maxWidth: 1000,
      alignSelf: "center" as const,
      width: "100%",
    },
    selectionFooterInfo: { flex: 1 },
    selectionFooterInfoMovil: {
      width: "100%",
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      paddingHorizontal: 4,
    },
    selectionFooterBtnsRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
    },
    selectionFooterBtnMovil: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      minHeight: 40,
    },
    filtroOptionText: { fontSize: 18, color: textPrimary },
    filtroOptionTextSelected: { color: "#FFFFFF", fontWeight: "700" },
    selectionFooterCount: { fontSize: 13, color: textSecondary },
    selectionFooterTotal: { fontSize: 13, fontWeight: "700", color: actionText },
    selectionFooterBtnPage: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: actionText,
      minHeight: 30,
    },
    selectionFooterBtnPageText: {
      fontSize: 13,
      fontWeight: "700",
      color: isDark ? c.textOnPrimary : c.primary,
    },
    selectionFooterBtnClear: {
      padding: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.borderStrong,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 30,
      minWidth: 44,
    },
    selectionFooterBtnResumen: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 8,
      backgroundColor: colors.primary,
      minHeight: 30,
    },
    selectionFooterBtnResumenText: {
      fontSize: 13,
      fontWeight: "700",
      color: c.textOnPrimary,
    },
    detalleVentaContent: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: "78%",
      paddingTop: 8,
      maxWidth: 700,
      alignSelf: "center" as const,
      width: "100%",
    },
    detalleVentaHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: 10,
    },
    detalleVentaCliente: { fontSize: 17, fontWeight: "700", color: textPrimary },
    detalleVentaFecha: { fontSize: 12, color: textSecondary, marginTop: 2 },
    detalleVentaBody: { flex: 1 },
    detalleSeparadorPunteado: {
      borderTopWidth: 1.5,
      borderStyle: "dashed",
      borderColor: c.borderStrong,
      marginVertical: 16,
    },
    detalleTotalFilaFinal: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    detalleTotalEtiquetaFinal: {
      fontSize: 13,
      fontWeight: "700",
      color: textMuted,
      letterSpacing: 1.2,
    },
    detalleTotalMontoFinal: {
      fontSize: 30,
      fontWeight: "bold",
      color: textPrimary,
    },
    detalleVentaCreditoCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      backgroundColor: c.surfaceAlt,
      borderRadius: 10,
      padding: 12,
      marginBottom: 12,
    },
    detalleVentaCreditoEstado: { fontSize: 14, fontWeight: "600" },
    detalleVentaCreditoSaldo: { fontSize: 13, color: warningText, marginTop: 2 },
    detalleVentaCreditoPagado: { fontSize: 13, color: successText, marginTop: 2 },
    detalleVentaSeccionTitulo: {
      fontSize: 12,
      fontWeight: "800",
      color: textMuted,
      marginBottom: 12,
      letterSpacing: 1.2,
      textTransform: "uppercase",
    },
    marcasEntregadasCard: {
      backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
    },
    marcasEntregadasRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 8,
    },
    marcasEntregadasDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
      marginRight: 10,
    },
    marcasEntregadasText: {
      fontSize: 14,
      color: textPrimary,
    },
    resumenRecibidosCard: {
      backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
    },
    resumenRecibidosRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
      paddingBottom: 8,
    },
    resumenRecibidosNombre: {
      fontSize: 15,
      fontWeight: "700",
      color: textPrimary,
    },
    resumenRecibidosCant: {
      fontSize: 12,
      color: textSecondary,
      marginTop: 2,
    },
    resumenRecibidosMonto: {
      fontSize: 16,
      fontWeight: "800",
      color: textPrimary,
    },
    detalleOperacionCard: {
      backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
      borderRadius: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
    },
    detalleOperacionSubtitulo: {
      fontSize: 11,
      fontWeight: "900",
      color: textMuted,
      marginBottom: 8,
      letterSpacing: 1.5,
      textTransform: "uppercase",
    },
    detalleOperacionRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    detalleOperacionText: {
      fontSize: 14,
      color: textPrimary,
      fontWeight: "500",
    },
    detalleOperacionMonto: {
      fontSize: 14,
      fontWeight: "700",
      color: textPrimary,
    },
    detalleVentaMarcaRecibidaCard: {
      backgroundColor: isDark ? c.surfaceAlt : '#EEF2FF',
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 10,
      marginBottom: 8,
    },
    detalleVentaMarcaRecibidaText: {
      fontSize: 12,
      fontWeight: "600",
      color: actionText,
    },
    detalleVentaProductoRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderRadius: 8,
      padding: 10,
      marginBottom: 6,
    },
    detalleVentaProductoNombre: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
    },
    detalleVentaProductoPrecio: { fontSize: 12, color: textSecondary, marginTop: 2 },
    detalleVentaProductoSubtotal: {
      fontSize: 14,
      fontWeight: "700",
      color: actionText,
    },
    detalleVentaTicketPrecioRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 2,
    },
    envaseEntregadoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 3,
    },
    envaseEntregadoText: { fontSize: 12, color: successText, fontWeight: "600" },
    envaseNoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 3,
    },
    envaseNoText: { fontSize: 12, color: warningText, fontWeight: "600" },
    resumenDesgloseSubrow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 2,
      gap: 4,
    },
    resumenDesgloseArrow: { fontSize: 14, color: textMuted },
    resumenDesgloseIntercambio: {
      fontSize: 14,
      color: isDark ? "#FFFFFF" : successText,
    },
    resumenDesglosePagado: { fontSize: 14, color: actionText },
    resumenTicketItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    resumenTicketCliente: {
      fontSize: 14,
      fontWeight: "700",
      color: textPrimary,
      marginBottom: 2,
    },
    resumenTicketProductos: { fontSize: 14, color: textSecondary, marginBottom: 2 },
    resumenTicketFecha: { fontSize: 13, color: textMuted, marginBottom: 2 },
    resumenTicketEnvase: { fontSize: 13, fontWeight: "600" },
    resumenTicketMonto: {
      fontSize: 15,
      fontWeight: "700",
      marginBottom: 4,
      color: textPrimary,
    },
    egresoCardSelected: {
      backgroundColor: isDark ? c.surfaceAlt : '#FEF2F2',
      borderColor: c.error,
      borderWidth: 1.5,
    },
    egresoCardBadgeCompra: { backgroundColor: isDark ? c.surfaceAlt : "#DBEAFE" },
    egresoCardBadgeSueldo: { backgroundColor: isDark ? c.surfaceAlt : "#FEE2E2" },
    searchFiltrosRowPC: {
      flexDirection: "column" as const,
      paddingHorizontal: 0,
      paddingVertical: 0,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    searchFiltrosInner: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    searchFiltrosInnerPC: {
      maxWidth: 1000,
      alignSelf: "center" as const,
      width: "100%",
      paddingHorizontal: 24,
      paddingVertical: 12,
    },
    tabsContainerPC: { flexDirection: "column" as const },
    tabsInner: { flex: 1, flexDirection: "row" as const },
    tabsInnerPC: { maxWidth: 1000, alignSelf: "center" as const, width: "100%" },
    listContentPC: {
      padding: 16,
      maxWidth: 1000,
      alignSelf: "center" as const,
      width: "100%",
    },
    pcGrid: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      justifyContent: "space-between" as const,
      gap: 10,
    },
    pcGridItem: { width: "48%" },
    paginationContainer: {
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    paginationInner: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      paddingHorizontal: 16,
      paddingVertical: 13,
    },
    paginationInnerPC: {
      maxWidth: 1000,
      alignSelf: "center" as const,
      width: "100%",
    },
    kpiBtnCompacto: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : colors.primary,
      backgroundColor: c.surface,
      justifyContent: "center" as const,
      alignItems: "center" as const,
    },
    drawerOverlay: {
      position: "absolute" as const,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: c.overlay,
      zIndex: 100,
    },
    drawerContainer: {
      position: "absolute" as const,
      top: 0,
      left: 0,
      bottom: 0,
      backgroundColor: c.surface,
      shadowColor: "#000",
      shadowOffset: { width: 4, height: 0 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 16,
    },
    drawerHeader: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      paddingHorizontal: 20,
      paddingVertical: 18,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    drawerTitle: { fontSize: 18, fontWeight: "700", color: textPrimary },
    menuContextual: {
      position: "absolute" as const,
      backgroundColor: c.surface,
      borderRadius: 12,
      paddingVertical: 8,
      minWidth: 160,
      elevation: 10,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.3,
      shadowRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      zIndex: 10000,
    },
    menuItem: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingVertical: 12,
      paddingHorizontal: 16,
      gap: 12,
    },
    menuItemText: { fontSize: 14, color: textPrimary, fontWeight: "500" },
    menuOverlay: { flex: 1, backgroundColor: "transparent" },
    drawerKpiCard: {
      backgroundColor: c.surfaceAlt,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: textSecondary,
    },
    drawerKpiRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      marginBottom: 4,
    },
    drawerKpiDot: { width: 10, height: 10, borderRadius: 5 },
    drawerKpiLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: textPrimary,
      textTransform: "uppercase" as const,
      letterSpacing: 0.5,
      marginBottom: 6,
    },
    drawerKpiValue: {
      fontSize: 28,
      fontWeight: "700",
      color: textPrimary,
      letterSpacing: -0.5,
    },
    drawerKpiSub: { fontSize: 12, color: textMuted, marginTop: 4 },
  });
};

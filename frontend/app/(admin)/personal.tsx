import React, { useState, useEffect, useMemo, useRef } from "react";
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
  Animated,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  GgPhoneIcon,
  FaSolidUsersCogIcon,
  HealthiconsHealthWorkerFormIcon,
  MaterialSymbolsIdCardIcon,
} from "@/components/ui/custom-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useFocusEffect, router } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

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
interface ClienteDisplay {
  id: number;
  dni: string;
  nombreCompleto: string;
  telefono: string;
  fechaRegistro: string;
  totalCompras?: number;
  activo: boolean;
  tipo: "NORMAL" | "CREDITO";
}
interface Empleado {
  id: number;
  dni: string;
  nombreCompleto: string;
  telefono: string;
  sueldo: number;
  activo: boolean;
}

type TabType = "clientes" | "empleados";

const limpiarNombreDisplay = (nombre: string): string =>
  (nombre || "")
    .split(" ")
    .filter(
      (p) =>
        p !== "-" && p.toLowerCase() !== "na" && p.toLowerCase() !== "null",
    )
    .join(" ")
    .trim();

const fMonto = (n: number) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n || 0);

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

export default function PersonalScreen() {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const esPC = width > 768;
  const [activeTab, setActiveTab] = useState<TabType>("clientes");
  const [clientes, setClientes] = useState<ClienteDisplay[]>([]);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const toastAnim = useRef(new Animated.Value(-100)).current;
  const [modalConfirmClienteVisible, setModalConfirmClienteVisible] =
    useState(false);
  const [clienteParaConfirmar, setClienteParaConfirmar] =
    useState<ClienteDisplay | null>(null);
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState(false);
  const [filtroTipoCliente, setFiltroTipoCliente] = useState<
    "TODOS" | "CONTADO" | "CREDITO"
  >("TODOS");
  const [filtroEstadoCliente, setFiltroEstadoCliente] = useState<
    "TODOS" | "ACTIVOS" | "INACTIVOS"
  >("TODOS");
  const [currentPageClientes, setCurrentPageClientes] = useState(1);
  const CLIENTES_PAGE_SIZE = 10;
  const [currentPageEmpleados, setCurrentPageEmpleados] = useState(1);
  const EMPLEADOS_PAGE_SIZE = 10;
  const [filtroEstadoEmpleado, setFiltroEstadoEmpleado] = useState<
    "TODOS" | "ACTIVOS" | "INACTIVOS"
  >("TODOS");
  const [modalConfirmEmpleadoVisible, setModalConfirmEmpleadoVisible] =
    useState(false);
  const [empleadoParaConfirmar, setEmpleadoParaConfirmar] =
    useState<Empleado | null>(null);
  const [modalOpcionesVisible, setModalOpcionesVisible] = useState(false);
  const [opcionesPos, setOpcionesPos] = useState({ x: 0, y: 0 });
  const [opcionSeleccionada, setOpcionSeleccionada] = useState<{
    item: ClienteDisplay | Empleado;
    tipo: "CLIENTE" | "EMPLEADO";
  } | null>(null);

  const hasClientesRef = useRef(false);
  const hasEmpleadosRef = useRef(false);
  const isActiveRef = useRef(true);

  useFocusEffect(
    React.useCallback(() => {
      isActiveRef.current = true;
      cargarClientes(hasClientesRef.current);
      cargarEmpleados(hasEmpleadosRef.current);
      return () => {
        isActiveRef.current = false;
      };
    }, []),
  );

  useEffect(() => {
    setCurrentPageClientes(1);
  }, [searchQuery, filtroTipoCliente, filtroEstadoCliente]);

  useEffect(() => {
    setCurrentPageEmpleados(1);
  }, [searchQuery, filtroEstadoEmpleado]);

  useEffect(() => {
    setCurrentPageClientes(1);
    setCurrentPageEmpleados(1);
  }, [activeTab]);

  const clientesFiltrados = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hayNumeros = q.length > 0 && /\d/.test(q);
    return clientes
      .filter((c) => {
        const tipoInterno =
          filtroTipoCliente === "CONTADO" ? "NORMAL" : filtroTipoCliente;
        const matchTipo =
          filtroTipoCliente === "TODOS" || c.tipo === tipoInterno;
        const matchEstado =
          filtroEstadoCliente === "TODOS" ||
          (filtroEstadoCliente === "ACTIVOS" ? c.activo : !c.activo);
        if (!q) return matchTipo && matchEstado;
        const nombre = limpiarNombreDisplay(c.nombreCompleto).toLowerCase();
        const tel = (c.telefono || "").toLowerCase();
        return (
          matchTipo && matchEstado && (nombre.includes(q) || tel.includes(q))
        );
      })
      .sort((a, b) => {
        if (hayNumeros)
          return limpiarNombreDisplay(a.nombreCompleto).localeCompare(
            limpiarNombreDisplay(b.nombreCompleto),
          );
        const fechaA = a.fechaRegistro
          ? new Date(a.fechaRegistro).getTime()
          : 0;
        const fechaB = b.fechaRegistro
          ? new Date(b.fechaRegistro).getTime()
          : 0;
        return fechaB - fechaA;
      });
  }, [clientes, filtroTipoCliente, filtroEstadoCliente, searchQuery]);

  const totalPagesClientes = Math.ceil(
    clientesFiltrados.length / CLIENTES_PAGE_SIZE,
  );

  const clientesPaginados = useMemo(
    () =>
      clientesFiltrados.slice(
        (currentPageClientes - 1) * CLIENTES_PAGE_SIZE,
        currentPageClientes * CLIENTES_PAGE_SIZE,
      ),
    [clientesFiltrados, currentPageClientes],
  );

  const empleadosFiltrados = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return empleados
      .filter((e) => {
        const matchEstado =
          filtroEstadoEmpleado === "TODOS" ||
          (filtroEstadoEmpleado === "ACTIVOS" ? e.activo : !e.activo);
        if (!q) return matchEstado;
        const nombre = limpiarNombreDisplay(e.nombreCompleto).toLowerCase();
        const tel = (e.telefono || "").toLowerCase();
        return matchEstado && (nombre.includes(q) || tel.includes(q));
      })
      .sort((a, b) => b.id - a.id);
  }, [empleados, filtroEstadoEmpleado, searchQuery]);

  const totalPagesEmpleados = Math.ceil(
    empleadosFiltrados.length / EMPLEADOS_PAGE_SIZE,
  );

  const empleadosPaginados = useMemo(
    () =>
      empleadosFiltrados.slice(
        (currentPageEmpleados - 1) * EMPLEADOS_PAGE_SIZE,
        currentPageEmpleados * EMPLEADOS_PAGE_SIZE,
      ),
    [empleadosFiltrados, currentPageEmpleados],
  );

  const cargarClientes = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const [dataNormales, dataCredito] = await Promise.all([
        apiClient<Cliente[]>(API_ENDPOINTS.CLIENTES),
        apiClient<ClienteCredito[]>(API_ENDPOINTS.CLIENTES_CREDITO),
      ]);
      const clientesNormales: ClienteDisplay[] = dataNormales.map((c) => ({
        ...c,
        tipo: "NORMAL" as const,
      }));
      const clientesCredito: ClienteDisplay[] = dataCredito.map((c) => ({
        id: c.id,
        dni: "N/A",
        nombreCompleto: c.nombre,
        telefono: c.telefono,
        fechaRegistro: c.fechaRegistro,
        totalCompras: 0,
        activo: c.activo,
        tipo: "CREDITO" as const,
      }));
      const mapped = [...clientesNormales, ...clientesCredito].sort((a, b) => {
        const fa = a.fechaRegistro ? new Date(a.fechaRegistro).getTime() : 0;
        const fb = b.fechaRegistro ? new Date(b.fechaRegistro).getTime() : 0;
        return fb - fa;
      });
      if (!isActiveRef.current) return;
      setClientes(mapped);
      hasClientesRef.current = true;
    } catch {
      if (isActiveRef.current)
        Alert.alert("Error", "No se pudieron cargar los clientes");
    } finally {
      if (isActiveRef.current) setLoading(false);
    }
  };

  const cargarEmpleados = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const data = await apiClient<Empleado[]>(API_ENDPOINTS.EMPLEADOS);
      if (!isActiveRef.current) return;
      setEmpleados(data);
      hasEmpleadosRef.current = true;
    } catch {
      if (isActiveRef.current)
        Alert.alert("Error", "No se pudieron cargar los empleados");
    } finally {
      if (isActiveRef.current) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setSearchQuery("");
    if (activeTab === "clientes") await cargarClientes();
    else await cargarEmpleados();
    setRefreshing(false);
  };

  const toggleEstadoCliente = (item: ClienteDisplay) => {
    setClienteParaConfirmar(item);
    setModalConfirmClienteVisible(true);
  };

  const cerrarModalConfirm = () => {
    setModalConfirmClienteVisible(false);
    setClienteParaConfirmar(null);
  };

  const ejecutarToggleEstadoCliente = async () => {
    if (!clienteParaConfirmar) return;
    const item = clienteParaConfirmar;
    cerrarModalConfirm();
    setClientes((prev) =>
      prev.map((c) =>
        c.id === item.id && c.tipo === item.tipo
          ? { ...c, activo: !c.activo }
          : c,
      ),
    );
    try {
      const base =
        item.tipo === "CREDITO"
          ? API_ENDPOINTS.CLIENTES_CREDITO_ESTADO
          : API_ENDPOINTS.CLIENTES_ESTADO;
      await apiClient(`${base}/${item.id}/estado?activo=${!item.activo}`, {
        method: "PATCH",
      });
      mostrarToast(
        !item.activo
          ? `${limpiarNombreDisplay(item.nombreCompleto)} activado correctamente`
          : `${limpiarNombreDisplay(item.nombreCompleto)} desactivado correctamente`,
      );
    } catch {
      setClientes((prev) =>
        prev.map((c) =>
          c.id === item.id && c.tipo === item.tipo
            ? { ...c, activo: item.activo }
            : c,
        ),
      );
      Alert.alert("Error", "No se pudo cambiar el estado");
    }
  };

  const toggleEstadoEmpleado = (item: Empleado) => {
    setEmpleadoParaConfirmar(item);
    setModalConfirmEmpleadoVisible(true);
  };

  const cerrarModalConfirmEmpleado = () => {
    setModalConfirmEmpleadoVisible(false);
    setEmpleadoParaConfirmar(null);
  };

  const ejecutarToggleEstadoEmpleado = async () => {
    if (!empleadoParaConfirmar) return;
    const item = empleadoParaConfirmar;
    cerrarModalConfirmEmpleado();
    setEmpleados((prev) =>
      prev.map((e) => (e.id === item.id ? { ...e, activo: !e.activo } : e)),
    );
    try {
      await apiClient(
        `${API_ENDPOINTS.EMPLEADOS_ESTADO}/${item.id}/estado?activo=${!item.activo}`,
        { method: "PATCH" },
      );
      mostrarToast(
        !item.activo
          ? `${limpiarNombreDisplay(item.nombreCompleto)} activado correctamente`
          : `${limpiarNombreDisplay(item.nombreCompleto)} desactivado correctamente`,
      );
    } catch {
      setEmpleados((prev) =>
        prev.map((e) => (e.id === item.id ? { ...e, activo: item.activo } : e)),
      );
      Alert.alert("Error", "No se pudo cambiar el estado");
    }
  };

  const mostrarToast = (msg: string) => {
    setToastMsg(msg);
    setShowToast(true);
    toastAnim.setValue(-100);
    Animated.sequence([
      Animated.timing(toastAnim, {
        toValue: 60,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.delay(2200),
      Animated.timing(toastAnim, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setShowToast(false));
  };

  const renderClienteItem = ({ item }: { item: ClienteDisplay }) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View style={[styles.card, !item.activo && styles.cardInactive]}>
        <View style={styles.cardRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: item.activo ? "#10B981" : "#EF4444" },
            ]}
          />
          <Text
            style={[styles.cardTitle, { flex: 1 }, esPC && { fontSize: 16 }]}
            numberOfLines={1}
          >
            {nombreMostrar}
          </Text>
          {item.tipo === "CREDITO" ? (
            <View style={[styles.badge, { backgroundColor: "#FEF3C7" }]}>
              <Text
                style={[
                  styles.badgeText,
                  { color: "#92400E" },
                  esPC && { fontSize: 13 },
                ]}
              >
                Crédito
              </Text>
            </View>
          ) : (
            <View style={[styles.badge, { backgroundColor: "#DBEAFE" }]}>
              <Text
                style={[
                  styles.badgeText,
                  { color: "#1E40AF" },
                  esPC && { fontSize: 13 },
                ]}
              >
                Contado
              </Text>
            </View>
          )}
          <ItemMenuButton
            size={20}
            onPress={(pos) => {
              setOpcionSeleccionada({ item, tipo: "CLIENTE" });
              setOpcionesPos(pos);
              setModalOpcionesVisible(true);
            }}
          />
        </View>
        {item.telefono && (
          <View style={[styles.infoRow, { marginTop: 8 }]}>
            <GgPhoneIcon size={15} color="#9CA3AF" />
            <Text style={[styles.infoText, esPC && { fontSize: 14 }]}>
              {item.telefono}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderEmpleadoItem = ({ item }: { item: Empleado }) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View style={[styles.card, !item.activo && styles.cardInactive]}>
        <View style={styles.cardRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: item.activo ? "#10B981" : "#EF4444" },
            ]}
          />
          <Text
            style={[styles.cardTitle, { flex: 1 }, esPC && { fontSize: 16 }]}
            numberOfLines={1}
          >
            {nombreMostrar}
          </Text>
          <ItemMenuButton
            size={20}
            onPress={(pos) => {
              setOpcionSeleccionada({ item, tipo: "EMPLEADO" });
              setOpcionesPos(pos);
              setModalOpcionesVisible(true);
            }}
          />
        </View>
        <View
          style={{ flexDirection: "row", alignItems: "center", marginTop: 10 }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            {item.telefono ? (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
              >
                <GgPhoneIcon size={13} color="#9CA3AF" />
                <Text
                  style={[
                    { fontSize: 13, color: "#6B7280" },
                    esPC && { fontSize: 14 },
                  ]}
                >
                  {item.telefono}
                </Text>
              </View>
            ) : null}
            {item.telefono && item.dni ? (
              <Text style={{ fontSize: 12, color: "#D1D5DB" }}>|</Text>
            ) : null}
            {item.dni ? (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
              >
                <MaterialSymbolsIdCardIcon size={13} color="#9CA3AF" />
                <Text
                  style={[
                    { fontSize: 13, color: "#6B7280" },
                    esPC && { fontSize: 14 },
                  ]}
                >
                  {item.dni}
                </Text>
              </View>
            ) : null}
            {!item.telefono && !item.dni ? (
              <Text
                style={[
                  {
                    fontSize: 13,
                    color: "#D1D5DB",
                    fontStyle: "italic" as const,
                  },
                  esPC && { fontSize: 14 },
                ]}
              >
                Sin datos
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text
              style={[
                { fontSize: 13, fontWeight: "700", color: item.activo ? colors.text : "#9CA3AF" },
                esPC && { fontSize: 14 },
              ]}
            >
              S/ {fMonto(item.sueldo)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderClienteItemPC = (item: ClienteDisplay) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View
        style={[
          styles.card,
          !item.activo && styles.cardInactive,
          styles.cardPCBorder,
        ]}
      >
        <View style={styles.cardRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: item.activo ? "#10B981" : "#EF4444" },
            ]}
          />
          <Text
            style={[
              styles.cardTitle,
              { flex: 1, fontSize: 19, fontWeight: "700" },
            ]}
            numberOfLines={1}
          >
            {nombreMostrar}
          </Text>
          {item.tipo === "CREDITO" ? (
            <View style={[styles.badge, { backgroundColor: "#FEF3C7" }]}>
              <Text
                style={[styles.badgeText, { color: "#92400E", fontSize: 14 }]}
              >
                Crédito
              </Text>
            </View>
          ) : (
            <View style={[styles.badge, { backgroundColor: "#DBEAFE" }]}>
              <Text
                style={[styles.badgeText, { color: "#1E40AF", fontSize: 14 }]}
              >
                Contado
              </Text>
            </View>
          )}
          <ItemMenuButton
            size={24}
            onPress={(pos) => {
              setOpcionSeleccionada({ item, tipo: "CLIENTE" });
              setOpcionesPos(pos);
              setModalOpcionesVisible(true);
            }}
          />
        </View>
        {item.telefono && (
          <View style={[styles.infoRow, { marginTop: 12 }]}>
            <GgPhoneIcon size={15} color="#9CA3AF" />
            <Text style={[styles.infoText, { fontSize: 16 }]}>
              {item.telefono}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderEmpleadoItemPC = (item: Empleado) => {
    const nombreMostrar = limpiarNombreDisplay(item.nombreCompleto);
    return (
      <View
        style={[
          styles.card,
          !item.activo && styles.cardInactive,
          styles.cardPCBorder,
        ]}
      >
        <View style={styles.cardRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: item.activo ? "#10B981" : "#EF4444" },
            ]}
          />
          <Text
            style={[
              styles.cardTitle,
              { flex: 1, fontSize: 19, fontWeight: "700" },
            ]}
            numberOfLines={1}
          >
            {nombreMostrar}
          </Text>
          <ItemMenuButton
            size={24}
            onPress={(pos) => {
              setOpcionSeleccionada({ item, tipo: "EMPLEADO" });
              setOpcionesPos(pos);
              setModalOpcionesVisible(true);
            }}
          />
        </View>
        <View
          style={{ flexDirection: "row", alignItems: "center", marginTop: 16 }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            {item.telefono ? (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
              >
                <GgPhoneIcon size={16} color="#9CA3AF" />
                <Text style={{ fontSize: 16, color: "#6B7280" }}>
                  {item.telefono}
                </Text>
              </View>
            ) : null}
            {item.telefono && item.dni ? (
              <Text style={{ fontSize: 16, color: "#D1D5DB" }}>|</Text>
            ) : null}
            {item.dni ? (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
              >
                <MaterialSymbolsIdCardIcon size={16} color="#9CA3AF" />
                <Text style={{ fontSize: 16, color: "#6B7280" }}>
                  {item.dni}
                </Text>
              </View>
            ) : null}
            {!item.telefono && !item.dni ? (
              <Text
                style={{ fontSize: 16, color: "#D1D5DB", fontStyle: "italic" }}
              >
                Sin datos
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text
              style={{ fontSize: 16, fontWeight: "700", color: item.activo ? colors.text : "#9CA3AF" }}
            >
              S/ {fMonto(item.sueldo)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <View style={[styles.tabsContainer, esPC && styles.tabsContainerPC]}>
        <View style={[styles.tabsInner, esPC && styles.tabsInnerPC]}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "clientes" && styles.tabActive]}
            onPress={() => {
              if (activeTab !== "clientes") {
                setActiveTab("clientes");
                setSearchQuery("");
              }
            }}
          >
            <FaSolidUsersCogIcon
              size={20}
              color={
                activeTab === "clientes"
                  ? isDark
                    ? colors.textOnPrimary
                    : colors.primary
                  : isDark
                    ? colors.textMuted
                    : "#9CA3AF"
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "clientes" && styles.tabTextActive,
              ]}
            >
              Clientes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === "empleados" && styles.tabActive]}
            onPress={() => {
              if (activeTab !== "empleados") {
                setActiveTab("empleados");
                setSearchQuery("");
                cargarEmpleados(hasEmpleadosRef.current);
              }
            }}
          >
            <HealthiconsHealthWorkerFormIcon
              size={20}
              color={
                activeTab === "empleados"
                  ? isDark
                    ? colors.textOnPrimary
                    : colors.primary
                  : isDark
                    ? colors.textMuted
                    : "#9CA3AF"
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "empleados" && styles.tabTextActive,
              ]}
            >
              Empleados
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View
        style={[styles.searchContainerRow, esPC && styles.searchContainerRowPC]}
      >
        <View
          style={[
            styles.searchContainerRowInner,
            esPC && styles.searchContainerRowInnerPC,
          ]}
        >
          <View style={styles.searchContainer}>
            <Ionicons
              name="search-outline"
              size={18}
              color="#9CA3AF"
              style={styles.searchIcon}
            />
            <TextInput
              style={[
                styles.searchInput,
                Platform.OS === "web" && ({ outlineStyle: "none" } as any),
              ]}
              placeholder="Buscar por nombre/tel"
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
              }}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.filtrosBtnCompacto}
            onPress={() => setModalFiltrosVisible(true)}
          >
            <Ionicons
              name="options-outline"
              size={17}
              color={isDark ? colors.textOnPrimary : colors.primary}
            />
            <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>
            {(filtroTipoCliente !== "TODOS" ||
              filtroEstadoCliente !== "TODOS" ||
              filtroEstadoEmpleado !== "TODOS") && (
                <View style={styles.filtrosBadge} />
              )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => {
              if (activeTab === "clientes")
                router.push("/(admin)/nuevo-cliente");
              else router.push("/(admin)/nuevo-empleado");
            }}
          >
            <Ionicons name="add" size={24} color={isDark ? colors.background : "#FFFFFF"} />
          </TouchableOpacity>
        </View>
      </View>

      {loading && clientes.length === 0 && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.textOnPrimary} />
        </View>
      ) : esPC ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
            />
          }
        >
          <View style={styles.listContentPC}>
            {activeTab === "clientes" ? (
              clientesPaginados.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="person-outline" size={64} color="#D1D5DB" />
                  <Text style={styles.emptyText}>
                    {searchQuery
                      ? "No se encontraron clientes"
                      : "No hay clientes registrados"}
                  </Text>
                </View>
              ) : (
                <View style={styles.pcGrid}>
                  {clientesPaginados.map((item) => (
                    <View
                      key={`${item.tipo}-${item.id}`}
                      style={styles.pcGridItem}
                    >
                      {renderClienteItemPC(item)}
                    </View>
                  ))}
                </View>
              )
            ) : empleadosFiltrados.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="briefcase-outline" size={64} color="#D1D5DB" />
                <Text style={styles.emptyText}>
                  {searchQuery
                    ? "No se encontraron empleados"
                    : "No hay empleados registrados"}
                </Text>
              </View>
            ) : (
              <View style={styles.pcGrid}>
                {empleadosPaginados.map((item) => (
                  <View key={item.id.toString()} style={styles.pcGridItem}>
                    {renderEmpleadoItemPC(item)}
                  </View>
                ))}
              </View>
            )}
          </View>
          {activeTab === "clientes" && totalPagesClientes > 1 && (
            <View style={styles.paginationContainer}>
              <View style={[styles.paginationInner, styles.paginationInnerPC]}>
                <TouchableOpacity
                  disabled={currentPageClientes === 1}
                  onPress={() => setCurrentPageClientes((p) => p - 1)}
                  style={[
                    styles.pageBtn,
                    currentPageClientes === 1
                      ? styles.pageBtnDisabled
                      : undefined,
                  ]}
                >
                  <Ionicons
                    name="chevron-back"
                    size={16}
                    color={
                      currentPageClientes === 1
                        ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                        : (isDark ? "#FFFFFF" : "#000000")
                    }
                  />
                  <Text
                    style={[
                      styles.pageBtnText,
                      currentPageClientes === 1
                        ? styles.pageBtnTextDisabled
                        : undefined,
                    ]}
                  >
                    Anterior
                  </Text>
                </TouchableOpacity>
                <Text style={styles.pageInfo}>
                  Página {currentPageClientes} de {totalPagesClientes}
                </Text>
                <TouchableOpacity
                  disabled={currentPageClientes === totalPagesClientes}
                  onPress={() => setCurrentPageClientes((p) => p + 1)}
                  style={[
                    styles.pageBtn,
                    currentPageClientes === totalPagesClientes
                      ? styles.pageBtnDisabled
                      : undefined,
                  ]}
                >
                  <Text
                    style={[
                      styles.pageBtnText,
                      currentPageClientes === totalPagesClientes
                        ? styles.pageBtnTextDisabled
                        : undefined,
                    ]}
                  >
                    Siguiente
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={
                      currentPageClientes === totalPagesClientes
                        ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                        : (isDark ? "#FFFFFF" : "#000000")
                    }
                  />
                </TouchableOpacity>
              </View>
            </View>
          )}
          {activeTab === "empleados" && totalPagesEmpleados > 1 && (
            <View style={styles.paginationContainer}>
              <View style={[styles.paginationInner, styles.paginationInnerPC]}>
                <TouchableOpacity
                  disabled={currentPageEmpleados === 1}
                  onPress={() => setCurrentPageEmpleados((p) => p - 1)}
                  style={[
                    styles.pageBtn,
                    currentPageEmpleados === 1
                      ? styles.pageBtnDisabled
                      : undefined,
                  ]}
                >
                  <Ionicons
                    name="chevron-back"
                    size={16}
                    color={
                      currentPageEmpleados === 1
                        ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                        : (isDark ? "#FFFFFF" : "#000000")
                    }
                  />
                  <Text
                    style={[
                      styles.pageBtnText,
                      currentPageEmpleados === 1
                        ? styles.pageBtnTextDisabled
                        : undefined,
                    ]}
                  >
                    Anterior
                  </Text>
                </TouchableOpacity>
                <Text style={styles.pageInfo}>
                  Página {currentPageEmpleados} de {totalPagesEmpleados}
                </Text>
                <TouchableOpacity
                  disabled={currentPageEmpleados === totalPagesEmpleados}
                  onPress={() => setCurrentPageEmpleados((p) => p + 1)}
                  style={[
                    styles.pageBtn,
                    currentPageEmpleados === totalPagesEmpleados
                      ? styles.pageBtnDisabled
                      : undefined,
                  ]}
                >
                  <Text
                    style={[
                      styles.pageBtnText,
                      currentPageEmpleados === totalPagesEmpleados
                        ? styles.pageBtnTextDisabled
                        : undefined,
                    ]}
                  >
                    Siguiente
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={
                      currentPageEmpleados === totalPagesEmpleados
                        ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                        : (isDark ? "#FFFFFF" : "#000000")
                    }
                  />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      ) : (
        <>
          {activeTab === "clientes" ? (
            <FlatList
              data={clientesPaginados}
              keyExtractor={(item) => `${item.tipo}-${item.id}`}
              renderItem={renderClienteItem}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={[colors.primary]}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="people-outline"
                    size={20}
                    color={
                      activeTab === "clientes"
                        ? isDark
                          ? colors.textOnPrimary
                          : colors.primary
                        : isDark
                          ? colors.textMuted
                          : "#9CA3AF"
                    }
                  />
                  <Text style={styles.emptyText}>
                    {searchQuery
                      ? "No se encontraron clientes"
                      : "No hay clientes registrados"}
                  </Text>
                </View>
              }
              ListFooterComponent={
                totalPagesClientes > 1 ? (
                  <View style={[styles.paginationRow, { flexDirection: "column", gap: 10, alignItems: "center" }]}>
                    <Text style={styles.pageInfo}>
                      Página {currentPageClientes} de {totalPagesClientes}
                    </Text>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                      <TouchableOpacity
                        disabled={currentPageClientes === 1}
                        onPress={() => setCurrentPageClientes((p) => p - 1)}
                        style={[
                          styles.pageBtn,
                          currentPageClientes === 1 && styles.pageBtnDisabled,
                        ]}
                      >
                        <Ionicons
                          name="chevron-back"
                          size={16}
                          color={
                            currentPageClientes === 1
                              ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                              : (isDark ? "#FFFFFF" : "#000000")
                          }
                        />
                        <Text
                          style={[
                            styles.pageBtnText,
                            currentPageClientes === 1 &&
                            styles.pageBtnTextDisabled,
                          ]}
                        >
                          Anterior
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={currentPageClientes === totalPagesClientes}
                        onPress={() => setCurrentPageClientes((p) => p + 1)}
                        style={[
                          styles.pageBtn,
                          currentPageClientes === totalPagesClientes &&
                          styles.pageBtnDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.pageBtnText,
                            currentPageClientes === totalPagesClientes &&
                            styles.pageBtnTextDisabled,
                          ]}
                        >
                          Siguiente
                        </Text>
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={
                            currentPageClientes === totalPagesClientes
                              ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                              : (isDark ? "#FFFFFF" : "#000000")
                          }
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null
              }
            />
          ) : (
            activeTab === "empleados" && (
              <FlatList
                data={empleadosPaginados}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderEmpleadoItem}
                contentContainerStyle={styles.listContent}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    colors={[colors.primary]}
                  />
                }
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Ionicons
                      name="briefcase-outline"
                      size={20}
                      color={
                        activeTab === "empleados"
                          ? isDark
                            ? colors.textOnPrimary
                            : colors.primary
                          : isDark
                            ? colors.textMuted
                            : "#9CA3AF"
                      }
                    />
                    <Text style={styles.emptyText}>
                      {searchQuery
                        ? "No se encontraron empleados"
                        : "No hay empleados registrados"}
                    </Text>
                  </View>
                }
                ListFooterComponent={
                  totalPagesEmpleados > 1 ? (
                    <View style={[styles.paginationRow, { flexDirection: "column", gap: 10, alignItems: "center" }]}>
                      <Text style={styles.pageInfo}>
                        Página {currentPageEmpleados} de {totalPagesEmpleados}
                      </Text>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                        <TouchableOpacity
                          disabled={currentPageEmpleados === 1}
                          onPress={() => setCurrentPageEmpleados((p) => p - 1)}
                          style={[
                            styles.pageBtn,
                            currentPageEmpleados === 1 && styles.pageBtnDisabled,
                          ]}
                        >
                          <Ionicons
                            name="chevron-back"
                            size={16}
                            color={
                              currentPageEmpleados === 1
                                ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                                : (isDark ? "#FFFFFF" : "#000000")
                            }
                          />
                          <Text
                            style={[
                              styles.pageBtnText,
                              currentPageEmpleados === 1 &&
                              styles.pageBtnTextDisabled,
                            ]}
                          >
                            Anterior
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          disabled={currentPageEmpleados === totalPagesEmpleados}
                          onPress={() => setCurrentPageEmpleados((p) => p + 1)}
                          style={[
                            styles.pageBtn,
                            currentPageEmpleados === totalPagesEmpleados &&
                            styles.pageBtnDisabled,
                          ]}
                        >
                          <Text
                            style={[
                              styles.pageBtnText,
                              currentPageEmpleados === totalPagesEmpleados &&
                              styles.pageBtnTextDisabled,
                            ]}
                          >
                            Siguiente
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={
                              currentPageEmpleados === totalPagesEmpleados
                                ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                                : (isDark ? "#FFFFFF" : "#000000")
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null
                }
              />
            )
          )}
        </>
      )}

      <Modal
        visible={modalConfirmClienteVisible}
        transparent
        animationType="none"
        onRequestClose={cerrarModalConfirm}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { paddingVertical: 28, paddingHorizontal: 24 },
            ]}
          >
            <Text style={[styles.modalTitle, { marginTop: 4, fontSize: 24 }]}>
              ¿Cambiar estado?
            </Text>
            <Text
              style={[
                styles.modalMessage,
                { textAlign: "center", marginTop: 12, fontSize: 18 },
              ]}
            >
              ¿Estás seguro de que deseas{" "}
              <Text style={{ fontWeight: "700" }}>
                {clienteParaConfirmar?.activo ? "desactivar" : "activar"}
              </Text>{" "}
              al cliente{" "}
              <Text style={{ fontWeight: "700" }}>
                {limpiarNombreDisplay(
                  clienteParaConfirmar?.nombreCompleto ?? "",
                )}
                ?
              </Text>
            </Text>
            <View style={[styles.modalButtons, { marginTop: 24 }]}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={cerrarModalConfirm}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalButton,
                  {
                    backgroundColor: clienteParaConfirmar?.activo
                      ? "#EF4444"
                      : "#10B981",
                  },
                ]}
                onPress={ejecutarToggleEstadoCliente}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {clienteParaConfirmar?.activo ? "Desactivar" : "Activar"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalConfirmEmpleadoVisible}
        transparent
        animationType="none"
        onRequestClose={cerrarModalConfirmEmpleado}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { paddingVertical: 28, paddingHorizontal: 24 },
            ]}
          >
            <Text style={[styles.modalTitle, { marginTop: 4, fontSize: 24 }]}>
              ¿Cambiar estado?
            </Text>
            <Text
              style={[
                styles.modalMessage,
                { textAlign: "center", marginTop: 12, fontSize: 18 },
              ]}
            >
              ¿Estás seguro de que deseas{" "}
              <Text style={{ fontWeight: "700" }}>
                {empleadoParaConfirmar?.activo ? "desactivar" : "activar"}
              </Text>{" "}
              al empleado{" "}
              <Text style={{ fontWeight: "700" }}>
                {limpiarNombreDisplay(
                  empleadoParaConfirmar?.nombreCompleto ?? "",
                )}
                ?
              </Text>
            </Text>
            <View style={[styles.modalButtons, { marginTop: 24 }]}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={cerrarModalConfirmEmpleado}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalButton,
                  {
                    backgroundColor: empleadoParaConfirmar?.activo
                      ? "#EF4444"
                      : "#10B981",
                  },
                ]}
                onPress={ejecutarToggleEstadoEmpleado}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {empleadoParaConfirmar?.activo ? "Desactivar" : "Activar"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalFiltrosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosVisible(false)}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "flex-end",
            margin: 0,
          }}
          onPress={() => setModalFiltrosVisible(false)}
        >
          <Pressable onPress={() => { }} style={styles.filtrosModalCard}>
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setModalFiltrosVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            {activeTab === "clientes" && (
              <>
                <Text style={styles.filtrosModalLabel}>Tipo de Cliente</Text>
                <View style={styles.filtrosChipsGroup}>
                  {(["TODOS", "CONTADO", "CREDITO"] as const).map((tipo) => (
                    <TouchableOpacity
                      key={tipo}
                      style={[
                        styles.filtroTipoBtn,
                        filtroTipoCliente === tipo &&
                        styles.filtroTipoBtnActive,
                      ]}
                      onPress={() => setFiltroTipoCliente(tipo)}
                    >
                      <Text
                        style={[
                          styles.filtroTipoBtnText,
                          filtroTipoCliente === tipo &&
                          styles.filtroTipoBtnTextActive,
                        ]}
                      >
                        {tipo === "TODOS"
                          ? "Todos"
                          : tipo === "CONTADO"
                            ? "Al Contado"
                            : "A Crédito"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.filtrosModalLabel}>Estado</Text>
                <View style={styles.filtrosChipsGroup}>
                  {(["TODOS", "ACTIVOS", "INACTIVOS"] as const).map((est) => (
                    <TouchableOpacity
                      key={est}
                      style={[
                        styles.filtroTipoBtn,
                        filtroEstadoCliente === est &&
                        styles.filtroTipoBtnActive,
                      ]}
                      onPress={() => setFiltroEstadoCliente(est)}
                    >
                      <Text
                        style={[
                          styles.filtroTipoBtnText,
                          filtroEstadoCliente === est &&
                          styles.filtroTipoBtnTextActive,
                        ]}
                      >
                        {est === "TODOS"
                          ? "Todos"
                          : est === "ACTIVOS"
                            ? "Activos"
                            : "Inactivos"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            {activeTab === "empleados" && (
              <>
                <Text style={styles.filtrosModalLabel}>Estado</Text>
                <View style={styles.filtrosChipsGroup}>
                  {(["TODOS", "ACTIVOS", "INACTIVOS"] as const).map((est) => (
                    <TouchableOpacity
                      key={est}
                      style={[
                        styles.filtroTipoBtn,
                        filtroEstadoEmpleado === est &&
                        styles.filtroTipoBtnActive,
                      ]}
                      onPress={() => setFiltroEstadoEmpleado(est)}
                    >
                      <Text
                        style={[
                          styles.filtroTipoBtnText,
                          filtroEstadoEmpleado === est &&
                          styles.filtroTipoBtnTextActive,
                        ]}
                      >
                        {est === "TODOS"
                          ? "Todos"
                          : est === "ACTIVOS"
                            ? "Activos"
                            : "Inactivos"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                setFiltroTipoCliente("TODOS");
                setFiltroEstadoCliente("TODOS");
                setFiltroEstadoEmpleado("TODOS");
                setModalFiltrosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={modalOpcionesVisible}
        transparent
        animationType="none"
        onRequestClose={() => setModalOpcionesVisible(false)}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={() => setModalOpcionesVisible(false)}
        >
          <Pressable style={[styles.opcionesDropdown, {
            top: Platform.OS === 'web'
              ? Math.min(opcionesPos.y, height - 120)
              : Math.min(opcionesPos.y - (StatusBar.currentHeight || 30), height - 120),
            left: Platform.OS === 'web' ? Math.min(opcionesPos.x - 140, width - 160) : Math.max(20, opcionesPos.x - 140)
          }]}>
            <TouchableOpacity
              style={styles.opcionesDropdownItem}
              onPress={() => {
                setModalOpcionesVisible(false);
                if (opcionSeleccionada?.tipo === "CLIENTE") {
                  const cliente = opcionSeleccionada.item as ClienteDisplay;
                  router.push({
                    pathname: "/(admin)/editar-cliente",
                    params: {
                      id: cliente.id.toString(),
                      tipo: cliente.tipo,
                      nombreCompleto: cliente.nombreCompleto,
                      telefono: cliente.telefono || "",
                    },
                  });
                } else if (opcionSeleccionada?.tipo === "EMPLEADO") {
                  const empleado = opcionSeleccionada.item as Empleado;
                  router.push({
                    pathname: "/(admin)/editar-empleado",
                    params: {
                      id: empleado.id.toString(),
                      dni: empleado.dni || "",
                      nombreCompleto: empleado.nombreCompleto,
                      telefono: empleado.telefono || "",
                      sueldo: empleado.sueldo.toString(),
                    },
                  });
                }
              }}
            >
              <Ionicons name="create-outline" size={20} color={colors.text} />
              <Text style={styles.opcionesDropdownText}>Editar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionesDropdownItem}
              onPress={() => {
                setModalOpcionesVisible(false);
                if (opcionSeleccionada?.tipo === "CLIENTE") {
                  toggleEstadoCliente(opcionSeleccionada.item as ClienteDisplay);
                } else if (opcionSeleccionada?.tipo === "EMPLEADO") {
                  toggleEstadoEmpleado(opcionSeleccionada.item as Empleado);
                }
              }}
            >
              <Ionicons
                name={opcionSeleccionada?.item.activo ? "close-circle-outline" : "checkmark-circle-outline"}
                size={20}
                color={opcionSeleccionada?.item.activo ? "#EF4444" : "#10B981"}
              />
              <Text style={[styles.opcionesDropdownText, { color: opcionSeleccionada?.item.activo ? "#EF4444" : "#10B981" }]}>
                {opcionSeleccionada?.item.activo ? "Desactivar" : "Activar"}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {showToast && (
        <Animated.View
          style={[styles.toast, { transform: [{ translateY: toastAnim }] }]}
        >
          <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </Animated.View>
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

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.surfaceAlt },
    tabsContainer: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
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
    tabTextActive: { color: textPrimary, fontWeight: "600" },
    searchContainerRow: {
      flexDirection: "row",
      alignItems: "center",
      marginHorizontal: 16,
      marginTop: 12,
      marginBottom: 12,
      gap: 8,
    },
    searchContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      gap: 8,
    },
    addButton: {
      backgroundColor: isDark ? "#FFFFFF" : colors.primary,
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    searchIcon: { marginRight: 2 },
    searchInput: {
      flex: 1,
      fontSize: 14,
      lineHeight: 18,
      color: textPrimary,
      padding: 0,
      includeFontPadding: false,
      textAlignVertical: "center",
    },
    centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
    listContent: { padding: 10, flexGrow: 1 },
    card: {
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 11,
      marginBottom: 8,
      overflow: "hidden" as const,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : "#000000",
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.15,
      shadowRadius: 2,
      elevation: 2,
    },
    cardPCBorder: {
      borderRadius: 14,
      padding: 14,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : "#000000",
      marginBottom: 6,
      overflow: "hidden" as const,
    },
    cardInactive: { backgroundColor: c.surfaceAlt, opacity: 0.6 },
    cardRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    cardTitle: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
      marginBottom: 2,
    },
    badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
    badgeText: { fontSize: 11, fontWeight: "600" },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    infoText: { fontSize: 13, color: textMuted },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: 60,
    },
    emptyText: { fontSize: 16, color: textMuted, marginTop: 12 },
    modalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    modalContent: {
      backgroundColor: c.surface,
      borderRadius: 12,
      width: "85%",
      maxWidth: 340,
      paddingHorizontal: 24,
      paddingTop: 48,
      paddingBottom: 36,
    },
    modalTitle: {
      fontSize: 24,
      fontWeight: "bold",
      color: textPrimary,
      marginBottom: 16,
      textAlign: "center",
    },
    modalMessage: {
      fontSize: 18,
      color: textSecondary,
      marginBottom: 32,
      lineHeight: 26,
      textAlign: "center",
    },
    modalButtons: { flexDirection: "row", gap: 12, marginTop: 8 },
    modalButton: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      alignItems: "center",
    },
    modalButtonCancel: { backgroundColor: c.surfaceAlt },
    modalButtonCancelText: { fontSize: 16, fontWeight: "600", color: textSecondary },
    modalButtonConfirm: { backgroundColor: colors.primary },
    modalButtonConfirmText: { fontSize: 16, fontWeight: "600", color: c.textOnPrimary },
    toast: {
      position: "absolute",
      top: 1,
      alignSelf: "center",
      backgroundColor: c.success,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      elevation: 8,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      zIndex: 9999,
    },
    toastText: { color: c.textOnPrimary, fontSize: 15, fontWeight: "600" },
    paginationRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      marginTop: 4,
    },
    pageBtn: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 4,
      paddingVertical: 10,
      paddingHorizontal: 26,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : "#000000",
    },
    pageBtnDisabled: {
      borderColor: isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)",
    },
    pageBtnText: {
      fontSize: 13,
      fontWeight: "600" as const,
      color: isDark ? "#FFFFFF" : "#000000",
    },
    pageBtnTextDisabled: {
      color: isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)",
    },
    pageInfo: {
      fontSize: 13,
      fontWeight: "500" as const,
      color: isDark ? "#FFFFFF" : "#000000",
    },
    filtrosBtnCompacto: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? colors.textMuted : colors.border,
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
    filtrosModalLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: textMuted,
      textTransform: "uppercase" as const,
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
      alignItems: "center" as const,
    },
    filtrosLimpiarText: { fontSize: 16, fontWeight: "600", color: textMuted },
    filtroTipoBtn: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: actionText,
      backgroundColor: c.surfaceAlt,
    },
    filtroTipoBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    filtroTipoBtnText: { fontSize: 14, fontWeight: "600", color: actionText },
    filtroTipoBtnTextActive: { color: c.textOnPrimary },
    tabsContainerPC: { flexDirection: "column" },
    tabsInner: { flex: 1, flexDirection: "row" },
    tabsInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    searchContainerRowPC: {
      flexDirection: "column",
      marginHorizontal: 0,
      marginTop: 0,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    searchContainerRowInner: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    searchContainerRowInnerPC: {
      maxWidth: 1000,
      alignSelf: "center",
      width: "100%",
      paddingHorizontal: 24,
      paddingVertical: 12,
    },
    pcGrid: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      justifyContent: "space-between" as const,
      gap: 10,
    },
    pcGridItem: { width: "48%", marginBottom: 0 },
    listContentPC: {
      padding: 16,
      maxWidth: 1000,
      alignSelf: "center" as const,
      width: "100%",
    },
    paginationContainer: {
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.divider,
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
    filtrosModalCard: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      width: "100%",
      maxWidth: 700,
      alignSelf: "center",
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
      borderBottomColor: c.divider,
      marginBottom: 16,
    },
    filtrosModalTitle: { fontSize: 22, fontWeight: "700", color: textPrimary },
    opcionesDropdown: {
      position: "absolute",
      backgroundColor: c.surface,
      borderRadius: 8,
      minWidth: 160,
      paddingVertical: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
      borderWidth: isDark ? 1 : 0,
      borderColor: c.border,
    },
    opcionesDropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 12,
    },
    opcionesDropdownText: {
      fontSize: 15,
      fontWeight: "500",
      color: textPrimary,
    },
  });
};

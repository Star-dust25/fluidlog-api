import React, { useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
  Platform,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TotalGeneralIcon } from "@/components/ui/custom-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useNuevaVentaRoute } from "@/hooks/use-nueva-venta-route";
import FechaPersonalizadaModal from "@/components/modals/FechaPersonalizadaModal";
import { router, useFocusEffect } from "expo-router";
import ResponsiveWrapper from "@/components/ui/ResponsiveWrapper";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

type TipoVenta = "CONTADO" | "CREDITO";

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

interface Venta {
  id: number;
  fechaVenta: string;
  total: number;
  tipoVenta: TipoVenta;
  usuarioId: number;
  usuarioNombre: string;
  clienteId: number;
  clienteNombre: string;
  detalles: DetalleVenta[];
  estado?: string;
  montoPagado?: number;
  fechaVencimiento?: string;
}

const ventaCuentaEnTotales = (venta: Venta): boolean =>
  venta.tipoVenta !== "CREDITO" || venta.estado === "PAGADO";

const limpiarNombre = (nombre: string): string =>
  nombre
    .split(" ")
    .filter((p) => p.toLowerCase() !== "na")
    .join(" ")
    .trim();

const formatearFechaAmigable = (fechaStr: string): string => {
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
  const [anio, mes, dia] = fechaStr.split("-").map(Number);
  return `${dia} de ${meses[mes - 1]}, ${anio}`;
};

export default function VentasScreen() {
  const { width, height } = useWindowDimensions();
  const esPC = width > 768;
  const nuevaVentaRoute = useNuevaVentaRoute();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const highlightColor = isDark ? colors.textOnPrimary : colors.primary;
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fechaModalVisible, setFechaModalVisible] = useState(false);
  const [filtroActivo, setFiltroActivo] = useState<
    "total" | "hoy" | "ayer" | "personalizado"
  >("total");
  const [fechaPersonalizada, setFechaPersonalizada] = useState<{
    inicio?: string;
    fin?: string;
  }>({});
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"TODAS" | TipoVenta>("TODAS");
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState(false);
  const [ventaSeleccionada, setVentaSeleccionada] = useState<Venta | null>(
    null,
  );
  const [detalleModalVisible, setDetalleModalVisible] = useState(false);
  const [isMarcandoPagado, setIsMarcandoPagado] = useState(false);
  const [confirmPagoVisible, setConfirmPagoVisible] = useState(false);
  const [ventaPendientePago, setVentaPendientePago] = useState<Venta | null>(
    null,
  );
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);
  const [ventaPendienteEliminar, setVentaPendienteEliminar] =
    useState<Venta | null>(null);
  const [isEliminandoVenta, setIsEliminandoVenta] = useState(false);
  const [resultModal, setResultModal] = useState<{
    visible: boolean;
    tipo: "success" | "error";
    mensaje: string;
  }>({
    visible: false,
    tipo: "success",
    mensaje: "",
  });
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef(false);
  const isActiveRef = useRef(true);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;
  const [menuVentaVisible, setMenuVentaVisible] = useState(false);
  const [menuVentaPos, setMenuVentaPos] = useState({ x: 0, y: 0 });
  const [menuVentaItem, setMenuVentaItem] = useState<Venta | null>(null);

  useFocusEffect(
    useCallback(() => {
      isActiveRef.current = true;
      fetchVentas(hasLoadedRef.current);
      return () => {
        isActiveRef.current = false;
      };
    }, []),
  );

  const obtenerFechaLocal = () => {
    return new Date(
      new Date().toLocaleString("en-US", { timeZone: "America/Lima" }),
    );
  };

  const fetchVentas = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const [contado, creditoRaw] = await Promise.all([
        apiClient<Venta[]>(API_ENDPOINTS.VENTAS),
        apiClient<any[]>(API_ENDPOINTS.VENTAS_CREDITO),
      ]);

      const credito: Venta[] = creditoRaw.map((c) => ({
        id: c.id,
        fechaVenta: c.fechaVenta,
        total: c.montoTotal,
        tipoVenta: "CREDITO" as const,
        usuarioId: c.usuarioRegistroId,
        usuarioNombre: c.usuarioRegistroNombre,
        clienteId: c.clienteCreditoId,
        clienteNombre: c.clienteCreditoNombre,
        detalles: c.detalles ?? [],
        estado: c.estado,
        montoPagado: c.montoPagado,
        fechaVencimiento: c.fechaVencimiento,
      }));

      const all = [...contado, ...credito].sort((a, b) => {
        const fa = a.fechaVenta ? new Date(a.fechaVenta).getTime() : 0;
        const fb = b.fechaVenta ? new Date(b.fechaVenta).getTime() : 0;
        return fb - fa;
      });

      if (!isActiveRef.current) return;
      setVentas(all);
      hasLoadedRef.current = true;
    } catch {
      // silencioso
    } finally {
      if (isActiveRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const aplicarFiltro = (
    tipo: "total" | "hoy" | "ayer" | "personalizado",
    fechaInicio?: string,
    fechaFin?: string,
  ) => {
    setFiltroActivo(tipo);
    if (tipo === "personalizado" && fechaInicio && fechaFin) {
      setFechaPersonalizada({ inicio: fechaInicio, fin: fechaFin });
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchVentas();
  };

  const verDetalleVenta = (venta: Venta) => {
    setVentaSeleccionada(venta);
    setDetalleModalVisible(true);
  };

  const confirmarPago = (venta: Venta) => {
    setVentaPendientePago(venta);
    setConfirmPagoVisible(true);
  };

  const handleConfirmarPago = () => {
    if (!ventaPendientePago) return;
    setConfirmPagoVisible(false);
    ejecutarPago(ventaPendientePago.id);
    setVentaPendientePago(null);
  };

  const handleCancelarPago = () => {
    setConfirmPagoVisible(false);
    setVentaPendientePago(null);
  };

  const ejecutarPago = async (ventaId: number) => {
    setIsMarcandoPagado(true);
    try {
      await apiClient(
        `${API_ENDPOINTS.VENTAS_CREDITO}/${ventaId}/marcar-pagado`,
        { method: "PATCH" },
      );
      setVentas((prev) =>
        prev.map((v) =>
          v.id === ventaId && v.tipoVenta === "CREDITO"
            ? { ...v, estado: "PAGADO", montoPagado: v.total }
            : v,
        ),
      );
      setVentaSeleccionada((prev) =>
        prev ? { ...prev, estado: "PAGADO", montoPagado: prev.total } : prev,
      );
      setResultModal({
        visible: true,
        tipo: "success",
        mensaje: "Crédito marcado como pagado correctamente.",
      });
      resultTimerRef.current = setTimeout(() => {
        setResultModal((r) => ({ ...r, visible: false }));
        setDetalleModalVisible(false);
      }, 2000);
    } catch (error: any) {
      setResultModal({
        visible: true,
        tipo: "error",
        mensaje: error.message || "No se pudo actualizar el crédito.",
      });
    } finally {
      setIsMarcandoPagado(false);
    }
  };

  const confirmarEliminarVenta = (venta: Venta) => {
    setVentaPendienteEliminar(venta);
    setDetalleModalVisible(false);
    setConfirmDeleteVisible(true);
  };

  const cancelarEliminacionVenta = () => {
    if (isEliminandoVenta) return;
    setConfirmDeleteVisible(false);
    setVentaPendienteEliminar(null);
  };

  const ejecutarEliminacionVenta = async () => {
    if (!ventaPendienteEliminar) return;

    setIsEliminandoVenta(true);
    const ventaAEliminar = ventaPendienteEliminar;

    try {
      const endpoint =
        ventaAEliminar.tipoVenta === "CREDITO"
          ? `${API_ENDPOINTS.VENTAS_CREDITO}/${ventaAEliminar.id}`
          : `${API_ENDPOINTS.VENTAS}/${ventaAEliminar.id}`;

      await apiClient(endpoint, { method: "DELETE" });

      setVentas((prev) =>
        prev.filter(
          (v) =>
            !(
              v.id === ventaAEliminar.id &&
              v.tipoVenta === ventaAEliminar.tipoVenta
            ),
        ),
      );
      setVentaSeleccionada((prev) =>
        prev &&
          prev.id === ventaAEliminar.id &&
          prev.tipoVenta === ventaAEliminar.tipoVenta
          ? null
          : prev,
      );

      setConfirmDeleteVisible(false);
      setVentaPendienteEliminar(null);

      if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
      setResultModal({
        visible: true,
        tipo: "success",
        mensaje:
          ventaAEliminar.tipoVenta === "CREDITO"
            ? "Venta a crédito eliminada correctamente."
            : "Venta eliminada correctamente.",
      });
      resultTimerRef.current = setTimeout(() => {
        setResultModal((r) => ({ ...r, visible: false }));
      }, 2000);
    } catch (error: any) {
      setResultModal({
        visible: true,
        tipo: "error",
        mensaje: error.message || "No se pudo eliminar la venta.",
      });
    } finally {
      setIsEliminandoVenta(false);
    }
  };

  const ventasFiltradas = useMemo(() => {
    const fechaLocal = obtenerFechaLocal();
    return ventas.filter((v) => {
      const matchCliente = v.clienteNombre
        .toLowerCase()
        .includes(busqueda.toLowerCase().trim());
      const matchTipo = filtroTipo === "TODAS" || v.tipoVenta === filtroTipo;
      let matchFecha = true;
      if (filtroActivo !== "total" && v.fechaVenta) {
        const fechaVenta = new Date(
          new Date(v.fechaVenta).toLocaleString("en-US", {
            timeZone: "America/Lima",
          }),
        );
        if (filtroActivo === "hoy") {
          const hoy = new Date(
            fechaLocal.getFullYear(),
            fechaLocal.getMonth(),
            fechaLocal.getDate(),
          );
          const manana = new Date(hoy);
          manana.setDate(hoy.getDate() + 1);
          matchFecha = fechaVenta >= hoy && fechaVenta < manana;
        } else if (filtroActivo === "ayer") {
          const ayer = new Date(
            fechaLocal.getFullYear(),
            fechaLocal.getMonth(),
            fechaLocal.getDate() - 1,
          );
          const hoy = new Date(
            fechaLocal.getFullYear(),
            fechaLocal.getMonth(),
            fechaLocal.getDate(),
          );
          matchFecha = fechaVenta >= ayer && fechaVenta < hoy;
        } else if (
          filtroActivo === "personalizado" &&
          fechaPersonalizada.inicio &&
          fechaPersonalizada.fin
        ) {
          const inicio = new Date(fechaPersonalizada.inicio + "T00:00:00");
          const fin = new Date(fechaPersonalizada.fin + "T23:59:59");
          matchFecha = fechaVenta >= inicio && fechaVenta <= fin;
        }
      }
      return matchCliente && matchTipo && matchFecha;
    });
  }, [ventas, busqueda, filtroTipo, filtroActivo, fechaPersonalizada]);

  const totalFiltrado = useMemo(
    () =>
      ventasFiltradas.reduce(
        (sum, v) => (ventaCuentaEnTotales(v) ? sum + v.total : sum),
        0,
      ),
    [ventasFiltradas],
  );

  const totalPages = Math.ceil(ventasFiltradas.length / PAGE_SIZE);
  const ventasPaginadas = useMemo(
    () =>
      ventasFiltradas.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [ventasFiltradas, currentPage],
  );

  // Reset página al cambiar filtros
  React.useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroTipo, filtroActivo, fechaPersonalizada]);

  React.useEffect(() => {
    if (totalPages === 0 && currentPage !== 1) {
      setCurrentPage(1);
      return;
    }
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  if (loading && ventas.length === 0 && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchFiltrosRow}>
        <View
          style={[
            styles.searchFiltrosInner,
            esPC && styles.searchFiltrosInnerPC,
          ]}
        >
          <View style={styles.searchFieldBox}>
            <Ionicons
              name="search-outline"
              size={18}
              color={colors.tabInactive}
              style={styles.searchIcon}
            />
            <TextInput
              style={[
                styles.searchInput,
                Platform.OS === "web" && ({ outlineStyle: "none" } as any),
              ]}
              placeholder="Buscar por cliente"
              placeholderTextColor={colors.tabInactive}
              value={busqueda}
              onChangeText={setBusqueda}
            />
            {busqueda.length > 0 && (
              <TouchableOpacity onPress={() => setBusqueda("")}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.tabInactive}
                />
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
            {(filtroActivo !== "total" || filtroTipo !== "TODAS") && (
              <View style={styles.filtrosBadge} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push(nuevaVentaRoute)}
          >
            <Ionicons
              name="add"
              size={24}
              color={isDark ? "#000000" : colors.textOnPrimary}
            />
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.divider} />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
      >
        <ResponsiveWrapper maxWidth={1000}>
          <View style={styles.totalGeneralContainer}>
            <View style={styles.totalGeneralContent}>
              <TotalGeneralIcon size={22} color={highlightColor} />
              <Text
                style={[styles.totalGeneralLabel, esPC && { fontSize: 16 }]}
              >
                TOTAL
                {ventasFiltradas.length !== ventas.length
                  ? " FILTRADO"
                  : " GENERAL"}{" "}
                CONTABILIZADO
              </Text>
            </View>
            <Text style={[styles.totalGeneralValor, esPC && { fontSize: 32 }]}>
              S/ {totalFiltrado.toFixed(2)}
            </Text>
          </View>

          <View style={styles.listaContainer}>
            {loading ? (
              <View style={styles.loadingInlineContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : ventasFiltradas.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons
                  name="document-text-outline"
                  size={48}
                  color={colors.tabInactive}
                />
                <Text style={styles.emptyText}>No hay ventas para mostrar</Text>
              </View>
            ) : (
              <View
                style={[styles.listaVentas, esPC && styles.listaVentasGrid]}
              >
                {ventasPaginadas.map((venta) => {
                  const fecha = new Date(venta.fechaVenta);
                  const fechaStr = fecha.toLocaleDateString("es-PE", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  });
                  const horaStr = fecha.toLocaleTimeString("es-PE", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const esContado = venta.tipoVenta === "CONTADO";
                  return (
                    <View
                      key={`${venta.tipoVenta}-${venta.id}`}
                      style={[styles.ventaCard, esPC && styles.ventaCardPC]}
                    >
                      <View style={styles.cardTop}>
                        <Text
                          style={[styles.cardCliente, esPC && { fontSize: 18 }]}
                          numberOfLines={1}
                        >
                          {limpiarNombre(venta.clienteNombre)}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text
                            style={[styles.cardFecha, esPC && { fontSize: 13 }]}
                          >
                            {fechaStr}, {horaStr}
                          </Text>
                          <TouchableOpacity
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            onPress={(e) => {
                              const target = e.currentTarget ?? e.target;
                              if (target && typeof (target as any).measure === "function") {
                                (target as any).measure((_x: number, _y: number, _w: number, h: number, px: number, py: number) => {
                                  setMenuVentaPos({ x: px, y: py + h + 4 });
                                  setMenuVentaItem(venta);
                                  setMenuVentaVisible(true);
                                });
                              } else {
                                setMenuVentaItem(venta);
                                setMenuVentaVisible(true);
                              }
                            }}
                          >
                            <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={styles.cardMiddle}>
                        <View style={styles.cardBadges}>
                          <View
                            style={[
                              styles.badge,
                              esContado
                                ? styles.badgeContado
                                : styles.badgeCredito,
                            ]}
                          >
                            <Text
                              style={[
                                styles.badgeText,
                                esPC && { fontSize: 13 },
                              ]}
                            >
                              {esContado ? "Contado" : "Crédito"}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[styles.cardTotal, esPC && { fontSize: 22 }]}
                        >
                          S/ {venta.total.toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ResponsiveWrapper>

        {totalPages > 1 && (
          <View style={styles.paginationContainer}>
            <View
              style={[styles.paginationInner, esPC && styles.paginationInnerPC]}
            >
              <TouchableOpacity
                disabled={currentPage === 1}
                onPress={() => setCurrentPage((p) => p - 1)}
                style={[
                  styles.pageBtn,
                  currentPage === 1 && styles.pageBtnDisabled,
                ]}
              >
                <Ionicons
                  name="chevron-back"
                  size={16}
                  color={
                    currentPage === 1
                      ? colors.borderStrong
                      : isDark
                        ? colors.textOnPrimary
                        : colors.primary
                  }
                />
                <Text
                  style={[
                    styles.pageBtnText,
                    currentPage === 1 && styles.pageBtnTextDisabled,
                  ]}
                >
                  Anterior
                </Text>
              </TouchableOpacity>
              <Text style={styles.pageInfo}>
                Página {currentPage} de {totalPages}
              </Text>
              <TouchableOpacity
                disabled={currentPage === totalPages}
                onPress={() => setCurrentPage((p) => p + 1)}
                style={[
                  styles.pageBtn,
                  currentPage === totalPages && styles.pageBtnDisabled,
                ]}
              >
                <Text
                  style={[
                    styles.pageBtnText,
                    currentPage === totalPages && styles.pageBtnTextDisabled,
                  ]}
                >
                  Siguiente
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={
                    currentPage === totalPages
                      ? colors.borderStrong
                      : isDark
                        ? colors.textOnPrimary
                        : colors.primary
                  }
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      <FechaPersonalizadaModal
        visible={fechaModalVisible}
        onClose={() => {
          setFechaModalVisible(false);
          setModalFiltrosVisible(true);
        }}
        onAplicar={(fechaInicio, fechaFin) => {
          aplicarFiltro("personalizado", fechaInicio, fechaFin);
          setFechaModalVisible(false);
          setModalFiltrosVisible(true);
        }}
      />

      {/* Menú Contextual Venta */}
      <Modal
        visible={menuVentaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVentaVisible(false)}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={() => setMenuVentaVisible(false)}
        >
          <Pressable
            style={[styles.ventaMenuDropdown, {
              top: Math.min(menuVentaPos.y, height - 140),
              left: Math.min(menuVentaPos.x - 140, width - 180),
            }]}
            onPress={() => {}}
          >
            <TouchableOpacity
              style={styles.ventaMenuDropdownItem}
              onPress={() => {
                setMenuVentaVisible(false);
                if (menuVentaItem) setTimeout(() => verDetalleVenta(menuVentaItem), 100);
              }}
            >
              <Ionicons name="eye-outline" size={20} color={colors.text} />
              <Text style={styles.ventaMenuDropdownText}>Ver Detalle</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ventaMenuDropdownItem}
              onPress={() => {
                setMenuVentaVisible(false);
                if (menuVentaItem) setTimeout(() => confirmarEliminarVenta(menuVentaItem), 100);
              }}
            >
              <Ionicons name="trash-outline" size={20} color={colors.error} />
              <Text style={[styles.ventaMenuDropdownText, { color: colors.error }]}>Eliminar</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Detalle Venta */}
      <Modal
        visible={detalleModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetalleModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setDetalleModalVisible(false)}
        >
          <Pressable onPress={() => { }} style={styles.detalleModalContainer}>
            <View style={styles.detalleHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.detalleClienteNombre} numberOfLines={1}>
                  {ventaSeleccionada
                    ? limpiarNombre(ventaSeleccionada.clienteNombre)
                    : ""}
                </Text>
                <Text style={styles.detalleMetaText}>
                  {ventaSeleccionada
                    ? new Date(ventaSeleccionada.fechaVenta).toLocaleString(
                      "es-PE",
                      {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )
                    : ""}
                </Text>
                {ventaSeleccionada?.usuarioNombre ? (
                  <Text style={styles.detalleMetaText}>
                    Vendedor: {ventaSeleccionada.usuarioNombre}
                  </Text>
                ) : null}
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                {ventaSeleccionada && (
                  <View
                    style={[
                      styles.detalleTipoBadge,
                      ventaSeleccionada.tipoVenta === "CONTADO"
                        ? styles.detalleTipoBadgeContado
                        : styles.detalleTipoBadgeCredito,
                    ]}
                  >
                    <Text
                      style={[
                        styles.detalleTipoBadgeText,
                        ventaSeleccionada.tipoVenta === "CONTADO"
                          ? styles.detalleTipoBadgeTextContado
                          : styles.detalleTipoBadgeTextCredito,
                      ]}
                    >
                      {ventaSeleccionada.tipoVenta === "CONTADO"
                        ? "Contado"
                        : "Crédito"}
                    </Text>
                  </View>
                )}
                <TouchableOpacity onPress={() => setDetalleModalVisible(false)}>
                  <Ionicons name="close" size={26} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {ventaSeleccionada && (
              <ScrollView
                style={styles.detalleScrollView}
                contentContainerStyle={styles.detalleScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.detalleSeccionLabel}>PRODUCTOS</Text>
                {ventaSeleccionada.detalles.map((detalle, index) => {
                  const precioEnvaseUnit = detalle.precioEnvaseAplicado ?? 0;
                  const envaseGratis =
                    detalle.canje === true || precioEnvaseUnit === 0;
                  const costoGas = detalle.precioUnitario * detalle.cantidad;
                  const costoEnvase = envaseGratis
                    ? 0
                    : precioEnvaseUnit * detalle.cantidad;
                  return (
                    <View key={detalle.id} style={styles.ticketItem}>
                      <Text style={styles.ticketProductoNombre}>
                        {detalle.productoNombre}
                      </Text>
                      <View style={styles.ticketPrecioRow}>
                        <Text style={styles.ticketQtyPrecio}>
                          {detalle.cantidad} × S/{" "}
                          {detalle.precioUnitario.toFixed(2)}
                        </Text>
                        <Text style={styles.ticketSubtotal}>
                          S/ {costoGas.toFixed(2)}
                        </Text>
                      </View>
                      {!envaseGratis && costoEnvase > 0 && (
                        <View style={styles.ticketPrecioRow}>
                          <Text
                            style={[
                              styles.ticketQtyPrecio,
                              { color: colors.warning },
                            ]}
                          >
                            Sin envase (+S/ {precioEnvaseUnit.toFixed(2)} ×{" "}
                            {detalle.cantidad})
                          </Text>
                          <Text
                            style={[
                              styles.ticketSubtotal,
                              { color: colors.warning },
                            ]}
                          >
                            +S/ {costoEnvase.toFixed(2)}
                          </Text>
                        </View>
                      )}
                      {detalle.canje ? (
                        <View style={styles.envaseEntregadoRow}>
                          <Ionicons
                            name="checkmark-circle"
                            size={14}
                            color={colors.success}
                          />
                          <Text style={styles.envaseEntregadoText}>
                            Envase entregado
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.envaseNoRow}>
                          <Ionicons
                            name="alert-circle"
                            size={14}
                            color={colors.warning}
                          />
                          <Text style={styles.envaseNoText}>Sin envase</Text>
                        </View>
                      )}
                      {index < ventaSeleccionada.detalles.length - 1 && (
                        <View style={styles.ticketItemSeparator} />
                      )}
                    </View>
                  );
                })}
                {ventaSeleccionada.tipoVenta === "CREDITO" &&
                  ventaSeleccionada.fechaVencimiento && (
                    <View style={styles.vencimientoRow}>
                      <Ionicons
                        name="calendar-outline"
                        size={14}
                        color={
                          ventaSeleccionada.estado === "PAGADO"
                            ? colors.success
                            : colors.error
                        }
                      />
                      <Text
                        style={[
                          styles.vencimientoText,
                          ventaSeleccionada.estado === "PAGADO"
                            ? styles.vencimientoPagado
                            : styles.vencimientoVencido,
                        ]}
                      >
                        Vence:{" "}
                        {formatearFechaAmigable(
                          ventaSeleccionada.fechaVencimiento,
                        )}
                      </Text>
                    </View>
                  )}
              </ScrollView>
            )}

            {ventaSeleccionada && (
              <View style={styles.ticketTotalStickyFooter}>
                <View style={styles.ticketTotalRow}>
                  <Text style={styles.ticketTotalLabel}>TOTAL</Text>
                  <Text style={styles.ticketTotalValor}>
                    S/ {ventaSeleccionada.total.toFixed(2)}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.detalleFooter}>
              {ventaSeleccionada?.tipoVenta === "CREDITO" &&
                (ventaSeleccionada.estado === "PENDIENTE" ? (
                  <TouchableOpacity
                    style={[
                      styles.detallePagarBtn,
                      isMarcandoPagado && { opacity: 0.7 },
                    ]}
                    onPress={() => confirmarPago(ventaSeleccionada)}
                    disabled={isMarcandoPagado}
                    activeOpacity={0.8}
                  >
                    {isMarcandoPagado ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.textOnPrimary}
                      />
                    ) : (
                      <Text style={styles.detallePagarText}>
                        Marcar como Pagado
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : ventaSeleccionada.estado === "PAGADO" ? (
                  <View style={styles.pagadoBadge}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color={colors.success}
                    />
                    <Text style={styles.pagadoBadgeText}>Pago Completado</Text>
                  </View>
                ) : null)}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Resultado */}
      <Modal
        visible={resultModal.visible}
        transparent
        animationType="none"
        onRequestClose={() => {
          if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
          if (resultModal.tipo === "success") setDetalleModalVisible(false);
          setResultModal((r) => ({ ...r, visible: false }));
        }}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmContainer}>

            <Text style={styles.confirmTitle}>
              {resultModal.tipo === "success" ? "¡Listo!" : "Ocurrió un error"}
            </Text>
            <Text style={styles.confirmMessage}>{resultModal.mensaje}</Text>
            <TouchableOpacity
              style={[
                styles.confirmOkBtn,
                { flex: 0, width: "100%", justifyContent: "center" },
                resultModal.tipo === "error" && {
                  backgroundColor: colors.error,
                },
                esPC && { paddingVertical: 24 },
              ]}
              onPress={() => {
                if (resultTimerRef.current)
                  clearTimeout(resultTimerRef.current);
                if (resultModal.tipo === "success")
                  setDetalleModalVisible(false);
                setResultModal((r) => ({ ...r, visible: false }));
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmOkText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal Confirmar Pago */}
      <Modal
        visible={confirmPagoVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCancelarPago}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmContainer}>

            <Text style={styles.confirmTitle}>¿Estás seguro?</Text>
            <Text style={styles.confirmMessage}>
              Confirma que el cliente ha cancelado la totalidad de esta deuda.
            </Text>
            <View style={styles.confirmBtnRow}>
              <TouchableOpacity
                style={styles.confirmCancelBtn}
                onPress={handleCancelarPago}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmOkBtn}
                onPress={handleConfirmarPago}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmOkText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Confirmar Eliminación */}
      <Modal
        visible={confirmDeleteVisible}
        transparent
        animationType="fade"
        onRequestClose={cancelarEliminacionVenta}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmContainer}>

            <Text style={styles.confirmTitle}>¿Eliminar venta?</Text>
            <Text style={styles.confirmMessage}>
              Esta acción no se puede deshacer. ¿Deseas eliminar la venta
              seleccionada?
            </Text>
            <View style={styles.confirmBtnRow}>
              <TouchableOpacity
                style={styles.confirmCancelBtn}
                onPress={cancelarEliminacionVenta}
                disabled={isEliminandoVenta}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmOkBtn,
                  { backgroundColor: colors.error },
                  isEliminandoVenta && { opacity: 0.7 },
                ]}
                onPress={ejecutarEliminacionVenta}
                disabled={isEliminandoVenta}
                activeOpacity={0.8}
              >
                {isEliminandoVenta ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.textOnPrimary}
                  />
                ) : (
                  <Text style={styles.confirmOkText}>Eliminar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Filtros */}
      <Modal
        visible={modalFiltrosVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFiltrosVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalFiltrosVisible(false)}
        >
          <Pressable onPress={() => { }} style={styles.filtrosModalCard}>
            <View style={styles.filtrosModalHeader}>
              <Text style={styles.filtrosModalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setModalFiltrosVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.filtrosModalLabel}>Período</Text>
            <View style={styles.filtrosChipsGroup}>
              {[
                { value: "total" as const, label: "Total" },
                { value: "hoy" as const, label: "Hoy" },
                { value: "ayer" as const, label: "Ayer" },
                { value: "personalizado" as const, label: "Personalizado" },
              ].map(({ value, label }) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.chip,
                    filtroActivo === value && styles.chipActive,
                  ]}
                  onPress={() => {
                    if (value === "personalizado") {
                      setModalFiltrosVisible(false);
                      setFechaModalVisible(true);
                    } else {
                      aplicarFiltro(value);
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      filtroActivo === value && styles.chipTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.filtrosModalLabel}>Tipo de Venta</Text>
            <View style={styles.filtrosChipsGroup}>
              {(["TODAS", "CONTADO", "CREDITO"] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.chip, filtroTipo === t && styles.chipActive]}
                  onPress={() => setFiltroTipo(t)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      filtroTipo === t && styles.chipTextActive,
                    ]}
                  >
                    {t === "TODAS"
                      ? "Todas"
                      : t === "CONTADO"
                        ? "Contado"
                        : "Crédito"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.filtrosLimpiarBtn}
              onPress={() => {
                aplicarFiltro("total");
                setFiltroTipo("TODAS");
                setModalFiltrosVisible(false);
              }}
            >
              <Text style={styles.filtrosLimpiarText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (c: ThemePalette, isDark: boolean) => {
  const textPrimary = isDark ? c.textOnPrimary : c.text;
  const textSecondary = isDark ? c.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? c.textOnPrimary : c.textMuted;
  const actionText = isDark ? c.textOnPrimary : c.primary;
  const warningText = isDark ? c.textOnPrimary : c.warning;
  const successText = isDark ? c.textOnPrimary : c.success;
  const highlightColor = isDark ? c.textOnPrimary : c.primary;
  const addButtonBg = isDark ? "#FFFFFF" : c.primary;

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scrollView: { flex: 1 },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: c.background,
    },
    addButton: {
      backgroundColor: addButtonBg,
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
      flexShrink: 0,
      borderWidth: isDark ? 1 : 0,
      borderColor: c.border,
    },
    searchIcon: { marginRight: 2 },
    searchInput: { flex: 1, fontSize: 14, color: textPrimary, padding: 0 },
    searchFiltrosRow: { backgroundColor: c.surface },
    searchFiltrosInner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    searchFiltrosInnerPC: {
      maxWidth: 1000,
      alignSelf: "center",
      width: "100%",
    },
    searchFieldBox: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: c.border,
      gap: 8,
    },
    filtrosBtnCompacto: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: actionText,
      backgroundColor: c.surface,
      position: "relative",
    },
    filtrosBtnCompactoText: {
      fontSize: 13,
      fontWeight: "600",
      color: actionText,
    },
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
    filtrosLimpiarText: {
      fontSize: 16,
      fontWeight: "600",
      color: textMuted,
    },
    chip: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 16,
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: actionText,
    },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { fontSize: 14, fontWeight: "600", color: actionText },
    chipTextActive: { color: c.textOnPrimary },
    totalGeneralContainer: {
      backgroundColor: c.surface,
      marginHorizontal: 16,
      marginTop: 14,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderWidth: 2,
      borderColor: highlightColor,
    },
    totalGeneralContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    totalGeneralLabel: {
      fontSize: 13,
      fontWeight: "bold",
      color: highlightColor,
      letterSpacing: 0.5,
    },
    totalGeneralValor: {
      fontSize: 22,
      fontWeight: "bold",
      color: highlightColor,
    },
    listaContainer: {
      paddingHorizontal: 16,
      marginTop: 14,
      paddingBottom: 32,
      gap: 10,
    },
    loadingInlineContainer: { paddingVertical: 48, alignItems: "center" },
    emptyContainer: {
      paddingVertical: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyText: { marginTop: 12, fontSize: 15, color: textMuted },
    ventaCard: {
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 14,
      marginBottom: 2,
      borderWidth: 1,
      borderColor: c.borderStrong,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    ventaCardPC: { width: "48%", marginBottom: 8 },
    listaVentas: { gap: 7 },
    listaVentasGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: 0,
    },
    cardTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    cardCliente: {
      fontSize: 15,
      fontWeight: "700",
      color: textPrimary,
      flex: 1,
      marginRight: 8,
    },
    cardFecha: { fontSize: 12, color: textMuted },
    cardMiddle: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardBadges: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
    badgeContado: {
      backgroundColor: isDark ? c.success : c.roleBadgeBg,
    },
    badgeCredito: { backgroundColor: c.warningBg },
    badgeText: { fontSize: 11, fontWeight: "700", color: textSecondary },
    cardTotal: { fontSize: 18, fontWeight: "bold", color: highlightColor },
    modalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "flex-end",
      margin: 0,
    },
    detalleModalContainer: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      width: "100%",
      maxWidth: 700,
      alignSelf: "center",
      maxHeight: "88%",
      paddingBottom: 36,
      overflow: "hidden",
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 16,
    },
    detalleHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: 10,
    },
    detalleDeleteBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: c.logoutBorder,
      backgroundColor: c.logoutBg,
      alignItems: "center",
      justifyContent: "center",
    },
    detalleTipoBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    detalleTipoBadgeContado: {
      backgroundColor: isDark ? c.success : c.roleBadgeBg,
    },
    detalleTipoBadgeCredito: { backgroundColor: c.warningBg },
    detalleTipoBadgeText: { fontSize: 12, fontWeight: "700" },
    detalleTipoBadgeTextContado: { color: successText },
    detalleTipoBadgeTextCredito: { color: warningText },
    detalleClienteNombre: {
      fontSize: 17,
      fontWeight: "700",
      color: textPrimary,
    },
    detalleMetaText: { fontSize: 12, color: textMuted, marginTop: 2 },
    detalleScrollView: { flexShrink: 1 },
    detalleScrollContent: { padding: 20, paddingBottom: 4 },
    detalleSeccionLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: textMuted,
      letterSpacing: 1.2,
      marginBottom: 12,
    },
    ticketItem: { paddingVertical: 12, gap: 6 },
    ticketProductoNombre: {
      fontSize: 15,
      fontWeight: "700",
      color: textPrimary,
    },
    ticketPrecioRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    ticketQtyPrecio: { fontSize: 13, color: textMuted },
    ticketSubtotal: { fontSize: 16, fontWeight: "700", color: textPrimary },
    envaseEntregadoRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    envaseEntregadoText: {
      fontSize: 12,
      color: successText,
      fontWeight: "600",
    },
    envaseNoRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    envaseNoText: { fontSize: 12, color: warningText, fontWeight: "600" },
    ticketItemSeparator: {
      height: 1,
      backgroundColor: c.divider,
      marginTop: 8,
    },
    ticketTotalStickyFooter: {
      borderTopWidth: 1,
      borderTopColor: c.border,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 4,
      backgroundColor: c.surface,
    },
    ticketTotalRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    ticketTotalLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: textMuted,
      letterSpacing: 1.2,
    },
    ticketTotalValor: { fontSize: 30, fontWeight: "bold", color: textPrimary },
    detalleFooter: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 16,
      paddingBottom: 16,
      paddingTop: 4,
    },
    detallePagarBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: c.success,
      borderRadius: 10,
      paddingVertical: 13,
    },
    detallePagarText: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textOnPrimary,
    },
    vencimientoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: c.divider,
    },
    vencimientoText: { fontSize: 13, fontWeight: "600" },
    vencimientoPagado: { color: successText },
    vencimientoVencido: { color: warningText },
    pagadoBadge: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: isDark ? c.success : c.roleBadgeBg,
      borderRadius: 10,
      paddingVertical: 13,
      paddingHorizontal: 16,
    },
    pagadoBadgeText: {
      color: successText,
      fontSize: 14,
      fontWeight: "700",
    },
    paginationContainer: {
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    paginationInner: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 13,
    },
    paginationInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    pageBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 10,
      paddingHorizontal: 26,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: actionText,
    },
    pageBtnDisabled: { borderColor: c.borderStrong },
    pageBtnText: { fontSize: 13, fontWeight: "600", color: actionText },
    pageBtnTextDisabled: { color: c.borderStrong },
    pageInfo: { fontSize: 13, fontWeight: "500", color: textMuted },
    confirmOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 32,
    },
    confirmContainer: {
      backgroundColor: c.surface,
      borderRadius: 12,
      paddingHorizontal: 24,
      paddingTop: 48,
      paddingBottom: 36,
      width: "85%",
      maxWidth: 340,
      alignItems: "center",
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 10,
    },
    confirmIconRow: { marginBottom: 16 },
    confirmIconBg: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: c.surfaceAlt,
      borderWidth: 2,
      borderColor: c.border,
      justifyContent: "center",
      alignItems: "center",
    },
    confirmTitle: {
      fontSize: 24,
      fontWeight: "700",
      color: textPrimary,
      marginBottom: 16,
      textAlign: "center",
    },
    confirmMessage: {
      fontSize: 18,
      color: textMuted,
      textAlign: "center",
      lineHeight: 26,
      marginBottom: 32,
    },
    confirmBtnRow: { flexDirection: "row", gap: 12, width: "100%" },
    confirmCancelBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceAlt,
    },
    confirmCancelText: {
      fontSize: 16,
      fontWeight: "600",
      color: textSecondary,
    },
    confirmOkBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      backgroundColor: c.success,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    confirmOkText: { fontSize: 16, fontWeight: "700", color: c.textOnPrimary },
    ventaMenuDropdown: {
      position: "absolute",
      backgroundColor: c.surface,
      borderRadius: 12,
      paddingVertical: 4,
      minWidth: 170,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    ventaMenuDropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    ventaMenuDropdownText: {
      fontSize: 15,
      fontWeight: "500",
      color: textPrimary,
    },
    divider: { height: 1, backgroundColor: c.border },
  });
};

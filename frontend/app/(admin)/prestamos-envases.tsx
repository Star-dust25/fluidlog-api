import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Platform,
  TextInput,
  Modal,
  Animated,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useFocusEffect, useRouter } from "expo-router";

type TipoEntidad = "CLIENTE" | "NEGOCIO_VECINO";
type TipoMovimiento = "DAMOS_PRESTADO" | "RECIBIMOS_PRESTADO";
type EstadoPrestamo = "PENDIENTE" | "DEVUELTO";
type FiltroTab = "TODOS" | "PENDIENTES" | "DEVUELTOS";
type FiltroMovimiento = "AMBOS" | "DAMOS_PRESTADO" | "RECIBIMOS_PRESTADO";

interface PrestamoEnvase {
  id: number;
  tipoEntidad: TipoEntidad;
  nombreEntidad: string;
  productoId: number;
  productoNombre: string;
  productoTipo: string;
  cantidad: number;
  tipoMovimiento: TipoMovimiento;
  estado: EstadoPrestamo;
  fechaPrestamo: string;
  fechaDevolucion: string | null;
  observaciones: string | null;
  usuarioRegistroId: number;
  usuarioRegistroNombre: string;
}

export default function PrestamosEnvasesScreen() {
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [allPrestamos, setAllPrestamos] = useState<PrestamoEnvase[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);
  const isActiveRef = useRef(true);
  const [filtroTab, setFiltroTab] = useState<FiltroTab>("TODOS");
  const [filtroMovimiento, setFiltroMovimiento] =
    useState<FiltroMovimiento>("AMBOS");
  const [searchQuery, setSearchQuery] = useState("");
  const [paginaPrestamos, setPaginaPrestamos] = useState(1);
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState(false);

  const [modalConfirmVisible, setModalConfirmVisible] = useState(false);
  const [prestamoParaConfirmar, setPrestamoParaConfirmar] =
    useState<PrestamoEnvase | null>(null);
  const toastTranslateY = useRef(new Animated.Value(-80)).current;
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      isActiveRef.current = true;
      cargarPrestamos(hasLoadedRef.current);
      return () => {
        isActiveRef.current = false;
      };
    }, []),
  );

  const cargarPrestamos = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const data = await apiClient<PrestamoEnvase[]>(
        API_ENDPOINTS.PRESTAMOS_ENVASE,
      );
      if (!isActiveRef.current) return;
      setAllPrestamos(data);
      hasLoadedRef.current = true;
    } catch {
      if (isActiveRef.current)
        Alert.alert("Error", "No se pudo cargar los préstamos de envases");
    } finally {
      if (isActiveRef.current) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await cargarPrestamos();
    setRefreshing(false);
  };

  const showToast = useCallback(
    (msg: string, type: "success" | "error" = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToastMsg(msg);
      setToastType(type);
      setToastVisible(true);
      toastTranslateY.setValue(-80);
      toastOpacity.setValue(1);
      Animated.spring(toastTranslateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 60,
        friction: 8,
      }).start();
      toastTimerRef.current = setTimeout(() => {
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }).start(() => {
          if (isActiveRef.current) setToastVisible(false);
        });
      }, 2500);
    },
    [toastTranslateY, toastOpacity],
  );

  const marcarDevuelto = (prestamo: PrestamoEnvase) => {
    setPrestamoParaConfirmar(prestamo);
    setModalConfirmVisible(true);
  };

  const cerrarModalConfirm = () => {
    setModalConfirmVisible(false);
    setTimeout(() => setPrestamoParaConfirmar(null), 300);
  };

  const ejecutarMarcarDevuelto = async () => {
    if (!prestamoParaConfirmar) return;
    const item = prestamoParaConfirmar;
    cerrarModalConfirm();

    if (item.tipoMovimiento === "RECIBIMOS_PRESTADO") {
      try {
        const prod = await apiClient<{ stockActual: number }>(
          `${API_ENDPOINTS.PRODUCTOS}/${item.productoId}`,
        );
        if (item.cantidad > prod.stockActual) {
          showToast(
            `Stock insuficiente. Tienes ${prod.stockActual} vacíos y necesitas ${item.cantidad} para devolver.`,
            "error",
          );
          return;
        }
      } catch {
        // Fallo silencioso: el backend tiene el mismo constraint
      }
    }

    try {
      await apiClient(`${API_ENDPOINTS.PRESTAMOS_ENVASE}/${item.id}/devolver`, {
        method: "PATCH",
        body: JSON.stringify({
          fechaDevolucion: new Date().toISOString(),
          tipoMovimiento: item.tipoMovimiento,
          productoId: item.productoId,
          cantidad: item.cantidad,
        }),
      });
      await cargarPrestamos();
      showToast(
        `Devolución de ${item.cantidad} ${item.productoNombre} registrada`,
      );
    } catch {
      Alert.alert("Error", "No se pudo marcar la devolución");
    }
  };

  const formatTipoProducto = (tipo: string) => {
    if (tipo === "BIDON_AGUA") return "Bidón de Agua";
    if (tipo === "BALON_GAS") return "Balón de Gas";
    return tipo;
  };

  const prestamosFiltrados = useMemo(() => {
    let base = allPrestamos;
    if (filtroTab === "PENDIENTES")
      base = base.filter((p) => p.estado === "PENDIENTE");
    else if (filtroTab === "DEVUELTOS")
      base = base.filter((p) => p.estado === "DEVUELTO");
    if (filtroMovimiento !== "AMBOS")
      base = base.filter((p) => p.tipoMovimiento === filtroMovimiento);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      base = base.filter((p) => p.nombreEntidad.toLowerCase().includes(q));
    }
    return [...base].sort(
      (a, b) =>
        new Date(b.fechaPrestamo).getTime() -
        new Date(a.fechaPrestamo).getTime(),
    );
  }, [allPrestamos, filtroTab, filtroMovimiento, searchQuery]);

  useEffect(() => {
    setPaginaPrestamos(1);
  }, [allPrestamos, filtroTab, filtroMovimiento, searchQuery]);

  const renderItem = ({ item }: { item: PrestamoEnvase }) => {
    const esDamos = item.tipoMovimiento === "DAMOS_PRESTADO";
    const esPendiente = item.estado === "PENDIENTE";
    const formatFecha = (dateStr: string) => {
      const d = new Date(dateStr);
      const meses = [
        "Ene",
        "Feb",
        "Mar",
        "Abr",
        "May",
        "Jun",
        "Jul",
        "Ago",
        "Sep",
        "Oct",
        "Nov",
        "Dic",
      ];
      return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
    };
    return (
      <View style={styles.card}>
        <View style={styles.cardRow1}>
          <View style={styles.cardTitleGroup}>
            <Text style={styles.cardEyebrow}>
              {item.tipoEntidad === "CLIENTE" ? "CLIENTE" : "NEGOCIO VECINO"}
            </Text>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.nombreEntidad}
            </Text>
          </View>
          <View
            style={[
              styles.estadoBadge,
              esPendiente
                ? styles.estadoBadgePendiente
                : styles.estadoBadgeDevuelto,
            ]}
          >
            <Text
              style={[
                styles.estadoBadgeText,
                esPendiente
                  ? styles.estadoBadgeTextPendiente
                  : styles.estadoBadgeTextDevuelto,
              ]}
            >
              {esPendiente ? "Pendiente" : "Devuelto"}
            </Text>
          </View>
        </View>
        <View style={styles.cardRow2}>
          <Ionicons
            name={esDamos ? "arrow-up-circle" : "arrow-down-circle"}
            size={18}
            color={esDamos ? "#DC2626" : "#059669"}
          />
          <Text style={styles.movText} numberOfLines={2}>
            <Text style={styles.movDestacado}>
              {esDamos ? "Prestamos: " : "Nos prestaron: "}
            </Text>
            <Text style={styles.movDestacado}>
              {item.cantidad} × {item.productoNombre}
            </Text>{" "}
            <Text style={styles.movTipo}>
              ({formatTipoProducto(item.productoTipo)})
            </Text>
          </Text>
        </View>
        <View style={styles.cardRow3}>
          <View style={styles.cardFooterDateRow}>
            <Ionicons name="calendar-outline" size={13} color="#9CA3AF" />
            <Text style={styles.cardFooterDate}>
              {formatFecha(item.fechaPrestamo)}
            </Text>
          </View>
          {esPendiente ? (
            <TouchableOpacity
              style={styles.btnDevolver}
              onPress={() => marcarDevuelto(item)}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={15}
                color="#315762"
              />
              <Text style={styles.btnDevolverText}>Marcar devuelto</Text>
            </TouchableOpacity>
          ) : item.fechaDevolucion ? (
            <Text style={styles.devueltoText}>
              Devuelto el {formatFecha(item.fechaDevolucion)}
            </Text>
          ) : null}
        </View>
      </View>
    );
  };

  const totalPaginas = Math.max(1, Math.ceil(prestamosFiltrados.length / 10));

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <View style={styles.screenHeader}>
        <TouchableOpacity
          onPress={() => router.navigate("/(admin)/productos" as any)}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.screenHeaderTitle}>Préstamos de Envases</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.searchRow}>
        <View style={[styles.searchRowInner, esPC && styles.searchRowInnerPC]}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={18} color="#9CA3AF" />
            <TextInput
              style={[
                styles.searchInput,
                Platform.OS === "web" && ({ outlineStyle: "none" } as any),
              ]}
              placeholder="Buscar por nombre..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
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
            <Ionicons name="options-outline" size={17} color="#315762" />
            <Text style={styles.filtrosBtnCompactoText}>Filtros</Text>
            {(filtroTab !== "TODOS" || filtroMovimiento !== "AMBOS") && (
              <View style={styles.filtrosBadge} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => router.push("/(admin)/nuevo-prestamo" as any)}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {loading && allPrestamos.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#315762" />
        </View>
      ) : (
        <FlatList
          data={prestamosFiltrados.slice(
            (paginaPrestamos - 1) * 10,
            paginaPrestamos * 10,
          )}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#315762"]}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="swap-horizontal-outline"
                  size={52}
                  color="#315762"
                />
              </View>
              <Text style={styles.emptyTitle}>
                {filtroTab === "PENDIENTES"
                  ? "Sin préstamos pendientes"
                  : filtroTab === "DEVUELTOS"
                    ? "Sin préstamos devueltos"
                    : "No hay préstamos registrados"}
              </Text>
              <Text style={styles.emptySubtitle}>
                Toca el botón + para registrar un nuevo préstamo de envases
              </Text>
            </View>
          }
        />
      )}

      {totalPaginas > 1 && (
        <View style={styles.paginationRow}>
          <View
            style={[
              styles.paginationRowInner,
              esPC && styles.paginationRowInnerPC,
            ]}
          >
            <TouchableOpacity
              disabled={paginaPrestamos === 1}
              onPress={() => setPaginaPrestamos((p) => p - 1)}
              style={[
                styles.pageBtn,
                paginaPrestamos === 1 && styles.pageBtnDisabled,
              ]}
            >
              <Ionicons
                name="chevron-back"
                size={16}
                color={paginaPrestamos === 1 ? "#D1D5DB" : "#315762"}
              />
              <Text
                style={[
                  styles.pageBtnText,
                  paginaPrestamos === 1 && styles.pageBtnTextDisabled,
                ]}
              >
                Anterior
              </Text>
            </TouchableOpacity>
            <Text style={styles.pageInfo}>
              Página {paginaPrestamos} de {totalPaginas}
            </Text>
            <TouchableOpacity
              disabled={paginaPrestamos === totalPaginas}
              onPress={() => setPaginaPrestamos((p) => p + 1)}
              style={[
                styles.pageBtn,
                paginaPrestamos === totalPaginas && styles.pageBtnDisabled,
              ]}
            >
              <Text
                style={[
                  styles.pageBtnText,
                  paginaPrestamos === totalPaginas &&
                    styles.pageBtnTextDisabled,
                ]}
              >
                Siguiente
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={paginaPrestamos === totalPaginas ? "#D1D5DB" : "#315762"}
              />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Modal Filtros */}
      <Modal
        visible={modalFiltrosVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalFiltrosVisible(false)}
      >
        <TouchableOpacity
          style={styles.filtrosOverlay}
          activeOpacity={1}
          onPress={() => setModalFiltrosVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={[styles.filtrosCard, esPC && styles.filtrosCardPC]}>
              <View style={styles.filtrosHeader}>
                <Text style={styles.filtrosTitulo}>Filtros</Text>
                <TouchableOpacity onPress={() => setModalFiltrosVisible(false)}>
                  <Ionicons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>
              <Text style={styles.filtrosSectionTitle}>ESTADO</Text>
              <View style={styles.filtrosChipsRow}>
                {(
                  [
                    ["TODOS", "Todos"],
                    ["PENDIENTES", "Pendientes"],
                    ["DEVUELTOS", "Devueltos"],
                  ] as [FiltroTab, string][]
                ).map(([val, label]) => (
                  <TouchableOpacity
                    key={val}
                    style={[
                      styles.filtrosChip,
                      filtroTab === val && styles.filtrosChipActive,
                    ]}
                    onPress={() => setFiltroTab(val)}
                  >
                    <Text
                      style={[
                        styles.filtrosChipText,
                        filtroTab === val && styles.filtrosChipTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.filtrosSectionTitle}>TIPO / DIRECCIÓN</Text>
              <View style={styles.filtrosChipsRow}>
                {(
                  [
                    ["AMBOS", "Ambos"],
                    ["DAMOS_PRESTADO", "Dimos"],
                    ["RECIBIMOS_PRESTADO", "Recibimos"],
                  ] as [FiltroMovimiento, string][]
                ).map(([val, label]) => (
                  <TouchableOpacity
                    key={val}
                    style={[
                      styles.filtrosChip,
                      filtroMovimiento === val && styles.filtrosChipActive,
                    ]}
                    onPress={() => setFiltroMovimiento(val)}
                  >
                    <Text
                      style={[
                        styles.filtrosChipText,
                        filtroMovimiento === val &&
                          styles.filtrosChipTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity
                style={styles.limpiarFiltrosBtn}
                onPress={() => {
                  setFiltroTab("TODOS");
                  setFiltroMovimiento("AMBOS");
                }}
              >
                <Text style={styles.limpiarFiltrosBtnText}>
                  Limpiar filtros
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Modal Confirmar Devolución */}
      <Modal
        visible={modalConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={cerrarModalConfirm}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModalContent}>
            <Ionicons
              name="swap-horizontal-outline"
              size={44}
              color="#315762"
              style={{ alignSelf: "center", marginBottom: 12 }}
            />
            <Text style={styles.confirmModalTitle}>Confirmar devolución</Text>
            <Text
              style={styles.confirmModalMessage}
            >{`¿Registrar la devolución de ${prestamoParaConfirmar?.cantidad} ${prestamoParaConfirmar?.productoNombre} con ${prestamoParaConfirmar?.nombreEntidad}?`}</Text>
            <View style={styles.confirmModalButtons}>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmBtnCancel]}
                onPress={cerrarModalConfirm}
              >
                <Text style={styles.confirmBtnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmBtnConfirm]}
                onPress={ejecutarMarcarDevuelto}
              >
                <Text style={styles.confirmBtnConfirmText}>Devolver</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {toastVisible && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastOverlay,
            {
              top: insets.top + 12,
              transform: [{ translateY: toastTranslateY }],
              opacity: toastOpacity,
            },
          ]}
        >
          <View
            style={[
              styles.toastContent,
              {
                backgroundColor: toastType === "error" ? "#DC2626" : "#059669",
              },
            ]}
          >
            <Ionicons
              name={toastType === "error" ? "warning" : "checkmark-circle"}
              size={22}
              color="#FFFFFF"
            />
            <Text style={styles.toastText}>{toastMsg}</Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F4F6", paddingTop: 40 },
  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: { padding: 4 },
  screenHeaderTitle: { fontSize: 20, fontWeight: "bold", color: "#111827" },
  searchRow: {
    flexDirection: "column" as const,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: "#111827" },
  addBtn: {
    backgroundColor: "#315762",
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  filtrosBtnCompacto: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 5,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#315762",
    backgroundColor: "#FFFFFF",
  },
  filtrosBtnCompactoText: { fontSize: 13, fontWeight: "600", color: "#315762" },
  filtrosBadge: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#EF4444",
    marginLeft: 2,
  },
  filtrosOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end" as const,
  },
  filtrosCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
  },
  filtrosCardPC: { maxWidth: 600, alignSelf: "center" as const, width: "100%" },
  filtrosHeader: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    marginBottom: 20,
  },
  filtrosTitulo: { fontSize: 18, fontWeight: "700", color: "#111827" },
  filtrosSectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9CA3AF",
    letterSpacing: 0.8,
    marginBottom: 10,
    marginTop: 4,
  },
  filtrosChipsRow: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    gap: 8,
    marginBottom: 20,
  },
  filtrosChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filtrosChipActive: { backgroundColor: "#315762", borderColor: "#315762" },
  filtrosChipText: { fontSize: 14, fontWeight: "600", color: "#374151" },
  filtrosChipTextActive: { color: "#FFFFFF" },
  limpiarFiltrosBtn: {
    marginTop: 4,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center" as const,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  limpiarFiltrosBtnText: { fontSize: 14, fontWeight: "600", color: "#6B7280" },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
    maxWidth: 1000,
    alignSelf: "center" as const,
    width: "100%",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    gap: 12,
  },
  emptyIconCircle: {
    backgroundColor: "rgba(49,87,98,0.10)",
    borderRadius: 40,
    padding: 20,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingHorizontal: 32,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    overflow: "hidden",
    padding: 16,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardRow1: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  cardTitleGroup: { flex: 1, gap: 2 },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  cardTitle: { fontSize: 17, fontWeight: "700", color: "#1F2937" },
  estadoBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  estadoBadgePendiente: { backgroundColor: "#FEF3C7" },
  estadoBadgeDevuelto: { backgroundColor: "#D1FAE5" },
  estadoBadgeText: { fontSize: 11, fontWeight: "600" },
  estadoBadgeTextPendiente: { color: "#92400E" },
  estadoBadgeTextDevuelto: { color: "#065F46" },
  cardRow2: { flexDirection: "row", alignItems: "center", gap: 8 },
  movText: { fontSize: 14, color: "#374151", flex: 1 },
  movDestacado: { fontWeight: "700", color: "#111827" },
  movTipo: { color: "#6B7280" },
  cardRow3: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  cardFooterDateRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  cardFooterDate: { fontSize: 12, color: "#9CA3AF" },
  btnDevolver: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1.5,
    borderColor: "#315762",
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  btnDevolverText: { fontSize: 12, fontWeight: "600", color: "#315762" },
  devueltoText: {
    fontSize: 12,
    color: "#6B7280",
    fontStyle: "italic",
    textAlign: "right",
    flexShrink: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  confirmModalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    width: "90%",
    maxWidth: 480,
    padding: 24,
    alignItems: "center" as const,
    gap: 10,
  },
  confirmModalTitle: { fontSize: 18, fontWeight: "700", color: "#111827" },
  confirmModalMessage: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  confirmModalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
    width: "100%",
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  confirmBtnCancel: { backgroundColor: "#E5E7EB" },
  confirmBtnCancelText: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
  confirmBtnConfirm: { backgroundColor: "#315762" },
  confirmBtnConfirmText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  toastOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 1000,
    alignItems: "center",
  },
  toastContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    maxWidth: 380,
    width: "100%",
  },
  toastText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF", flex: 1 },
  paginationRow: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  paginationRowInner: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  paginationRowInnerPC: {
    maxWidth: 1000,
    alignSelf: "center" as const,
    width: "100%",
  },
  pageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#315762",
  },
  pageBtnDisabled: { borderColor: "#D1D5DB" },
  pageBtnText: { fontSize: 13, fontWeight: "600", color: "#315762" },
  pageBtnTextDisabled: { color: "#D1D5DB" },
  pageInfo: { fontSize: 13, fontWeight: "500", color: "#6B7280" },
  searchRowInner: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchRowInnerPC: {
    maxWidth: 1000,
    alignSelf: "center" as const,
    width: "100%",
    paddingHorizontal: 24,
  },
});

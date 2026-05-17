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
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useFocusEffect, useRouter } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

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
  const { width, height } = useWindowDimensions();
  const esPC = width > 768;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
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
  const [menuPrestamoVisible, setMenuPrestamoVisible] = useState(false);
  const [menuPrestamoPos, setMenuPrestamoPos] = useState({ x: 0, y: 0 });
  const [menuPrestamoItem, setMenuPrestamoItem] = useState<PrestamoEnvase | null>(null);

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
            color={esDamos ? colors.error : colors.success}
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
            <Ionicons
              name="calendar-outline"
              size={13}
              color={colors.textMuted}
            />
            <Text style={styles.cardFooterDate}>
              {formatFecha(item.fechaPrestamo)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {!esPendiente && item.fechaDevolucion ? (
              <Text style={styles.devueltoText}>
                Devuelto el {formatFecha(item.fechaDevolucion)}
              </Text>
            ) : null}
            {esPendiente && (
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={(e) => {
                  const target = e.currentTarget ?? e.target;
                  if (target && typeof (target as any).measure === "function") {
                    (target as any).measure((_x: number, _y: number, _w: number, h: number, px: number, py: number) => {
                      setMenuPrestamoPos({ x: px, y: py + h + 4 });
                      setMenuPrestamoItem(item);
                      setMenuPrestamoVisible(true);
                    });
                  } else {
                    setMenuPrestamoItem(item);
                    setMenuPrestamoVisible(true);
                  }
                }}
              >
                <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  const totalPaginas = Math.max(1, Math.ceil(prestamosFiltrados.length / 10));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.screenHeader}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenHeaderTitle}>Préstamos de Envases</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.searchRow}>
        <View style={[styles.searchRowInner, esPC && styles.searchRowInnerPC]}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={18} color={colors.tabInactive} />
            <TextInput
              style={[
                styles.searchInput,
                Platform.OS === "web" && ({ outlineStyle: "none" } as any),
              ]}
              placeholder="Buscar por nombre"
              placeholderTextColor={colors.tabInactive}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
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
            {(filtroTab !== "TODOS" || filtroMovimiento !== "AMBOS") && (
              <View style={styles.filtrosBadge} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => router.push("/(admin)/nuevo-prestamo" as any)}
          >
            <Ionicons name="add" size={24} color={!isDark ? "#FFFFFF" : "#000000"} />
          </TouchableOpacity>
        </View>
      </View>

      {loading && allPrestamos.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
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
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="swap-horizontal-outline"
                  size={52}
                  color={colors.primary}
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
              !esPC && { flexDirection: "column", gap: 10, alignItems: "center" }
            ]}
          >
            {!esPC && (
              <Text style={styles.pageInfo}>
                Página {paginaPrestamos} de {totalPaginas}
              </Text>
            )}
            <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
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
                  color={
                    paginaPrestamos === 1
                      ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                      : (isDark ? "#FFFFFF" : "#000000")
                  }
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

              {esPC && (
                <Text style={styles.pageInfo}>
                  Página {paginaPrestamos} de {totalPaginas}
                </Text>
              )}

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
                  color={
                    paginaPrestamos === totalPaginas
                      ? (isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)")
                      : (isDark ? "#FFFFFF" : "#000000")
                  }
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Menú Contextual Préstamo */}
      <Modal
        visible={menuPrestamoVisible}
        transparent
        animationType="none"
        onRequestClose={() => setMenuPrestamoVisible(false)}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={() => setMenuPrestamoVisible(false)}
        >
          <Pressable
            style={[styles.prestamoMenuDropdown, {
              top: Platform.OS === 'web'
                ? Math.min(menuPrestamoPos.y, height - 100)
                : Math.min(menuPrestamoPos.y - (StatusBar.currentHeight || 30), height - 100),
              left: Math.min(menuPrestamoPos.x - 160, width - 200),
            }]}
            onPress={() => { }}
          >
            <TouchableOpacity
              style={styles.prestamoMenuDropdownItem}
              onPress={() => {
                setMenuPrestamoVisible(false);
                if (menuPrestamoItem) marcarDevuelto(menuPrestamoItem);
              }}
            >
              <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
              <Text style={styles.prestamoMenuDropdownText}>Marcar devuelto</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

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
          <TouchableOpacity activeOpacity={1} onPress={() => { }}>
            <View style={styles.filtrosCard}>
              <View style={styles.filtrosHeader}>
                <Text style={styles.filtrosTitulo}>Filtros</Text>
                <TouchableOpacity onPress={() => setModalFiltrosVisible(false)}>
                  <Ionicons name="close" size={24} color={colors.textMuted} />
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
                  setModalFiltrosVisible(false);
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
                backgroundColor:
                  toastType === "error" ? colors.error : colors.success,
              },
            ]}
          >
            <Ionicons
              name={toastType === "error" ? "warning" : "checkmark-circle"}
              size={22}
              color={colors.textOnPrimary}
            />
            <Text style={styles.toastText}>{toastMsg}</Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (c: ThemePalette, isDark: boolean) => {
  const textPrimary = isDark ? c.textOnPrimary : c.text;
  const textSecondary = isDark ? c.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? c.textOnPrimary : c.textMuted;
  const actionText = isDark ? c.textOnPrimary : c.primary;
  const warningText = isDark ? c.textOnPrimary : c.warning;

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.surfaceAlt },
    screenHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    backButton: { padding: 4 },
    screenHeaderTitle: {
      fontSize: 20,
      fontWeight: "bold",
      color: textPrimary,
    },
    searchRow: {
      flexDirection: "column" as const,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    searchContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: c.surfaceAlt,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    searchInput: { flex: 1, fontSize: 14, color: textPrimary },
    addBtn: {
      backgroundColor: !isDark ? "#315762" : "#FFFFFF",
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: !isDark ? 0 : 1,
      borderColor: c.border,
    },
    filtrosBtnCompacto: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 5,
      height: 40,
      paddingHorizontal: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: actionText,
      backgroundColor: c.surface,
    },
    filtrosBtnCompactoText: {
      fontSize: 13,
      fontWeight: "600",
      color: actionText,
    },
    filtrosBadge: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: c.error,
      marginLeft: 2,
    },
    filtrosOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "flex-end" as const,
    },
    filtrosCard: {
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

    filtrosHeader: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      marginBottom: 20,
    },
    filtrosTitulo: { fontSize: 22, fontWeight: "700", color: textPrimary },
    filtrosSectionTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: textMuted,
      textTransform: "uppercase" as const,
      letterSpacing: 0.5,
      marginBottom: 12,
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
      paddingVertical: 10,
      borderRadius: 16,
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: actionText,
    },
    filtrosChipActive: { backgroundColor: c.primary, borderColor: c.primary },
    filtrosChipText: {
      fontSize: 14,
      fontWeight: "600",
      color: actionText,
    },
    filtrosChipTextActive: { color: c.textOnPrimary },
    limpiarFiltrosBtn: {
      marginTop: 8,
      paddingVertical: 14,
      borderRadius: 12,
      backgroundColor: c.surfaceAlt,
      alignItems: "center" as const,
      borderWidth: 1,
      borderColor: c.border,
    },
    limpiarFiltrosBtnText: {
      fontSize: 16,
      fontWeight: "600",
      color: textMuted,
    },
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
      backgroundColor: c.avatarBg,
      borderRadius: 40,
      padding: 20,
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: textPrimary,
      textAlign: "center",
    },
    emptySubtitle: {
      fontSize: 13,
      color: textMuted,
      textAlign: "center",
      paddingHorizontal: 32,
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: 14,
      overflow: "hidden",
      padding: 16,
      gap: 10,
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : "#000000",
      shadowColor: c.shadow,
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
      color: textMuted,
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    cardTitle: { fontSize: 17, fontWeight: "700", color: textPrimary },
    estadoBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 99,
    },
    estadoBadgePendiente: {
      backgroundColor: c.warningBg,
      borderWidth: 1,
      borderColor: c.warningBorder,
    },
    estadoBadgeDevuelto: { backgroundColor: c.success },
    estadoBadgeText: { fontSize: 11, fontWeight: "600" },
    estadoBadgeTextPendiente: { color: warningText },
    estadoBadgeTextDevuelto: { color: c.textOnPrimary },
    cardRow2: { flexDirection: "row", alignItems: "center", gap: 8 },
    movText: { fontSize: 14, color: textSecondary, flex: 1 },
    movDestacado: { fontWeight: "700", color: textPrimary },
    movTipo: { color: textMuted },
    cardRow3: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 2,
    },
    cardFooterDateRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    cardFooterDate: { fontSize: 12, color: textMuted },
    btnDevolver: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1.5,
      borderColor: c.primary,
      borderRadius: 8,
      paddingVertical: 6,
      paddingHorizontal: 12,
    },
    btnDevolverText: { fontSize: 12, fontWeight: "600", color: actionText },
    devueltoText: {
      fontSize: 12,
      color: textMuted,
      fontStyle: "italic",
      textAlign: "right",
      flexShrink: 1,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
    },
    confirmModalContent: {
      backgroundColor: c.surface,
      borderRadius: 12,
      width: "85%",
      maxWidth: 340,
      paddingHorizontal: 24,
      paddingTop: 48,
      paddingBottom: 36,
      alignItems: "center" as const,
    },
    confirmModalTitle: { fontSize: 24, fontWeight: "700", color: textPrimary, marginBottom: 16, textAlign: "center" },
    confirmModalMessage: {
      fontSize: 18,
      color: textMuted,
      textAlign: "center",
      lineHeight: 26,
      marginBottom: 32,
    },
    confirmModalButtons: {
      flexDirection: "row",
      gap: 12,
      width: "100%",
    },
    confirmBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      alignItems: "center",
    },
    confirmBtnCancel: { backgroundColor: c.surfaceAlt },
    confirmBtnCancelText: {
      fontSize: 16,
      fontWeight: "600",
      color: textMuted,
    },
    confirmBtnConfirm: { backgroundColor: c.primary },
    confirmBtnConfirmText: {
      fontSize: 16,
      fontWeight: "600",
      color: c.textOnPrimary,
    },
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
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
      maxWidth: 380,
      width: "100%",
    },
    toastText: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textOnPrimary,
      flex: 1,
    },
    paginationRow: {
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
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
      borderWidth: 1.5,
      borderColor: isDark ? "#FFFFFF" : "#000000",
    },
    pageBtnDisabled: {
      borderColor: isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)",
    },
    pageBtnText: {
      fontSize: 13,
      fontWeight: "600",
      color: isDark ? "#FFFFFF" : "#000000",
    },
    pageBtnTextDisabled: {
      color: isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.3)",
    },
    pageInfo: {
      fontSize: 13,
      fontWeight: "500",
      color: isDark ? "#FFFFFF" : "#000000",
    },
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
    prestamoMenuDropdown: {
      position: "absolute",
      backgroundColor: c.surface,
      borderRadius: 12,
      paddingVertical: 4,
      minWidth: 190,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    prestamoMenuDropdownItem: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    prestamoMenuDropdownText: {
      fontSize: 15,
      fontWeight: "500" as const,
      color: c.text,
    },
  });
};

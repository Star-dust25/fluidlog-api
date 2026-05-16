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
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
  Alert,
  Platform,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  PrestamosEnvasesIcon,
  LapizEditarIcon,
  BalonGasIcon,
  BidonAguaIcon,
} from "@/components/ui/custom-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useFocusEffect, useRouter } from "expo-router";
import ResponsiveWrapper from "@/components/ui/ResponsiveWrapper";
import type { ThemePalette } from "@/constants/colors";

interface Producto {
  id: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  tipo: "BALON_GAS" | "BIDON_AGUA";
  estado: "CARGA" | "VACIO";
  stockActual: number;
  activo: boolean;
  fechaIngreso?: string;
}

interface MarcaAgrupada {
  nombre: string;
  tipo: "BALON_GAS" | "BIDON_AGUA";
  precio: number;
  stockCarga: number;
  stockVacio: number;
  idCarga: number | null;
  idVacio: number | null;
  descripcion?: string;
}

function agruparPorMarca(productos: Producto[]): MarcaAgrupada[] {
  const mapa = new Map<string, MarcaAgrupada>();
  for (const p of productos) {
    const key = `${p.nombre}__${p.tipo}`;
    if (!mapa.has(key)) {
      mapa.set(key, {
        nombre: p.nombre,
        tipo: p.tipo,
        precio: 0,
        stockCarga: 0,
        stockVacio: 0,
        idCarga: null,
        idVacio: null,
        descripcion: p.descripcion,
      });
    }
    const entry = mapa.get(key)!;
    if (p.estado === "CARGA") {
      entry.stockCarga += p.stockActual;
      entry.precio = p.precio;
      entry.idCarga = p.id;
      if (p.descripcion) entry.descripcion = p.descripcion;
    } else {
      entry.stockVacio += p.stockActual;
      entry.idVacio = p.id;
    }
  }
  return Array.from(mapa.values()).sort((a, b) =>
    a.nombre.localeCompare(b.nombre),
  );
}

export default function ProductosScreen() {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const scrollViewRef = useRef<ScrollView>(null);
  const [acordeonAbierto, setAcordeonAbierto] = useState(false);
  const router = useRouter();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<
    "TODOS" | "BALON_GAS" | "BIDON_AGUA"
  >("TODOS");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;
  const [marcaSeleccionada, setMarcaSeleccionada] =
    useState<MarcaAgrupada | null>(null);
  const [detalleModalVisible, setDetalleModalVisible] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [menuProductoVisible, setMenuProductoVisible] = useState(false);
  const [menuProductoPos, setMenuProductoPos] = useState({ x: 0, y: 0 });
  const [menuProductoItem, setMenuProductoItem] = useState<MarcaAgrupada | null>(null);
  const { height } = useWindowDimensions();

  useFocusEffect(
    useCallback(() => {
      setIsNavigating(false);
      cargarProductos();
      return () => {
        setDetalleModalVisible(false);
      };
    }, []),
  );

  const cargarProductos = async () => {
    try {
      const data = await apiClient<Producto[]>(API_ENDPOINTS.PRODUCTOS_ACTIVOS);
      setProductos(data);
    } catch {
      Alert.alert("Error", "No se pudo cargar el inventario");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    cargarProductos();
  };

  const marcasFiltradas = useMemo(
    () =>
      agruparPorMarca(productos)
        .filter((m) => {
          const matchBusqueda =
            busqueda.trim() === "" ||
            m.nombre.toLowerCase().includes(busqueda.toLowerCase());
          const matchTipo = filtroTipo === "TODOS" || m.tipo === filtroTipo;
          return matchBusqueda && matchTipo;
        })
        .sort(
          (a, b) =>
            (b.idCarga ?? b.idVacio ?? 0) - (a.idCarga ?? a.idVacio ?? 0),
        ),
    [productos, busqueda, filtroTipo],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroTipo]);

  const totalPages = Math.ceil(marcasFiltradas.length / PAGE_SIZE);
  const marcasPaginadas = useMemo(
    () =>
      marcasFiltradas.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [marcasFiltradas, currentPage],
  );

  const totalCarga = useMemo(
    () => marcasFiltradas.reduce((s, m) => s + m.stockCarga, 0),
    [marcasFiltradas],
  );
  const totalVacio = useMemo(
    () => marcasFiltradas.reduce((s, m) => s + m.stockVacio, 0),
    [marcasFiltradas],
  );

  const handleToggleAcordeon = () => {
    const abriendo = !acordeonAbierto;
    setAcordeonAbierto(abriendo);
    if (abriendo)
      setTimeout(
        () => scrollViewRef.current?.scrollTo({ y: 320, animated: true }),
        150,
      );
  };

  const renderMarca = ({ item }: { item: MarcaAgrupada }) => {
    const esGas = item.tipo === "BALON_GAS";
    return (
      <View style={styles.marcaCard}>
        <View style={styles.marcaCardHeader}>
          <View style={styles.marcaCardTitleRow}>
            <Text style={[styles.marcaCardTitle, esPC && { fontSize: 20 }]}>
              {item.nombre}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={[
                styles.tipoBadge,
                esGas ? styles.tipoBadgeGas : styles.tipoBadgeAgua,
              ]}
            >
              <Text
                style={[
                  styles.tipoBadgeText,
                  esGas ? styles.tipoBadgeTextGas : styles.tipoBadgeTextAgua,
                ]}
              >
                {esGas ? "Balón de Gas" : "Bidón de Agua"}
              </Text>
            </View>
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={(e) => {
                const target = e.currentTarget ?? e.target;
                if (target && typeof (target as any).measure === "function") {
                  (target as any).measure((_x: number, _y: number, _w: number, h: number, px: number, py: number) => {
                    setMenuProductoPos({ x: px, y: py + h + 4 });
                    setMenuProductoItem(item);
                    setMenuProductoVisible(true);
                  });
                } else {
                  setMenuProductoItem(item);
                  setMenuProductoVisible(true);
                }
              }}
            >
              <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.marcaStockRow}>
          <View
            style={[
              styles.stockPill,
              item.stockCarga === 0 && styles.stockPillAgotado,
            ]}
          >
            <View
              style={[
                styles.stockDot,
                item.stockCarga === 0
                  ? styles.stockDotAgotado
                  : styles.stockDotCarga,
              ]}
            />
            <Text style={[styles.stockPillLabel, esPC && { fontSize: 15 }]}>
              Carga
            </Text>
            <Text
              style={[
                styles.stockPillValue,
                item.stockCarga === 0 && styles.stockPillValueAgotado,
                esPC && { fontSize: 20 },
              ]}
            >
              {item.stockCarga}
            </Text>
          </View>
          <View style={styles.stockSeparator} />
          <View
            style={[
              styles.stockPill,
              item.stockVacio === 0 && styles.stockPillVacioAgotado,
            ]}
          >
            <View
              style={[
                styles.stockDot,
                item.stockVacio === 0
                  ? styles.stockDotVacioAgotado
                  : styles.stockDotVacio,
              ]}
            />
            <Text style={[styles.stockPillLabel, esPC && { fontSize: 15 }]}>
              Vacios
            </Text>
            <Text
              style={[
                styles.stockPillValue,
                item.stockVacio === 0 && styles.stockPillValueVacioAgotado,
                esPC && { fontSize: 20 },
              ]}
            >
              {item.stockVacio}
            </Text>
          </View>
        </View>
        <View style={styles.marcaCardFooter}>
          <Text style={[styles.marcaCardPrecioLabel, esPC && { fontSize: 15 }]}>
            Precio de venta:
          </Text>
          <Text style={[styles.marcaCardPrecio, esPC && { fontSize: 22 }]}>
            S/ {item.precio.toFixed(2)}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 12, color: colors.textMuted }}>
          Cargando inventario
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.header}>
          <View style={[styles.headerInner, esPC && styles.headerInnerPC]}>
            <View>
              <Text style={[styles.headerTitle, esPC && { fontSize: 32 }]}>
                Inventario
              </Text>
              <Text style={[styles.headerSubtitle, esPC && { fontSize: 16 }]}>
                Gestión de productos
              </Text>
            </View>
            {user?.rol === "ADMIN" && (
              <TouchableOpacity
                style={[
                  styles.addButton,
                  !isDark && {
                    backgroundColor: "#315762",
                    borderRadius: 22,
                    width: 40,
                    height: 40,
                    justifyContent: "center",
                    alignItems: "center",
                    padding: 0,
                  },
                ]}
                onPress={() => router.push("/(admin)/nuevo-producto" as any)}
              >
                <Ionicons
                  name={!isDark ? "add" : "add-circle"}
                  size={!isDark ? 32 : 40}
                  color={!isDark ? "#FFFFFF" : colors.text}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ResponsiveWrapper maxWidth={1000}>
          {user?.rol === "ADMIN" && (
            <TouchableOpacity
              style={styles.gatewayBtn}
              onPress={() => {
                if (isNavigating) return;
                setIsNavigating(true);
                router.push("/(admin)/prestamos-envases" as any);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.gatewayBtnIcon}>
                <PrestamosEnvasesIcon size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.gatewayBtnTitle}>Préstamos de Envases</Text>
                <Text style={styles.gatewayBtnSub}>
                  Gestionar envases prestados y recibidos
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.primary}
              />
            </TouchableOpacity>
          )}

          <View style={styles.resumenContainer}>
            <Text
              style={[styles.resumenSectionTitle, esPC && { fontSize: 16 }]}
            >
              Resumen de Envases
            </Text>
            <View style={styles.resumenCards}>
              <View
                style={[
                  styles.resumenCard,
                  styles.resumenCardCarga,
                  esPC && { paddingVertical: 20 },
                ]}
              >
                <Text
                  style={[styles.resumenCardLabel, esPC && { fontSize: 14 }]}
                >
                  Total Carga (unidades)
                </Text>
                <Text
                  style={[styles.resumenCardValue, esPC && { fontSize: 36 }]}
                >
                  {totalCarga}
                </Text>
              </View>
              <View
                style={[
                  styles.resumenCard,
                  styles.resumenCardVacio,
                  esPC && { paddingVertical: 20 },
                ]}
              >
                <Text
                  style={[styles.resumenCardLabel, esPC && { fontSize: 14 }]}
                >
                  Total Vacíos (unidades)
                </Text>
                <Text
                  style={[styles.resumenCardValue, esPC && { fontSize: 36 }]}
                >
                  {totalVacio}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={handleToggleAcordeon}
              activeOpacity={0.8}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Ionicons name="list" size={18} color="#FFFFFF" />
                <Text style={[styles.sectionTitle, esPC && { fontSize: 20 }]}>
                  Inventario por Marca
                </Text>
              </View>
              <Ionicons
                name={acordeonAbierto ? "chevron-up" : "chevron-down"}
                size={18}
                color="#FFFFFF"
              />
            </TouchableOpacity>

            {acordeonAbierto && (
              <>
                <View style={styles.filtrosDetallados}>
                  <View style={styles.busquedaContainer}>
                    <Ionicons name="search-outline" size={18} color="#9CA3AF" />
                    <TextInput
                      style={[
                        styles.busquedaInput,
                        Platform.OS === "web" &&
                        ({ outlineStyle: "none" } as any),
                        esPC && { fontSize: 16 },
                      ]}
                      placeholder="Buscar por nombre"
                      placeholderTextColor="#9CA3AF"
                      value={busqueda}
                      onChangeText={setBusqueda}
                    />
                    {busqueda !== "" && (
                      <TouchableOpacity onPress={() => setBusqueda("")}>
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color="#9CA3AF"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                  <View style={styles.filtroGroup}>
                    <Text style={styles.filtroLabel}>Tipo:</Text>
                    <View style={styles.filtroChipsContainer}>
                      {(["TODOS", "BALON_GAS", "BIDON_AGUA"] as const).map(
                        (tipo) => {
                          const labels: Record<string, string> = {
                            TODOS: "Todos",
                            BALON_GAS: "Gas",
                            BIDON_AGUA: "Agua",
                          };
                          return (
                            <TouchableOpacity
                              key={tipo}
                              style={[
                                styles.chipPequeno,
                                filtroTipo === tipo && styles.chipPequenoActivo,
                              ]}
                              onPress={() => setFiltroTipo(tipo)}
                            >
                              <Text
                                style={[
                                  styles.chipPequenoText,
                                  filtroTipo === tipo &&
                                  styles.chipPequenoTextActivo,
                                  esPC && { fontSize: 14 },
                                ]}
                              >
                                {labels[tipo]}
                              </Text>
                            </TouchableOpacity>
                          );
                        },
                      )}
                    </View>
                  </View>
                </View>

                {marcasFiltradas.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Ionicons name="cube-outline" size={40} color="#D1D5DB" />
                    <Text style={styles.emptyText}>Sin resultados</Text>
                    <Text style={styles.emptySubtext}>
                      No hay marcas que coincidan con los filtros
                    </Text>
                  </View>
                ) : (
                  <>
                    {esPC ? (
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          padding: 16,
                          rowGap: 12,
                        }}
                      >
                        {marcasPaginadas.map((item) => (
                          <View
                            key={`${item.nombre}__${item.tipo}`}
                            style={{ width: "48.5%" }}
                          >
                            {renderMarca({ item })}
                          </View>
                        ))}
                      </View>
                    ) : (
                      <FlatList
                        data={marcasPaginadas}
                        keyExtractor={(item) => `${item.nombre}__${item.tipo}`}
                        renderItem={renderMarca}
                        scrollEnabled={false}
                        contentContainerStyle={{ padding: 16, gap: 12 }}
                      />
                    )}
                    {totalPages > 1 && (
                      <View style={styles.paginationRow}>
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
                            currentPage === totalPages &&
                            styles.pageBtnDisabled,
                          ]}
                        >
                          <Text
                            style={[
                              styles.pageBtnText,
                              currentPage === totalPages &&
                              styles.pageBtnTextDisabled,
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
                                : colors.primary
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    )}
                  </>
                )}
              </>
            )}
          </View>
          <View style={{ height: 32 }} />
        </ResponsiveWrapper>
      </ScrollView>

      {/* Menú Contextual Producto */}
      <Modal
        visible={menuProductoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuProductoVisible(false)}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={() => setMenuProductoVisible(false)}
        >
          <Pressable
            style={[styles.productoMenuDropdown, {
              top: Math.min(menuProductoPos.y, height - 140),
              left: Math.min(menuProductoPos.x - 140, width - 180),
            }]}
            onPress={() => {}}
          >
            <TouchableOpacity
              style={styles.productoMenuDropdownItem}
              onPress={() => {
                setMenuProductoVisible(false);
                if (menuProductoItem) setTimeout(() => {
                  setMarcaSeleccionada(menuProductoItem);
                  setDetalleModalVisible(true);
                }, 100);
              }}
            >
              <Ionicons name="eye-outline" size={20} color={colors.text} />
              <Text style={styles.productoMenuDropdownText}>Ver Detalle</Text>
            </TouchableOpacity>
            {user?.rol === "ADMIN" && (
              <TouchableOpacity
                style={styles.productoMenuDropdownItem}
                onPress={() => {
                  setMenuProductoVisible(false);
                  if (!menuProductoItem) return;
                  const item = menuProductoItem;
                  setTimeout(() => {
                    setIsNavigating(true);
                    router.push({
                      pathname: "/(admin)/editar-producto" as any,
                      params: {
                        idCarga: item.idCarga,
                        nombre: item.nombre,
                        descripcion: item.descripcion ?? "",
                        precio: item.precio.toFixed(2),
                        cantidadCarga: String(item.stockCarga),
                        cantidadVacio: String(item.stockVacio),
                      },
                    });
                  }, 100);
                }}
              >
                <Ionicons name="create-outline" size={20} color={colors.text} />
                <Text style={styles.productoMenuDropdownText}>Editar</Text>
              </TouchableOpacity>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Detalle Marca */}
      <Modal
        visible={detalleModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetalleModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setDetalleModalVisible(false)}
        >
          <View
            style={styles.detalleModalContainer}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.detalleModalHeader}>
              <Text style={styles.detalleModalTitle}>Detalle de Marca</Text>
              <TouchableOpacity onPress={() => setDetalleModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            {marcaSeleccionada && (
              <ScrollView style={styles.detalleModalContent}>
                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Marca</Text>
                  <Text style={styles.detalleValue}>
                    {marcaSeleccionada.nombre}
                  </Text>
                </View>
                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Descripción</Text>
                  <Text style={styles.detalleValue}>
                    {marcaSeleccionada.descripcion ?? "Sin descripción"}
                  </Text>
                </View>
                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Tipo</Text>
                  <View style={styles.detalleBadgeContainer}>
                    <View
                      style={[
                        styles.badge,
                        marcaSeleccionada.tipo === "BALON_GAS"
                          ? styles.badgeGas
                          : styles.badgeAgua,
                      ]}
                    >
                      <Text style={styles.badgeText}>
                        {marcaSeleccionada.tipo === "BALON_GAS"
                          ? "Balón de Gas"
                          : "Bidón de Agua"}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.detalleRow}>
                  <Text style={styles.detalleLabel}>Precio</Text>
                  <Text style={styles.detallePrecio}>
                    S/ {marcaSeleccionada.precio.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.detalleStockBlock}>
                  <View style={styles.detalleStockItem}>
                    <View style={[styles.stockDot, styles.stockDotCarga]} />
                    <Text style={styles.detalleStockLabel}>Carga</Text>
                    <Text style={styles.detalleStockValue}>
                      {marcaSeleccionada.stockCarga} uds.
                    </Text>
                  </View>
                  <View style={styles.detalleStockItem}>
                    <View style={[styles.stockDot, styles.stockDotVacio]} />
                    <Text style={styles.detalleStockLabel}>Vacíos</Text>
                    <Text style={styles.detalleStockValue}>
                      {marcaSeleccionada.stockVacio} uds.
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const createStyles = (c: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.surfaceAlt },
    scrollView: { flex: 1 },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
    },
    header: {
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    headerInner: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 16,
    },
    headerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    headerTitle: { fontSize: 24, fontWeight: "bold", color: c.text },
    headerSubtitle: { fontSize: 14, color: c.textMuted, marginTop: 2 },
    addButton: { padding: 4 },
    resumenContainer: { marginTop: 10, marginHorizontal: 16, marginBottom: 4 },
    resumenSectionTitle: {
      fontSize: 12,
      fontWeight: "700",
      color: c.tabInactive,
      marginBottom: 6,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    resumenCards: { flexDirection: "row", gap: 10 },
    resumenCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: 10,
      paddingVertical: 14,
      paddingHorizontal: 14,
      flexDirection: "column",
      alignItems: "flex-start",
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 2,
      elevation: 1,
      borderWidth: 1.5,
    },
    resumenCardCarga: { borderColor: c.primary },
    resumenCardVacio: { borderColor: c.primary },
    resumenCardValue: {
      fontSize: 24,
      fontWeight: "bold",
      color: c.text,
      marginTop: 4,
    },
    resumenCardLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: c.textSecondary,
    },
    section: {
      marginTop: 20,
      marginHorizontal: 16,
      backgroundColor: c.surface,
      borderRadius: 12,
      overflow: "hidden",
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    sectionHeader: {
      backgroundColor: c.primary,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionTitle: { color: c.textOnPrimary, fontSize: 16, fontWeight: "bold" },
    filtrosDetallados: {
      padding: 16,
      gap: 12,
      backgroundColor: c.surfaceAlt,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    busquedaContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
    },
    busquedaInput: { flex: 1, fontSize: 14, color: c.text, padding: 0 },
    filtroGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
    filtroLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: c.textSecondary,
      minWidth: 36,
    },
    filtroChipsContainer: {
      flexDirection: "row",
      gap: 6,
      flex: 1,
      flexWrap: "wrap",
    },
    chipPequeno: {
      paddingVertical: 6,
      paddingHorizontal: 12,
      backgroundColor: c.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    chipPequenoActivo: { backgroundColor: c.primary, borderColor: c.primary },
    chipPequenoText: { fontSize: 12, fontWeight: "600", color: c.textMuted },
    chipPequenoTextActivo: { color: c.textOnPrimary },
    marcaCard: {
      backgroundColor: c.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 2,
      elevation: 1,
      overflow: "hidden",
    },
    marcaCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 14,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    marcaCardTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flex: 1,
    },
    marcaCardTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: c.text,
      flexShrink: 1,
    },
    tipoBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
      marginLeft: 8,
    },
    tipoBadgeGas: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.text,
    },
    tipoBadgeAgua: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.text,
    },
    tipoBadgeText: { fontSize: 11, fontWeight: "700" },
    tipoBadgeTextGas: { color: c.text },
    tipoBadgeTextAgua: { color: c.text },
    marcaStockRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    stockPill: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
    stockDot: { width: 8, height: 8, borderRadius: 4 },
    stockDotCarga: { backgroundColor: c.success },
    stockDotAgotado: { backgroundColor: c.error },
    stockPillAgotado: {
      backgroundColor: c.logoutBg,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderWidth: 1,
      borderColor: c.logoutBorder,
    },
    stockPillValueAgotado: { color: c.error },
    stockDotVacio: { backgroundColor: c.warning },
    stockPillVacioAgotado: {
      backgroundColor: c.warningBg,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderWidth: 1,
      borderColor: c.warningBorder,
    },
    stockDotVacioAgotado: { backgroundColor: c.warning },
    stockPillValueVacioAgotado: { color: c.warning },
    stockPillLabel: { fontSize: 13, color: c.textMuted, fontWeight: "500" },
    stockPillValue: {
      fontSize: 15,
      fontWeight: "700",
      color: c.text,
      marginLeft: 4,
    },
    stockSeparator: {
      width: 1,
      height: 24,
      backgroundColor: c.border,
      marginHorizontal: 12,
    },
    marcaCardFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 14,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: c.divider,
    },
    marcaCardPrecioLabel: {
      fontSize: 13,
      fontWeight: "500",
      color: c.textMuted,
    },
    marcaCardPrecio: { fontSize: 18, fontWeight: "bold", color: c.text },
    emptyState: { padding: 40, alignItems: "center" },
    emptyText: {
      fontSize: 16,
      fontWeight: "600",
      color: c.textMuted,
      marginTop: 12,
    },
    emptySubtext: {
      fontSize: 14,
      color: c.tabInactive,
      marginTop: 4,
      textAlign: "center",
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "flex-end",
      alignItems: "center",
      paddingHorizontal: 0,
      paddingBottom: 0,
    },
    detalleModalContainer: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      width: "100%",
      maxWidth: 700,
      alignSelf: "center",
      maxHeight: "85%",
      paddingBottom: 36,
    },
    detalleModalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    detalleModalTitle: { fontSize: 18, fontWeight: "bold", color: c.text },
    detalleModalContent: { padding: 20 },
    detalleRow: { marginBottom: 16 },
    detalleLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: c.textMuted,
      marginBottom: 4,
    },
    detalleValue: { fontSize: 15, color: c.text },
    detallePrecio: { fontSize: 18, fontWeight: "bold", color: c.text },
    detalleBadgeContainer: { flexDirection: "row", marginTop: 4 },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      alignSelf: "flex-start",
    },
    badgeGas: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.primary,
    },
    badgeAgua: {
      backgroundColor: c.avatarBg,
      borderWidth: 1,
      borderColor: c.primary,
    },
    badgeText: { fontSize: 11, fontWeight: "600", color: c.textSecondary },
    detalleStockBlock: {
      backgroundColor: c.surfaceAlt,
      borderRadius: 10,
      padding: 14,
      gap: 10,
      marginTop: 4,
    },
    detalleStockItem: { flexDirection: "row", alignItems: "center", gap: 8 },
    detalleStockLabel: { fontSize: 14, color: c.textMuted, flex: 1 },
    detalleStockValue: { fontSize: 15, fontWeight: "700", color: c.text },
    detalleModalCerrarButton: {
      flex: 1,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: c.textMuted,
      alignItems: "center",
    },
    detalleModalCerrarText: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textMuted,
    },
    detalleModalFooter: {
      flexDirection: "row",
      gap: 12,
      margin: 20,
      marginTop: 0,
    },
    detalleModalEditarButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      padding: 14,
      borderRadius: 12,
      backgroundColor: c.primary,
    },
    detalleModalEditarText: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textOnPrimary,
    },
    paginationRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
      marginTop: 4,
      marginHorizontal: 16,
      borderRadius: 10,
      marginBottom: 4,
    },
    pageBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.primary,
    },
    pageBtnDisabled: { borderColor: c.borderStrong },
    pageBtnText: { fontSize: 13, fontWeight: "600", color: c.primary },
    pageBtnTextDisabled: { color: c.borderStrong },
    pageInfo: { fontSize: 13, fontWeight: "500", color: c.textMuted },
    gatewayBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: c.surface,
      marginHorizontal: 16,
      marginTop: 12,
      marginBottom: 4,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderWidth: 1,
      borderColor: c.border,
      elevation: 1,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 2,
    },
    gatewayBtnIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    gatewayBtnTitle: { fontSize: 15, fontWeight: "700", color: c.text },
    gatewayBtnSub: { fontSize: 12, color: c.textMuted, marginTop: 1 },
    productoMenuDropdown: {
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
    productoMenuDropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    productoMenuDropdownText: {
      fontSize: 15,
      fontWeight: "500",
      color: c.text,
    },
  });

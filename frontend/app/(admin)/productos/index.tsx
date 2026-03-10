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
  Animated,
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
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import AddProductoModal from "@/components/modals/AddProductoModal";
import { useFocusEffect, useRouter } from "expo-router";
import ResponsiveWrapper from "@/components/ui/ResponsiveWrapper";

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
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const scrollViewRef = useRef<ScrollView>(null);
  const [acordeonAbierto, setAcordeonAbierto] = useState(false);
  const router = useRouter();

  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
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
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editNombre, setEditNombre] = useState("");
  const [editDescripcion, setEditDescripcion] = useState("");
  const [editPrecio, setEditPrecio] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editErrors, setEditErrors] = useState<{
    nombre?: string;
    precio?: string;
  }>({});
  const [editOriginal, setEditOriginal] = useState<{
    nombre: string;
    descripcion: string;
    precio: string;
  }>({ nombre: "", descripcion: "", precio: "" });
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (showSuccessToast) {
      slideAnim.setValue(-100);
      opacityAnim.setValue(1);
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 20,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.delay(2000),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setShowSuccessToast(false);
        opacityAnim.setValue(1);
      });
    }
  }, [showSuccessToast]);

  useFocusEffect(
    useCallback(() => {
      setIsNavigating(false);
      cargarProductos();
      return () => {
        setModalVisible(false);
        setDetalleModalVisible(false);
        setEditModalVisible(false);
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

  const handleProductoAgregado = () => {
    setModalVisible(false);
    setToastMessage("Producto registrado correctamente");
    setShowSuccessToast(true);
    cargarProductos();
  };

  const abrirEditar = (marca: MarcaAgrupada) => {
    const orig = {
      nombre: marca.nombre,
      descripcion: marca.descripcion ?? "",
      precio: marca.precio.toFixed(2),
    };
    setEditOriginal(orig);
    setEditNombre(orig.nombre);
    setEditDescripcion(orig.descripcion);
    setEditPrecio(orig.precio);
    setEditErrors({});
    setDetalleModalVisible(false);
    setEditModalVisible(true);
  };

  const handleGuardarEdicion = async () => {
    const errors: { nombre?: string; precio?: string } = {};
    if (!editNombre.trim()) errors.nombre = "El nombre es requerido";
    const precioNum = parseFloat(editPrecio);
    if (!editPrecio.trim() || isNaN(precioNum) || precioNum <= 0)
      errors.precio = "Ingresa un precio válido";
    if (Object.keys(errors).length > 0) {
      setEditErrors(errors);
      return;
    }
    if (!marcaSeleccionada?.idCarga) {
      Alert.alert("Error", "No se encontró el registro CARGA de esta marca");
      return;
    }
    setEditLoading(true);
    try {
      await apiClient(
        `${API_ENDPOINTS.PRODUCTOS}/${marcaSeleccionada.idCarga}/par`,
        {
          method: "PATCH",
          body: {
            nombre: editNombre.trim(),
            descripcion: editDescripcion.trim() || null,
            precio: precioNum,
          },
        },
      );
      setEditModalVisible(false);
      setMarcaSeleccionada(null);
      setToastMessage("Producto actualizado correctamente");
      setShowSuccessToast(true);
      cargarProductos();
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Error al actualizar el producto");
    } finally {
      setEditLoading(false);
    }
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

  const hayEdicionesPendientes = useMemo(
    () =>
      editNombre.trim() !== editOriginal.nombre ||
      editDescripcion.trim() !== editOriginal.descripcion ||
      parseFloat(editPrecio) !== parseFloat(editOriginal.precio),
    [editNombre, editDescripcion, editPrecio, editOriginal],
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
      <TouchableOpacity
        style={styles.marcaCard}
        activeOpacity={0.85}
        onPress={() => {
          setMarcaSeleccionada(item);
          setDetalleModalVisible(true);
        }}
      >
        <View style={styles.marcaCardHeader}>
          <View style={styles.marcaCardTitleRow}>
            <Text style={[styles.marcaCardTitle, esPC && { fontSize: 20 }]}>
              {item.nombre}
            </Text>
          </View>
          <View
            style={[
              styles.tipoBadge,
              esGas ? styles.tipoBadgeGas : styles.tipoBadgeAgua,
            ]}
          >
            {esGas ? (
              <BalonGasIcon size={13} color="#315762" />
            ) : (
              <BidonAguaIcon size={13} color="#315762" />
            )}
            <Text
              style={[
                styles.tipoBadgeText,
                esGas ? styles.tipoBadgeTextGas : styles.tipoBadgeTextAgua,
              ]}
            >
              {esGas ? "Balón de Gas" : "Bidón de Agua"}
            </Text>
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
          <View style={styles.stockPill}>
            <View style={[styles.stockDot, styles.stockDotVacio]} />
            <Text style={[styles.stockPillLabel, esPC && { fontSize: 15 }]}>
              Vacios
            </Text>
            <Text style={[styles.stockPillValue, esPC && { fontSize: 20 }]}>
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
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#315762" />
        <Text style={{ marginTop: 12, color: "#6B7280" }}>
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
            colors={["#315762"]}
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
                style={styles.addButton}
                onPress={() => setModalVisible(true)}
              >
                <Ionicons name="add-circle" size={40} color="#315762" />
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
                router.push("/(admin)/productos/prestamos-envases");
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
              <Ionicons name="chevron-forward" size={20} color="#315762" />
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
                            color={currentPage === 1 ? "#D1D5DB" : "#315762"}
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
                              currentPage === totalPages ? "#D1D5DB" : "#315762"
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

      {user?.rol === "ADMIN" && (
        <AddProductoModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          onSuccess={handleProductoAgregado}
        />
      )}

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
                <Ionicons name="close" size={24} color="#6B7280" />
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
                    <Text style={styles.detalleStockLabel}>Stock Carga</Text>
                    <Text style={styles.detalleStockValue}>
                      {marcaSeleccionada.stockCarga} uds.
                    </Text>
                  </View>
                  <View style={styles.detalleStockItem}>
                    <View style={[styles.stockDot, styles.stockDotVacio]} />
                    <Text style={styles.detalleStockLabel}>Stock Vacíos</Text>
                    <Text style={styles.detalleStockValue}>
                      {marcaSeleccionada.stockVacio} uds.
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
            <View style={styles.detalleModalFooter}>
              {user?.rol === "ADMIN" && (
                <TouchableOpacity
                  style={styles.detalleModalEditarButton}
                  onPress={() =>
                    marcaSeleccionada && abrirEditar(marcaSeleccionada)
                  }
                >
                  <LapizEditarIcon size={16} color="#FFFFFF" />
                  <Text style={styles.detalleModalEditarText}>Editar</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.detalleModalCerrarButton}
                onPress={() => setDetalleModalVisible(false)}
              >
                <Text style={styles.detalleModalCerrarText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Editar Marca */}
      {user?.rol === "ADMIN" && (
        <Modal
          visible={editModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={styles.editOverlay}>
            <View style={styles.editContainer}>
              <View style={styles.editHeader}>
                <Text style={styles.editHeaderTitle}>Editar Marca</Text>
                <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                  <Ionicons name="close" size={28} color="#6B7280" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.editForm}>
                <View style={styles.editFieldGroup}>
                  <Text style={styles.editLabel}>Marca / Nombre</Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      editErrors.nombre ? styles.editInputError : null,
                      Platform.OS === "web"
                        ? ({ outlineStyle: "none" } as any)
                        : null,
                    ]}
                    placeholder="Ej: Progas, Primax"
                    placeholderTextColor="#9CA3AF"
                    value={editNombre}
                    onChangeText={(t) => {
                      setEditNombre(t);
                      setEditErrors((e) => ({ ...e, nombre: undefined }));
                    }}
                    editable={!editLoading}
                  />
                  {editErrors.nombre && (
                    <Text style={styles.editErrorText}>
                      {editErrors.nombre}
                    </Text>
                  )}
                </View>
                <View style={styles.editFieldGroup}>
                  <Text style={styles.editLabel}>Descripción (Opcional)</Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      styles.editInputMultiline,
                      Platform.OS === "web"
                        ? ({ outlineStyle: "none" } as any)
                        : null,
                    ]}
                    placeholder="Observaciones adicionales"
                    placeholderTextColor="#9CA3AF"
                    value={editDescripcion}
                    onChangeText={setEditDescripcion}
                    multiline
                    numberOfLines={3}
                    editable={!editLoading}
                  />
                </View>
                <View style={styles.editFieldGroup}>
                  <Text style={styles.editLabel}>Precio Unitario (S/)</Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      editErrors.precio ? styles.editInputError : null,
                      Platform.OS === "web"
                        ? ({ outlineStyle: "none" } as any)
                        : null,
                    ]}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    value={editPrecio}
                    keyboardType="decimal-pad"
                    onChangeText={(t) => {
                      const n = t.replace(/[^0-9.]/g, "");
                      const p = n.split(".");
                      setEditPrecio(
                        p.length > 2 ? p[0] + "." + p.slice(1).join("") : n,
                      );
                      setEditErrors((e) => ({ ...e, precio: undefined }));
                    }}
                    editable={!editLoading}
                  />
                  {editErrors.precio && (
                    <Text style={styles.editErrorText}>
                      {editErrors.precio}
                    </Text>
                  )}
                </View>
                <View style={styles.editFooter}>
                  <TouchableOpacity
                    style={styles.editBotonCancelar}
                    onPress={() => setEditModalVisible(false)}
                    disabled={editLoading}
                  >
                    <Text style={styles.editBotonCancelarText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.editBotonGuardar,
                      (editLoading || !hayEdicionesPendientes) && {
                        opacity: 0.45,
                      },
                    ]}
                    onPress={handleGuardarEdicion}
                    disabled={editLoading || !hayEdicionesPendientes}
                  >
                    {editLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.editBotonGuardarText}>Guardar</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {showSuccessToast && (
        <Animated.View
          style={[
            styles.successToast,
            esPC &&
              ({
                left: 0,
                right: 0,
                maxWidth: 400,
                marginHorizontal: "auto",
              } as any),
            { transform: [{ translateY: slideAnim }], opacity: opacityAnim },
          ]}
        >
          <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
          <Text style={styles.successToastText}>{toastMessage}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EFEFEF" },
  scrollView: { flex: 1 },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#EFEFEF",
  },
  header: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerInner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  headerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  headerTitle: { fontSize: 24, fontWeight: "bold", color: "#111827" },
  headerSubtitle: { fontSize: 14, color: "#6B7280", marginTop: 2 },
  addButton: { padding: 4 },
  resumenContainer: { marginTop: 10, marginHorizontal: 16, marginBottom: 4 },
  resumenSectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  resumenCards: { flexDirection: "row", gap: 10 },
  resumenCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: "column",
    alignItems: "flex-start",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
    borderWidth: 1.5,
  },
  resumenCardCarga: { borderColor: "#315762" },
  resumenCardVacio: { borderColor: "#315762" },
  resumenCardValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 4,
  },
  resumenCardLabel: { fontSize: 12, fontWeight: "700", color: "#374151" },
  section: {
    marginTop: 20,
    marginHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeader: {
    backgroundColor: "#315762",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "bold" },
  filtrosDetallados: {
    padding: 16,
    gap: 12,
    backgroundColor: "#F9FAFB",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  busquedaContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  busquedaInput: { flex: 1, fontSize: 14, color: "#111827", padding: 0 },
  filtroGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  filtroLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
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
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  chipPequenoActivo: { backgroundColor: "#315762", borderColor: "#315762" },
  chipPequenoText: { fontSize: 12, fontWeight: "600", color: "#6B7280" },
  chipPequenoTextActivo: { color: "#FFFFFF" },
  marcaCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#9CA3AF",
    shadowColor: "#000",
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
    borderBottomColor: "#F3F4F6",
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
    color: "#111827",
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
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#111827",
  },
  tipoBadgeAgua: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#111827",
  },
  tipoBadgeText: { fontSize: 11, fontWeight: "700" },
  tipoBadgeTextGas: { color: "#315762" },
  tipoBadgeTextAgua: { color: "#315762" },
  marcaStockRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  stockPill: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  stockDot: { width: 8, height: 8, borderRadius: 4 },
  stockDotCarga: { backgroundColor: "#10B981" },
  stockDotAgotado: { backgroundColor: "#DC2626" },
  stockPillAgotado: {
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  stockPillValueAgotado: { color: "#DC2626" },
  stockDotVacio: { backgroundColor: "#F59E0B" },
  stockPillLabel: { fontSize: 13, color: "#6B7280", fontWeight: "500" },
  stockPillValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 4,
  },
  stockSeparator: {
    width: 1,
    height: 24,
    backgroundColor: "#E5E7EB",
    marginHorizontal: 12,
  },
  marcaCardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  marcaCardPrecioLabel: { fontSize: 13, fontWeight: "500", color: "#6B7280" },
  marcaCardPrecio: { fontSize: 18, fontWeight: "bold", color: "#315762" },
  emptyState: { padding: 40, alignItems: "center" },
  emptyText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 4,
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  detalleModalContainer: {
    backgroundColor: "#FFFFFF",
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
    borderBottomColor: "#E5E7EB",
  },
  detalleModalTitle: { fontSize: 18, fontWeight: "bold", color: "#111827" },
  detalleModalContent: { padding: 20 },
  detalleRow: { marginBottom: 16 },
  detalleLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 4,
  },
  detalleValue: { fontSize: 15, color: "#315762" },
  detallePrecio: { fontSize: 18, fontWeight: "bold", color: "#315762" },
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
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#315762",
  },
  badgeAgua: {
    backgroundColor: "#DBEAFE",
    borderWidth: 1,
    borderColor: "#315762",
  },
  badgeText: { fontSize: 11, fontWeight: "600", color: "#374151" },
  detalleStockBlock: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  detalleStockItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  detalleStockLabel: { fontSize: 14, color: "#6B7280", flex: 1 },
  detalleStockValue: { fontSize: 15, fontWeight: "700", color: "#111827" },
  detalleModalCerrarButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#6B7280",
    alignItems: "center",
  },
  detalleModalCerrarText: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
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
    backgroundColor: "#315762",
  },
  detalleModalEditarText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  editOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  editContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    maxHeight: "90%",
    paddingBottom: 36,
  },
  editHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  editHeaderTitle: { fontSize: 20, fontWeight: "bold", color: "#111827" },
  editForm: { padding: 20 },
  editFieldGroup: { marginBottom: 20 },
  editLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  editInput: {
    backgroundColor: "#EFEFEF",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#1F2937",
  },
  editInputError: { borderWidth: 2, borderColor: "#EF4444" },
  editInputMultiline: { minHeight: 80, textAlignVertical: "top" },
  editErrorText: { color: "#EF4444", fontSize: 12, marginTop: 4 },
  editFooter: { flexDirection: "row", gap: 12, marginTop: 8, marginBottom: 20 },
  editBotonCancelar: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#315762",
    alignItems: "center",
  },
  editBotonCancelarText: { fontSize: 15, fontWeight: "600", color: "#315762" },
  editBotonGuardar: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#315762",
    alignItems: "center",
  },
  editBotonGuardarText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  successToast: {
    position: "absolute",
    top: 0,
    left: 20,
    right: 20,
    backgroundColor: "#10B981",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 9999,
  },
  successToastText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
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
    borderColor: "#315762",
  },
  pageBtnDisabled: { borderColor: "#D1D5DB" },
  pageBtnText: { fontSize: 13, fontWeight: "600", color: "#315762" },
  pageBtnTextDisabled: { color: "#D1D5DB" },
  pageInfo: { fontSize: 13, fontWeight: "500", color: "#6B7280" },
  gatewayBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  gatewayBtnIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#315762",
    alignItems: "center",
    justifyContent: "center",
  },
  gatewayBtnTitle: { fontSize: 15, fontWeight: "700", color: "#111827" },
  gatewayBtnSub: { fontSize: 12, color: "#6B7280", marginTop: 1 },
});

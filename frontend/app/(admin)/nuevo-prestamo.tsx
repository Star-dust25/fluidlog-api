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
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ScrollView,
  Animated,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useFocusEffect, router } from "expo-router";

type TipoEntidad = "CLIENTE" | "NEGOCIO_VECINO";
type TipoMovimiento = "DAMOS_PRESTADO" | "RECIBIMOS_PRESTADO";

interface Producto {
  id: number;
  nombre: string;
  tipo: string;
  estado: string;
  stockActual: number;
}

interface PrestamoEnvase {
  id: number;
  tipoEntidad: TipoEntidad;
  nombreEntidad: string;
  productoId: number;
  productoNombre: string;
  productoTipo: string;
  cantidad: number;
  tipoMovimiento: TipoMovimiento;
  estado: string;
  fechaPrestamo: string;
  fechaDevolucion: string | null;
  observaciones: string | null;
  usuarioRegistroId: number;
  usuarioRegistroNombre: string;
}

export default function NuevoPrestamoScreen() {
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [tipoEntidad, setTipoEntidad] = useState<TipoEntidad>("CLIENTE");
  const [nombreEntidad, setNombreEntidad] = useState("");
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [tipoMovimiento, setTipoMovimiento] =
    useState<TipoMovimiento>("DAMOS_PRESTADO");
  const [cantidad, setCantidad] = useState("1");
  const [observaciones, setObservaciones] = useState("");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [searchProducto, setSearchProducto] = useState("");
  const [productoSeleccionado, setProductoSeleccionado] =
    useState<Producto | null>(null);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [allPrestamos, setAllPrestamos] = useState<PrestamoEnvase[]>([]);

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const scrollRef = useRef<ScrollView>(null);

  const isBlocked = guardando || exitoso;

  useEffect(() => {
    if (showToast) {
      slideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 60,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.delay(2200),
      ]).start(() => {
        setShowToast(false);
        router.replace("/(admin)/prestamos-envases" as any);
      });
    }
  }, [showToast]);

  const limpiarFormulario = () => {
    setTipoEntidad("CLIENTE");
    setNombreEntidad("");
    setMostrarSugerencias(false);
    setTipoMovimiento("DAMOS_PRESTADO");
    setCantidad("1");
    setObservaciones("");
    setProductoSeleccionado(null);
    setSearchProducto("");
    setGuardando(false);
    setExitoso(false);
  };

  useFocusEffect(
    useCallback(() => {
      limpiarFormulario();
      cargarProductos();
      cargarPrestamos();
    }, []),
  );

  const cargarProductos = async () => {
    setCargandoProductos(true);
    try {
      const data = await apiClient<Producto[]>(API_ENDPOINTS.PRODUCTOS_ACTIVOS);
      setProductos(data);
    } catch {
      Alert.alert("Error", "No se pudo cargar los productos");
    } finally {
      setCargandoProductos(false);
    }
  };

  const cargarPrestamos = async () => {
    try {
      const data = await apiClient<PrestamoEnvase[]>(
        API_ENDPOINTS.PRESTAMOS_ENVASE,
      );
      setAllPrestamos(data);
    } catch {
      // Silencioso: solo se usan para sugerencias
    }
  };

  const productosFiltrados = useMemo(
    () =>
      productos
        .filter((p) => p.estado === "VACIO")
        .filter((p) =>
          p.nombre.toLowerCase().includes(searchProducto.toLowerCase()),
        ),
    [productos, searchProducto],
  );

  const sugerenciasEntidad = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");
    const seen = new Set<string>();
    return allPrestamos
      .filter((p) => p.tipoEntidad === tipoEntidad)
      .map((p) => p.nombreEntidad.trim())
      .filter((name) => {
        if (!name) return false;
        const key = norm(name);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [allPrestamos, tipoEntidad]);

  const sugerenciasFiltradas = useMemo(() => {
    const q = nombreEntidad.trim().toLowerCase();
    if (!q) return [];
    return sugerenciasEntidad
      .filter((name) => name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [sugerenciasEntidad, nombreEntidad]);

  const errorNombre = useMemo(() => {
    if (!nombreEntidad.trim()) return "";
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, "");
    const historial = allPrestamos.find(
      (p) => norm(p.nombreEntidad) === norm(nombreEntidad),
    );
    if (historial && historial.tipoEntidad !== tipoEntidad) {
      const label =
        historial.tipoEntidad === "CLIENTE" ? "Cliente" : "Negocio Vecino";
      return `Este nombre ya está registrado como ${label}.`;
    }
    return "";
  }, [nombreEntidad, tipoEntidad, allPrestamos]);

  const formatTipoProducto = (tipo: string) => {
    if (tipo === "BIDON_AGUA") return "Bidón de Agua";
    if (tipo === "BALON_GAS") return "Balón de Gas";
    return tipo;
  };

  const stockExcedido = useMemo(() => {
    if (!productoSeleccionado || tipoMovimiento !== "DAMOS_PRESTADO")
      return false;
    const cant = parseInt(cantidad);
    if (isNaN(cant) || cant <= 0) return false;
    return cant > productoSeleccionado.stockActual;
  }, [productoSeleccionado, tipoMovimiento, cantidad]);

  const guardarPrestamo = async () => {
    if (!nombreEntidad.trim()) {
      Alert.alert("Error", "El nombre es obligatorio");
      return;
    }
    if (!productoSeleccionado) {
      Alert.alert("Error", "Debe seleccionar un producto");
      return;
    }
    const cantidadNum = parseInt(cantidad);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      Alert.alert("Error", "La cantidad debe ser mayor a 0");
      return;
    }
    if (errorNombre) return;
    setGuardando(true);
    try {
      await apiClient(API_ENDPOINTS.PRESTAMOS_ENVASE, {
        method: "POST",
        body: {
          tipoEntidad,
          nombreEntidad: nombreEntidad.trim(),
          productoId: productoSeleccionado.id,
          cantidad: cantidadNum,
          tipoMovimiento,
          observaciones: observaciones.trim() || null,
        },
      });
      setExitoso(true);
      setShowToast(true);
    } catch (err: any) {
      Alert.alert("Error", err?.message || "No se pudo registrar el préstamo");
      setGuardando(false);
    }
  };

  const btnDisabled =
    isBlocked ||
    !nombreEntidad.trim() ||
    !!errorNombre ||
    !productoSeleccionado ||
    !cantidad ||
    !(parseInt(cantidad) >= 1) ||
    stockExcedido;

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.replace("/(admin)/prestamos-envases" as any)}
          style={styles.backButton}
          disabled={isBlocked}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nuevo Préstamo</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={[styles.formInner, esPC && styles.formInnerPC]}>
            {/* Tipo de Entidad */}
            <View>
              <Text style={styles.label}>Tipo de Entidad *</Text>
              <View style={styles.toggleRow}>
                {(["CLIENTE", "NEGOCIO_VECINO"] as TipoEntidad[]).map(
                  (tipo) => (
                    <TouchableOpacity
                      key={tipo}
                      style={[
                        styles.toggleBtn,
                        tipoEntidad === tipo && styles.toggleBtnActive,
                      ]}
                      onPress={() => setTipoEntidad(tipo)}
                      disabled={isBlocked}
                    >
                      <Ionicons
                        name={
                          tipo === "CLIENTE"
                            ? "person-outline"
                            : "storefront-outline"
                        }
                        size={18}
                        color={tipoEntidad === tipo ? "#FFFFFF" : "#315762"}
                      />
                      <Text
                        style={[
                          styles.toggleBtnText,
                          tipoEntidad === tipo && styles.toggleBtnTextActive,
                        ]}
                      >
                        {tipo === "CLIENTE" ? "Cliente" : "Negocio Vecino"}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>
            </View>

            {/* Nombre */}
            <View style={{ zIndex: 20 }}>
              <Text style={styles.label}>Nombre *</Text>
              <TextInput
                style={[
                  styles.input,
                  !!errorNombre && {
                    borderColor: "#DC2626",
                    borderWidth: 1.5,
                  },
                  Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                ]}
                placeholder="Nombre del cliente o negocio"
                placeholderTextColor="#9CA3AF"
                value={nombreEntidad}
                onChangeText={(t) => {
                  setNombreEntidad(t);
                  setMostrarSugerencias(true);
                }}
                autoCapitalize="words"
                editable={!isBlocked}
              />
              {!!errorNombre && (
                <Text style={styles.inputError}>{errorNombre}</Text>
              )}
              {mostrarSugerencias &&
                sugerenciasFiltradas.length > 0 &&
                !errorNombre && (
                  <View style={[styles.productDropdown, { maxHeight: 176 }]}>
                    <ScrollView
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="always"
                    >
                      {sugerenciasFiltradas.map((nombre) => (
                        <TouchableOpacity
                          key={nombre}
                          style={styles.productDropdownItem}
                          onPress={() => {
                            setNombreEntidad(nombre);
                            setMostrarSugerencias(false);
                          }}
                        >
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                            }}
                          >
                            <Ionicons
                              name="time-outline"
                              size={14}
                              color="#9CA3AF"
                              style={{ marginRight: 6 }}
                            />
                            <Text style={styles.productDropdownName}>
                              {nombre}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
            </View>

            {/* Movimiento */}
            <View>
              <Text style={styles.label}>Movimiento *</Text>
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    tipoMovimiento === "DAMOS_PRESTADO" && styles.toggleBtnRed,
                  ]}
                  onPress={() => setTipoMovimiento("DAMOS_PRESTADO")}
                  disabled={isBlocked}
                >
                  <Ionicons
                    name="arrow-up-circle-outline"
                    size={18}
                    color={
                      tipoMovimiento === "DAMOS_PRESTADO"
                        ? "#FFFFFF"
                        : "#DC2626"
                    }
                  />
                  <Text
                    style={[
                      styles.toggleBtnText,
                      tipoMovimiento === "DAMOS_PRESTADO"
                        ? { color: "#FFFFFF" }
                        : { color: "#DC2626" },
                    ]}
                  >
                    Nosotros damos
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    tipoMovimiento === "RECIBIMOS_PRESTADO" &&
                      styles.toggleBtnGreen,
                  ]}
                  onPress={() => setTipoMovimiento("RECIBIMOS_PRESTADO")}
                  disabled={isBlocked}
                >
                  <Ionicons
                    name="arrow-down-circle-outline"
                    size={18}
                    color={
                      tipoMovimiento === "RECIBIMOS_PRESTADO"
                        ? "#FFFFFF"
                        : "#059669"
                    }
                  />
                  <Text
                    style={[
                      styles.toggleBtnText,
                      tipoMovimiento === "RECIBIMOS_PRESTADO"
                        ? { color: "#FFFFFF" }
                        : { color: "#059669" },
                    ]}
                  >
                    Nosotros recibimos
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Producto */}
            <View style={{ zIndex: 10 }}>
              <Text style={styles.label}>Producto *</Text>
              {productoSeleccionado ? (
                <View style={styles.selectedProductChip}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedProductChipName}>
                      {productoSeleccionado.nombre}
                    </Text>
                    <Text style={styles.selectedProductChipMeta}>
                      {formatTipoProducto(productoSeleccionado.tipo)} • Vacios:{" "}
                      {productoSeleccionado.stockActual}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setProductoSeleccionado(null)}
                    disabled={isBlocked}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={22}
                      color="#9CA3AF"
                    />
                  </TouchableOpacity>
                </View>
              ) : cargandoProductos ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#315762" />
                  <Text style={styles.loadingText}>Cargando...</Text>
                </View>
              ) : (
                <>
                  <TextInput
                    style={[
                      styles.input,
                      Platform.OS === "web" &&
                        ({ outlineStyle: "none" } as any),
                    ]}
                    placeholder="Buscar producto..."
                    placeholderTextColor="#9CA3AF"
                    value={searchProducto}
                    onChangeText={setSearchProducto}
                    editable={!isBlocked}
                    onFocus={() =>
                      setTimeout(
                        () =>
                          scrollRef.current?.scrollTo({
                            y: 450,
                            animated: true,
                          }),
                        100,
                      )
                    }
                  />
                  {searchProducto.trim().length > 0 && (
                    <View style={styles.productDropdown}>
                      <ScrollView
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="always"
                      >
                        {productosFiltrados.slice(0, 5).length > 0 ? (
                          productosFiltrados.slice(0, 5).map((p) => (
                            <TouchableOpacity
                              key={p.id}
                              style={styles.productDropdownItem}
                              onPress={() => {
                                setProductoSeleccionado(p);
                                setSearchProducto("");
                              }}
                            >
                              <Text style={styles.productDropdownName}>
                                {p.nombre}
                              </Text>
                              <Text style={styles.productDropdownMeta}>
                                {formatTipoProducto(p.tipo)} • Stock Vacío:{" "}
                                {p.stockActual}
                              </Text>
                            </TouchableOpacity>
                          ))
                        ) : (
                          <Text style={styles.noResults}>Sin resultados</Text>
                        )}
                      </ScrollView>
                    </View>
                  )}
                </>
              )}
            </View>

            {/* Cantidad */}
            <View>
              <Text style={styles.label}>Cantidad *</Text>
              <TextInput
                style={[
                  styles.input,
                  stockExcedido && { borderColor: "#DC2626" },
                  Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                ]}
                placeholder="1"
                placeholderTextColor="#9CA3AF"
                value={cantidad}
                onChangeText={(t) => setCantidad(t.replace(/[^0-9]/g, ""))}
                keyboardType="number-pad"
                editable={!isBlocked}
              />
              {productoSeleccionado && (
                <Text
                  style={{
                    fontSize: 12,
                    marginTop: 4,
                    color: stockExcedido ? "#DC2626" : "#6B7280",
                  }}
                >
                  {stockExcedido
                    ? "La cantidad supera el stock de envases vacíos."
                    : `Stock vacío disponible: ${productoSeleccionado.stockActual} unidades`}
                </Text>
              )}
            </View>

            {/* Observaciones */}
            <View>
              <Text style={styles.label}>Observaciones</Text>
              <TextInput
                style={[
                  styles.input,
                  styles.inputMultiline,
                  Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                ]}
                placeholder="Notas adicionales (opcional)"
                placeholderTextColor="#9CA3AF"
                value={observaciones}
                onChangeText={setObservaciones}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!isBlocked}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer */}
      <View style={styles.footer}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={styles.btnCancelar}
            onPress={() => router.replace("/(admin)/prestamos-envases" as any)}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btnGuardar, btnDisabled && styles.btnDisabled]}
            onPress={guardarPrestamo}
            disabled={btnDisabled}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                <Text style={styles.btnGuardarText}>Registrar</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Toast */}
      {showToast && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastContainer,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.toastContent}>
            <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
            <Text style={styles.toastText}>
              Préstamo registrado correctamente
            </Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F4F6", paddingTop: 40 },
  header: {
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
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#111827" },
  scrollContent: { paddingBottom: 120 },
  formInner: { padding: 16, gap: 18 },
  formInnerPC: { maxWidth: 700, alignSelf: "center", width: "100%" },
  label: { fontSize: 14, fontWeight: "600", color: "#374151", marginBottom: 8 },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
  },
  inputMultiline: { height: 80, textAlignVertical: "top" },
  inputError: {
    fontSize: 12,
    color: "#DC2626",
    marginTop: 4,
    fontWeight: "500",
  },
  toggleRow: { flexDirection: "row", gap: 10 },
  toggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingVertical: 12,
  },
  toggleBtnActive: { backgroundColor: "#315762", borderColor: "#315762" },
  toggleBtnRed: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  toggleBtnGreen: { backgroundColor: "#059669", borderColor: "#059669" },
  toggleBtnText: { fontSize: 13, fontWeight: "600", color: "#315762" },
  toggleBtnTextActive: { color: "#FFFFFF" },
  selectedProductChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  selectedProductChipName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  selectedProductChipMeta: { fontSize: 12, color: "#6B7280", marginTop: 3 },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
  },
  loadingText: { fontSize: 13, color: "#6B7280" },
  productDropdown: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    maxHeight: 260,
    marginTop: 4,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  productDropdownItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  productDropdownName: { fontSize: 14, fontWeight: "600", color: "#111827" },
  productDropdownMeta: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  noResults: {
    padding: 14,
    textAlign: "center",
    color: "#9CA3AF",
    fontSize: 13,
  },
  footer: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  footerInner: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  footerInnerPC: { maxWidth: 700, alignSelf: "center", width: "100%" },
  btnCancelar: {
    flex: 1,
    backgroundColor: "#E5E7EB",
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
  },
  btnCancelarText: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
  btnGuardar: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#10B981",
    borderRadius: 8,
    paddingVertical: 14,
  },
  btnDisabled: { opacity: 0.6 },
  btnGuardarText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  toastContainer: {
    position: "absolute",
    top: 0,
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
    backgroundColor: "#059669",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    maxWidth: 380,
    width: "100%",
  },
  toastText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF", flex: 1 },
});

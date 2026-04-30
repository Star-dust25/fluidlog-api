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
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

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
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const inactivePrimary = isDark ? colors.textOnPrimary : colors.primary;
  const inactiveDamos = isDark ? colors.textOnPrimary : colors.error;
  const inactiveRecibimos = isDark ? colors.textOnPrimary : colors.success;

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
          <Ionicons name="arrow-back" size={24} color={colors.text} />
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
                        color={
                          tipoEntidad === tipo
                            ? colors.textOnPrimary
                            : inactivePrimary
                        }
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
                    borderColor: colors.error,
                    borderWidth: 1.5,
                  },
                  Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                ]}
                placeholder="Nombre del cliente o negocio"
                placeholderTextColor={colors.tabInactive}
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
                              color={colors.tabInactive}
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
                        ? colors.textOnPrimary
                        : inactiveDamos
                    }
                  />
                  <Text
                    style={[
                      styles.toggleBtnText,
                      tipoMovimiento === "DAMOS_PRESTADO"
                        ? { color: colors.textOnPrimary }
                        : { color: inactiveDamos },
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
                        ? colors.textOnPrimary
                        : inactiveRecibimos
                    }
                  />
                  <Text
                    style={[
                      styles.toggleBtnText,
                      tipoMovimiento === "RECIBIMOS_PRESTADO"
                        ? { color: colors.textOnPrimary }
                        : { color: inactiveRecibimos },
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
                      color={colors.tabInactive}
                    />
                  </TouchableOpacity>
                </View>
              ) : cargandoProductos ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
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
                    placeholderTextColor={colors.tabInactive}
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
                placeholderTextColor={colors.tabInactive}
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
                    color: stockExcedido ? colors.error : colors.textMuted,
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
                placeholderTextColor={colors.tabInactive}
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
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={colors.textOnPrimary}
                />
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
            <Ionicons
              name="checkmark-circle"
              size={22}
              color={colors.textOnPrimary}
            />
            <Text style={styles.toastText}>
              Préstamo registrado correctamente
            </Text>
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

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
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
    headerTitle: { fontSize: 20, fontWeight: "bold", color: textPrimary },
    scrollContent: { paddingBottom: 160 },
    formInner: { padding: 16, gap: 18 },
    formInnerPC: { maxWidth: 700, alignSelf: "center", width: "100%" },
    label: {
      fontSize: 14,
      fontWeight: "600",
      color: textSecondary,
      marginBottom: 8,
    },
    input: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: textPrimary,
    },
    inputMultiline: { height: 80, textAlignVertical: "top" },
    inputError: {
      fontSize: 12,
      color: c.error,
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
      backgroundColor: c.surface,
      borderWidth: 2,
      borderColor: c.border,
      borderRadius: 8,
      paddingVertical: 12,
    },
    toggleBtnActive: { backgroundColor: c.primary, borderColor: c.primary },
    toggleBtnRed: { backgroundColor: c.error, borderColor: c.error },
    toggleBtnGreen: { backgroundColor: c.success, borderColor: c.success },
    toggleBtnText: { fontSize: 13, fontWeight: "600", color: actionText },
    toggleBtnTextActive: { color: c.textOnPrimary },
    selectedProductChip: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      padding: 12,
      gap: 8,
    },
    selectedProductChipName: {
      fontSize: 16,
      fontWeight: "700",
      color: textPrimary,
    },
    selectedProductChipMeta: { fontSize: 12, color: textMuted, marginTop: 3 },
    loadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 12,
    },
    loadingText: { fontSize: 13, color: textMuted },
    productDropdown: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      maxHeight: 260,
      marginTop: 4,
      elevation: 4,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 3,
    },
    productDropdownItem: {
      padding: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    productDropdownName: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
    },
    productDropdownMeta: { fontSize: 12, color: textMuted, marginTop: 2 },
    noResults: {
      padding: 14,
      textAlign: "center",
      color: c.tabInactive,
      fontSize: 13,
    },
    footer: {
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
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
      backgroundColor: c.surfaceAlt,
      borderRadius: 8,
      paddingVertical: 14,
      alignItems: "center",
    },
    btnCancelarText: { fontSize: 15, fontWeight: "600", color: textMuted },
    btnGuardar: {
      flex: 2,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.success,
      borderRadius: 8,
      paddingVertical: 14,
    },
    btnDisabled: { opacity: 0.6 },
    btnGuardarText: { fontSize: 15, fontWeight: "600", color: c.textOnPrimary },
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
      backgroundColor: c.success,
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
  });
};

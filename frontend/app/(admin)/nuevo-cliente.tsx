import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AlContadoIcon, ACreditoIcon } from "@/components/ui/custom-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { router, useFocusEffect } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import { ThemePalette } from "@/constants/colors";

interface Cliente {
  id: number;
  nombreCompleto: string;
}

interface ClienteCredito {
  id: number;
  nombre: string;
  telefono: string;
}

const noOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {};

export default function NuevoClienteScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const [tipoClienteNuevo, setTipoClienteNuevo] = useState<
    "CONTADO" | "CREDITO"
  >("CONTADO");
  const [clienteNombreCompleto, setClienteNombreCompleto] = useState("");
  const [clienteTelefono, setClienteTelefono] = useState("");
  const [clienteCreditoNombre, setClienteCreditoNombre] = useState("");
  const [clienteCreditoTelefono, setClienteCreditoTelefono] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [clientes, setClientes] = useState<
    { id: number; nombreCompleto: string }[]
  >([]);

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    cargarClientes();
  }, []);

  useEffect(() => {
    if (showToast) {
      slideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.delay(2200),
      ]).start(() => {
        setShowToast(false);
        router.replace("/(admin)/personal" as any);
      });
    }
  }, [showToast]);

  const cargarClientes = async () => {
    try {
      const [dataNormales, dataCredito] = await Promise.all([
        apiClient<Cliente[]>(API_ENDPOINTS.CLIENTES),
        apiClient<ClienteCredito[]>(API_ENDPOINTS.CLIENTES_CREDITO),
      ]);
      const todos = [
        ...dataNormales.map((c) => ({
          id: c.id,
          nombreCompleto: c.nombreCompleto,
        })),
        ...dataCredito.map((c) => ({
          id: c.id,
          nombreCompleto: c.nombre,
        })),
      ];
      setClientes(todos);
    } catch {}
  };

  const nombreDuplicado = useMemo(() => {
    const nombre =
      tipoClienteNuevo === "CREDITO"
        ? clienteCreditoNombre
        : clienteNombreCompleto;
    const trimmed = nombre.trim();
    if (!trimmed) return false;
    const norm = (s: string) =>
      (s || "")
        .split(" ")
        .filter((p) => p !== "-" && p.toLowerCase() !== "na")
        .join("")
        .toLowerCase();
    const normInput = norm(trimmed);
    return clientes.some((c) => norm(c.nombreCompleto) === normInput);
  }, [clienteNombreCompleto, clienteCreditoNombre, tipoClienteNuevo, clientes]);

  const puedeGuardarCliente = useMemo(() => {
    if (nombreDuplicado) return false;
    if (tipoClienteNuevo === "CREDITO")
      return (
        clienteCreditoNombre.trim().length > 0 &&
        clienteCreditoTelefono.length === 9
      );
    return (
      clienteNombreCompleto.trim().length > 0 &&
      (clienteTelefono === "" || clienteTelefono.length === 9)
    );
  }, [
    tipoClienteNuevo,
    clienteCreditoNombre,
    clienteCreditoTelefono,
    clienteNombreCompleto,
    clienteTelefono,
    nombreDuplicado,
  ]);

  const limpiarFormularioCliente = () => {
    setTipoClienteNuevo("CONTADO");
    setClienteNombreCompleto("");
    setClienteTelefono("");
    setClienteCreditoNombre("");
    setClienteCreditoTelefono("");
    setGuardando(false);
    setExitoso(false);
  };

  useFocusEffect(
    useCallback(() => {
      limpiarFormularioCliente();
      cargarClientes();
    }, []),
  );

  const crearCliente = async () => {
    if (tipoClienteNuevo === "CREDITO") {
      if (!clienteCreditoNombre.trim() || clienteCreditoTelefono.length !== 9)
        return;
      setGuardando(true);
      try {
        await apiClient(API_ENDPOINTS.CLIENTES_CREDITO, {
          method: "POST",
          body: {
            nombre: clienteCreditoNombre.trim(),
            telefono: clienteCreditoTelefono.trim(),
          },
        });
        limpiarFormularioCliente();
        setExitoso(true);
        setShowToast(true);
      } catch (e: any) {
        Alert.alert(
          "Error",
          e.message || "No se pudo registrar el cliente a crédito",
        );
      } finally {
        setGuardando(false);
      }
      return;
    }
    if (!clienteNombreCompleto.trim()) return;
    setGuardando(true);
    try {
      await apiClient(API_ENDPOINTS.CLIENTES, {
        method: "POST",
        body: {
          dni: null,
          nombres: clienteNombreCompleto.trim(),
          apellidoPaterno: "NA",
          apellidoMaterno: "NA",
          telefono: clienteTelefono || "000000000",
        },
      });
      limpiarFormularioCliente();
      setExitoso(true);
      setShowToast(true);
    } catch (e: any) {
      Alert.alert("Error", e.message || "No se pudo registrar el cliente");
    } finally {
      setGuardando(false);
    }
  };

  const isBlocked = guardando || exitoso;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            limpiarFormularioCliente();
            router.replace("/(admin)/personal" as any);
          }}
          style={[styles.backButton, isBlocked && { opacity: 0.6 }]}
          disabled={isBlocked}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={isBlocked ? colors.textMuted : colors.text}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nuevo Cliente</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          <View style={styles.tipoClienteContainer}>
            <Text style={styles.tipoClienteLabel}>Tipo de Cliente:</Text>
            <View style={styles.tipoClienteButtons}>
              <TouchableOpacity
                style={[
                  styles.tipoClienteButton,
                  tipoClienteNuevo === "CONTADO" &&
                    styles.tipoClienteButtonActive,
                ]}
                onPress={() => setTipoClienteNuevo("CONTADO")}
                disabled={isBlocked}
              >
                <AlContadoIcon
                  size={18}
                  color={tipoClienteNuevo === "CONTADO" ? (isDark ? "#000" : "#fff") : colors.primary}
                />
                <Text
                  style={[
                    styles.tipoClienteButtonText,
                    tipoClienteNuevo === "CONTADO" &&
                      styles.tipoClienteButtonTextActive,
                  ]}
                >
                  Al Contado
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tipoClienteButton,
                  tipoClienteNuevo === "CREDITO" &&
                    styles.tipoClienteButtonActive,
                ]}
                onPress={() => setTipoClienteNuevo("CREDITO")}
                disabled={isBlocked}
              >
                <ACreditoIcon
                  size={18}
                  color={tipoClienteNuevo === "CREDITO" ? (isDark ? "#000" : "#fff") : colors.primary}
                />
                <Text
                  style={[
                    styles.tipoClienteButtonText,
                    tipoClienteNuevo === "CREDITO" &&
                      styles.tipoClienteButtonTextActive,
                  ]}
                >
                  A Crédito
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {tipoClienteNuevo === "CONTADO" && (
            <View style={styles.formContainer}>
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Nombre / Entidad *</Text>
                <TextInput
                  style={[
                    styles.formInput,
                    nombreDuplicado && { borderColor: "#DC2626" },
                    noOutline,
                  ]}
                  value={clienteNombreCompleto}
                  onChangeText={setClienteNombreCompleto}
                  placeholder="Ej: Tony Stark / Stark Industries"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  editable={!isBlocked}
                />
                <Text
                  style={{
                    color: "#DC2626",
                    fontSize: 12,
                    marginTop: 4,
                    opacity: nombreDuplicado ? 1 : 0,
                  }}
                >
                  Este cliente ya está registrado.
                </Text>
              </View>
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Teléfono (Opcional)</Text>
                <TextInput
                  style={[styles.formInput, noOutline]}
                  value={clienteTelefono}
                  onChangeText={(text) =>
                    setClienteTelefono(text.replace(/[^0-9]/g, ""))
                  }
                  placeholder="Ej: 987654321"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={9}
                  editable={!isBlocked}
                />
              </View>
            </View>
          )}

          {tipoClienteNuevo === "CREDITO" && (
            <View style={styles.formContainer}>
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Nombre / Entidad *</Text>
                <TextInput
                  style={[
                    styles.formInput,
                    nombreDuplicado && { borderColor: "#DC2626" },
                    noOutline,
                  ]}
                  value={clienteCreditoNombre}
                  onChangeText={setClienteCreditoNombre}
                  placeholder="Ej: Bruce Wayne / Wayne Enterprises"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  editable={!isBlocked}
                />
                <Text
                  style={{
                    color: "#DC2626",
                    fontSize: 12,
                    marginTop: 4,
                    opacity: nombreDuplicado ? 1 : 0,
                  }}
                >
                  Este cliente ya está registrado.
                </Text>
              </View>
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Teléfono (WhatsApp) *</Text>
                <TextInput
                  style={[styles.formInput, noOutline]}
                  value={clienteCreditoTelefono}
                  onChangeText={(text) =>
                    setClienteCreditoTelefono(text.replace(/[^0-9]/g, ""))
                  }
                  placeholder="Ej: 987654321"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={9}
                  editable={!isBlocked}
                />
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.5 }]}
            onPress={() => {
              limpiarFormularioCliente();
              router.replace("/(admin)/personal" as any);
            }}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btnGuardar,
              (!puedeGuardarCliente || isBlocked) && styles.btnGuardarDisabled,
            ]}
            onPress={crearCliente}
            disabled={!puedeGuardarCliente || isBlocked}
          >
            {guardando ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Text style={styles.btnGuardarText}>Guardar</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {showToast && (
        <Animated.View
          style={[styles.toastContainer, { transform: [{ translateY: slideAnim }] }]}
        >
          <Ionicons name="checkmark-circle" size={24} color={colors.textOnPrimary} />
          <Text style={styles.toastText}>Cliente registrado correctamente</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (c: ThemePalette, isDark: boolean) => {
  const textPrimary = c.text;
  const textSecondary = c.textSecondary;
  const highlightColor = c.primary;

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
      borderBottomColor: c.divider,
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 20, fontWeight: "bold", color: textPrimary },
    scroll: { flex: 1 },
    scrollContent: {},
    formInner: { padding: 16, gap: 12 },
    formInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    tipoClienteContainer: {
      marginBottom: 4,
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    tipoClienteLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: textSecondary,
      marginBottom: 12,
    },
    tipoClienteButtons: { flexDirection: "row", gap: 12 },
    tipoClienteButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: highlightColor,
      backgroundColor: "transparent",
    },
    tipoClienteButtonActive: { backgroundColor: highlightColor },
    tipoClienteButtonText: { fontSize: 14, fontWeight: "600", color: highlightColor },
    tipoClienteButtonTextActive: { color: c.textOnPrimary },
    formContainer: { marginBottom: 20 },
    formField: { marginBottom: 16 },
    formLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: textSecondary,
      marginBottom: 8,
    },
    formInput: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 16,
      color: textPrimary,
      backgroundColor: c.surface,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: c.divider,
      backgroundColor: c.surface,
      padding: 16,
    },
    footerInner: { flexDirection: "row", gap: 12 },
    footerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    btnCancelar: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: c.border,
    },
    btnCancelarText: { fontSize: 15, fontWeight: "600", color: textSecondary },
    btnGuardar: {
      flex: 2,
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: highlightColor,
    },
    btnGuardarDisabled: { backgroundColor: c.borderStrong, opacity: 0.5 },
    btnGuardarText: { fontSize: 15, fontWeight: "700", color: c.textOnPrimary },
    toastContainer: {
      position: "absolute",
      top: 16,
      alignSelf: "center",
      backgroundColor: c.success,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 24,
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
    toastText: { color: c.textOnPrimary, fontSize: 15, fontWeight: "600" },
  });
};

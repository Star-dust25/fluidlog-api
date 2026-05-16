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
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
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

export default function EditarClienteScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{
    id: string;
    tipo: "NORMAL" | "CREDITO";
    nombreCompleto: string;
    telefono: string;
  }>();

  const isCredito = params.tipo === "CREDITO";

  const limpiarNombreDisplay = (nombre: string): string =>
    (nombre || "")
      .split(" ")
      .filter(
        (p) =>
          p !== "-" && p.toLowerCase() !== "na" && p.toLowerCase() !== "null",
      )
      .join(" ")
      .trim();

  const [clienteNombreCompleto, setClienteNombreCompleto] = useState(
    limpiarNombreDisplay(params.nombreCompleto ?? "")
  );
  const [clienteTelefono, setClienteTelefono] = useState(params.telefono ?? "");
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [clientes, setClientes] = useState<{ id: number; nombreCompleto: string; tipo: "NORMAL" | "CREDITO" }[]>([]);

  const [editOriginal, setEditOriginal] = useState({
    nombreCompleto: params.nombreCompleto ?? "",
    telefono: params.telefono ?? "",
  });

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    cargarClientes();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const orig = {
        nombreCompleto: limpiarNombreDisplay(params.nombreCompleto ?? ""),
        telefono: params.telefono ?? "",
      };
      setEditOriginal(orig);
      setClienteNombreCompleto(orig.nombreCompleto);
      setClienteTelefono(orig.telefono);
      setGuardando(false);
      setExitoso(false);
      setShowToast(false);
      slideAnim.setValue(-100);
    }, [params.id, params.tipo, params.nombreCompleto, params.telefono]),
  );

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
          tipo: "NORMAL" as const,
        })),
        ...dataCredito.map((c) => ({
          id: c.id,
          nombreCompleto: c.nombre,
          tipo: "CREDITO" as const,
        })),
      ];
      setClientes(todos);
    } catch { }
  };

  const nombreDuplicado = useMemo(() => {
    const trimmed = clienteNombreCompleto.trim();
    if (!trimmed || trimmed === editOriginal.nombreCompleto) return false;
    const norm = (s: string) =>
      (s || "")
        .split(" ")
        .filter((p) => p !== "-" && p.toLowerCase() !== "na")
        .join("")
        .toLowerCase();
    const normInput = norm(trimmed);
    return clientes.some((c) => norm(c.nombreCompleto) === normInput && !(c.id.toString() === params.id && c.tipo === params.tipo));
  }, [clienteNombreCompleto, clientes, editOriginal.nombreCompleto, params.id, params.tipo]);

  const hayEdicionesPendientes = useMemo(() => {
    return (
      clienteNombreCompleto.trim() !== editOriginal.nombreCompleto ||
      clienteTelefono.trim() !== editOriginal.telefono
    );
  }, [clienteNombreCompleto, clienteTelefono, editOriginal]);

  const puedeGuardarCliente = useMemo(() => {
    if (!hayEdicionesPendientes || nombreDuplicado) return false;
    if (isCredito)
      return (
        clienteNombreCompleto.trim().length > 0 &&
        clienteTelefono.length === 9
      );
    return (
      clienteNombreCompleto.trim().length > 0 &&
      (clienteTelefono === "" || clienteTelefono.length === 9)
    );
  }, [isCredito, clienteNombreCompleto, clienteTelefono, nombreDuplicado, hayEdicionesPendientes]);

  const guardarEdicion = async () => {
    if (!params.id) {
      Alert.alert("Error", "No se encontró el ID del cliente");
      return;
    }

    if (isCredito) {
      if (!clienteNombreCompleto.trim() || clienteTelefono.length !== 9) return;
      setGuardando(true);
      try {
        await apiClient(`${API_ENDPOINTS.CLIENTES_CREDITO}/${params.id}`, {
          method: "PUT",
          body: {
            nombre: clienteNombreCompleto.trim(),
            telefono: clienteTelefono.trim(),
          },
        });
        setExitoso(true);
        setShowToast(true);
      } catch (e: any) {
        Alert.alert(
          "Error",
          e.message || "No se pudo actualizar el cliente a crédito",
        );
      } finally {
        setGuardando(false);
      }
    } else {
      if (!clienteNombreCompleto.trim()) return;
      setGuardando(true);
      try {
        await apiClient(`${API_ENDPOINTS.CLIENTES}/${params.id}`, {
          method: "PUT",
          body: {
            dni: null,
            nombres: clienteNombreCompleto.trim(),
            apellidoPaterno: "NA",
            apellidoMaterno: "NA",
            telefono: clienteTelefono || "000000000",
          },
        });
        setExitoso(true);
        setShowToast(true);
      } catch (e: any) {
        Alert.alert(
          "Error",
          e.message || "No se pudo actualizar el cliente al contado",
        );
      } finally {
        setGuardando(false);
      }
    }

    if (showToast) {
    }
  };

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
        router.replace("/(admin)/personal" as any);
      });
    }
  }, [showToast]);

  const isBlocked = guardando || exitoso;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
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
        <Text style={styles.headerTitle}>Editar Cliente</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          <View style={styles.formSection}>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Nombre Completo *</Text>
              <TextInput
                style={[
                  styles.formInput,
                  nombreDuplicado && { borderColor: "#DC2626" },
                  noOutline,
                ]}
                value={clienteNombreCompleto}
                onChangeText={setClienteNombreCompleto}
                placeholder="Ej: Juan Pérez"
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

            <View style={[styles.formField, { marginTop: -8 }]}>
              <Text style={styles.formLabel}>
                {isCredito ? "Teléfono *" : "Teléfono (opcional)"}
              </Text>
              <TextInput
                style={[styles.formInput, noOutline]}
                value={clienteTelefono}
                onChangeText={(text) =>
                  setClienteTelefono(text.replace(/[^0-9]/g, ""))
                }
                placeholder="Ej: 987654321"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                maxLength={9}
                editable={!isBlocked}
              />
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.5 }]}
            onPress={() => {
              router.replace("/(admin)/personal" as any);
            }}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btnGuardar,
              (isBlocked || !puedeGuardarCliente) && styles.btnGuardarDisabled,
            ]}
            onPress={guardarEdicion}
            disabled={isBlocked || !puedeGuardarCliente}
          >
            {guardando ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Text style={styles.btnGuardarText}>Guardar Cambios</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {showToast && (
        <Animated.View
          style={[styles.toastContainer, { transform: [{ translateY: slideAnim }] }]}
        >
          <Ionicons name="checkmark-circle" size={24} color={colors.textOnPrimary} />
          <Text style={styles.toastText}>
            Cliente actualizado correctamente
          </Text>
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
    formSection: { marginBottom: 20 },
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

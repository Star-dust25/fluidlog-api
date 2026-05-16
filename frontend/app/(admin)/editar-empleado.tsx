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

interface Empleado {
  id: number;
  dni: string;
  nombreCompleto: string;
  telefono: string;
  sueldo: number;
  activo: boolean;
}

const limpiarNombreDisplay = (nombre: string): string =>
  (nombre || "")
    .split(" ")
    .filter(
      (p) =>
        p !== "-" && p.toLowerCase() !== "na" && p.toLowerCase() !== "null",
    )
    .join(" ")
    .trim();

const noOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {};

export default function EditarEmpleadoScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{
    id: string;
    nombreCompleto: string;
    dni: string;
    telefono: string;
    sueldo: string;
  }>();

  const [empleadoNombreCompleto, setEmpleadoNombreCompleto] = useState(
    limpiarNombreDisplay(params.nombreCompleto ?? "")
  );
  const [empleadoDni, setEmpleadoDni] = useState(params.dni ?? "");
  const [empleadoTelefono, setEmpleadoTelefono] = useState(params.telefono ?? "");
  const [empleadoSueldo, setEmpleadoSueldo] = useState(params.sueldo ?? "");
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);

  const [editOriginal, setEditOriginal] = useState({
    nombreCompleto: limpiarNombreDisplay(params.nombreCompleto ?? ""),
    dni: params.dni ?? "",
    telefono: params.telefono ?? "",
    sueldo: params.sueldo ?? "",
  });

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    cargarEmpleados();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const orig = {
        nombreCompleto: limpiarNombreDisplay(params.nombreCompleto ?? ""),
        dni: params.dni ?? "",
        telefono: params.telefono ?? "",
        sueldo: params.sueldo ?? "",
      };
      setEditOriginal(orig);
      setEmpleadoNombreCompleto(orig.nombreCompleto);
      setEmpleadoDni(orig.dni);
      setEmpleadoTelefono(orig.telefono);
      setEmpleadoSueldo(orig.sueldo);
      setGuardando(false);
      setExitoso(false);
      setShowToast(false);
      slideAnim.setValue(-100);
    }, [params.id, params.nombreCompleto, params.dni, params.telefono, params.sueldo]),
  );

  const cargarEmpleados = async () => {
    try {
      const data = await apiClient<Empleado[]>(API_ENDPOINTS.EMPLEADOS);
      setEmpleados(data);
    } catch {}
  };

  const empleadoNombreDuplicado = useMemo(() => {
    const trimmed = empleadoNombreCompleto.trim();
    if (!trimmed || trimmed === editOriginal.nombreCompleto) return false;
    const norm = (s: string) =>
      limpiarNombreDisplay(s).toLowerCase().replace(/\s+/g, "");
    return empleados.some((e) => norm(e.nombreCompleto) === norm(trimmed) && e.id.toString() !== params.id);
  }, [empleadoNombreCompleto, empleados, editOriginal.nombreCompleto, params.id]);

  const empleadoDniDuplicado = useMemo(() => {
    const dni = empleadoDni.trim();
    if (!dni || dni.length !== 8 || dni === editOriginal.dni) return false;
    return empleados.some((e) => e.dni === dni && e.id.toString() !== params.id);
  }, [empleadoDni, empleados, editOriginal.dni, params.id]);

  const hayEdicionesPendientes = useMemo(() => {
    return (
      empleadoNombreCompleto.trim() !== editOriginal.nombreCompleto ||
      empleadoDni.trim() !== editOriginal.dni ||
      empleadoTelefono.trim() !== editOriginal.telefono ||
      parseFloat(empleadoSueldo || "0") !== parseFloat(editOriginal.sueldo || "0")
    );
  }, [empleadoNombreCompleto, empleadoDni, empleadoTelefono, empleadoSueldo, editOriginal]);

  const puedeGuardar =
    hayEdicionesPendientes &&
    !empleadoNombreDuplicado &&
    !empleadoDniDuplicado &&
    empleadoNombreCompleto.trim().length > 0 &&
    empleadoDni.length === 8 &&
    empleadoSueldo.trim().length > 0 &&
    parseFloat(empleadoSueldo) > 0 &&
    (empleadoTelefono === "" || empleadoTelefono.length === 9);

  const guardarEdicion = async () => {
    if (!empleadoNombreCompleto.trim()) {
      Alert.alert("Error", "El nombre es obligatorio");
      return;
    }
    if (!empleadoDni || empleadoDni.length !== 8) {
      Alert.alert("Error", "El DNI es obligatorio y debe tener 8 dígitos");
      return;
    }
    if (!empleadoSueldo) {
      Alert.alert("Error", "El sueldo es obligatorio");
      return;
    }
    if (empleadoTelefono && empleadoTelefono.length !== 9) {
      Alert.alert("Error", "El teléfono debe tener 9 dígitos");
      return;
    }
    const sueldo = parseFloat(empleadoSueldo);
    if (isNaN(sueldo) || sueldo <= 0) {
      Alert.alert("Error", "Ingresa un sueldo válido mayor a 0");
      return;
    }
    if (!params.id) {
      Alert.alert("Error", "No se encontró el ID del empleado");
      return;
    }
    setGuardando(true);
    try {
      await apiClient(`${API_ENDPOINTS.EMPLEADOS}/${params.id}`, {
        method: "PUT",
        body: {
          dni: empleadoDni,
          nombres: empleadoNombreCompleto.trim(),
          apellidoPaterno: "NA",
          apellidoMaterno: "NA",
          telefono: empleadoTelefono || null,
          sueldo,
        },
      });
      setExitoso(true);
      setShowToast(true);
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
    } catch (e: any) {
      Alert.alert("Error", e.message || "No se pudo actualizar el empleado");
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
        <Text style={styles.headerTitle}>Editar Empleado</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          <View style={styles.formContainer}>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Nombre Completo *</Text>
              <TextInput
                style={[
                  styles.formInput,
                  empleadoNombreDuplicado && { borderColor: "#DC2626" },
                  noOutline,
                ]}
                value={empleadoNombreCompleto}
                onChangeText={setEmpleadoNombreCompleto}
                placeholder="Ej: Harry Osborn"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
                editable={!isBlocked}
              />
              <Text
                style={{
                  color: "#DC2626",
                  fontSize: 12,
                  marginTop: 4,
                  opacity: empleadoNombreDuplicado ? 1 : 0,
                }}
              >
                Este empleado ya está registrado.
              </Text>
            </View>
            <View style={styles.formRow}>
              <View style={styles.formFieldHalf}>
                <Text style={styles.formLabel}>DNI *</Text>
                <TextInput
                  style={[
                    styles.formInput,
                    empleadoDniDuplicado && { borderColor: "#DC2626" },
                    noOutline,
                  ]}
                  value={empleadoDni}
                  onChangeText={(text) =>
                    setEmpleadoDni(text.replace(/[^0-9]/g, ""))
                  }
                  placeholder="8 dígitos"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  maxLength={8}
                  editable={!isBlocked}
                />
                <Text
                  style={{
                    color: "#DC2626",
                    fontSize: 12,
                    marginTop: 4,
                    opacity: empleadoDniDuplicado ? 1 : 0,
                  }}
                >
                  Este DNI ya está registrado.
                </Text>
              </View>
              <View style={styles.formFieldHalf}>
                <Text style={styles.formLabel}>Teléfono</Text>
                <TextInput
                  style={[styles.formInput, noOutline]}
                  value={empleadoTelefono}
                  onChangeText={(text) =>
                    setEmpleadoTelefono(text.replace(/[^0-9]/g, ""))
                  }
                  placeholder="Ej: 987654321"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  maxLength={9}
                  editable={!isBlocked}
                />
              </View>
            </View>
            <View style={[styles.formField, { marginTop: -8 }]}>
              <Text style={styles.formLabel}>Sueldo (S/) *</Text>
              <TextInput
                style={[styles.formInput, noOutline]}
                value={empleadoSueldo}
                onChangeText={(text) =>
                  setEmpleadoSueldo(text.replace(/[^0-9.]/g, ""))
                }
                placeholder="Ej: 1500.00"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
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
              (isBlocked || !puedeGuardar) && styles.btnGuardarDisabled,
            ]}
            onPress={guardarEdicion}
            disabled={isBlocked || !puedeGuardar}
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
            Empleado actualizado correctamente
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
    formContainer: { marginBottom: 20 },
    formRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
    formField: { marginBottom: 16 },
    formFieldHalf: { flex: 1 },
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

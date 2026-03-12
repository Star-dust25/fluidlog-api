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
import { router, useFocusEffect } from "expo-router";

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

export default function NuevoEmpleadoScreen() {
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const [empleadoNombreCompleto, setEmpleadoNombreCompleto] = useState("");
  const [empleadoDni, setEmpleadoDni] = useState("");
  const [empleadoTelefono, setEmpleadoTelefono] = useState("");
  const [empleadoSueldo, setEmpleadoSueldo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    cargarEmpleados();
  }, []);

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
        router.replace("/(admin)/personal" as any);
      });
    }
  }, [showToast]);

  const cargarEmpleados = async () => {
    try {
      const data = await apiClient<Empleado[]>(API_ENDPOINTS.EMPLEADOS);
      setEmpleados(data);
    } catch {}
  };

  const empleadoNombreDuplicado = useMemo(() => {
    const trimmed = empleadoNombreCompleto.trim();
    if (!trimmed) return false;
    const norm = (s: string) =>
      limpiarNombreDisplay(s).toLowerCase().replace(/\s+/g, "");
    return empleados.some((e) => norm(e.nombreCompleto) === norm(trimmed));
  }, [empleadoNombreCompleto, empleados]);

  const empleadoDniDuplicado = useMemo(() => {
    const dni = empleadoDni.trim();
    if (!dni || dni.length !== 8) return false;
    return empleados.some((e) => e.dni === dni);
  }, [empleadoDni, empleados]);

  const puedeGuardar =
    !empleadoNombreDuplicado &&
    !empleadoDniDuplicado &&
    empleadoNombreCompleto.trim().length > 0 &&
    empleadoDni.length === 8 &&
    empleadoSueldo.trim().length > 0 &&
    parseFloat(empleadoSueldo) > 0 &&
    (empleadoTelefono === "" || empleadoTelefono.length === 9);

  const limpiarFormularioEmpleado = () => {
    setEmpleadoNombreCompleto("");
    setEmpleadoDni("");
    setEmpleadoTelefono("");
    setEmpleadoSueldo("");
    setGuardando(false);
    setExitoso(false);
  };

  useFocusEffect(
    useCallback(() => {
      limpiarFormularioEmpleado();
    }, []),
  );

  const crearEmpleado = async () => {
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
    setGuardando(true);
    try {
      await apiClient(API_ENDPOINTS.EMPLEADOS, {
        method: "POST",
        body: {
          dni: empleadoDni,
          nombres: empleadoNombreCompleto.trim(),
          apellidoPaterno: "NA",
          apellidoMaterno: "NA",
          telefono: empleadoTelefono || null,
          sueldo,
        },
      });
      limpiarFormularioEmpleado();
      setExitoso(true);
      setShowToast(true);
    } catch (e: any) {
      Alert.alert("Error", e.message || "No se pudo registrar el empleado");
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
            limpiarFormularioEmpleado();
            router.replace("/(admin)/personal" as any);
          }}
          style={[styles.backButton, isBlocked && { opacity: 0.6 }]}
          disabled={isBlocked}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={isBlocked ? "#9CA3AF" : "#315762"}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nuevo Empleado</Text>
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
                placeholderTextColor="#9CA3AF"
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
                  placeholderTextColor="#9CA3AF"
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
                  placeholderTextColor="#9CA3AF"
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
                placeholderTextColor="#9CA3AF"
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
              limpiarFormularioEmpleado();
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
            onPress={crearEmpleado}
            disabled={isBlocked || !puedeGuardar}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.btnGuardarText}>Guardar</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {showToast && (
        <Animated.View
          style={[styles.toast, { transform: [{ translateY: slideAnim }] }]}
        >
          <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
          <Text style={styles.toastText}>
            Empleado registrado correctamente
          </Text>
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
    color: "#374151",
    marginBottom: 6,
  },
  formInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#FFFFFF",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    padding: 16,
  },
  footerInner: { flexDirection: "row", gap: 12 },
  footerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  btnCancelar: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  btnCancelarText: { fontSize: 15, fontWeight: "600", color: "#374151" },
  btnGuardar: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: "#315762",
  },
  btnGuardarDisabled: { backgroundColor: "#9CA3AF" },
  btnGuardarText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  toast: {
    position: "absolute",
    top: 0,
    alignSelf: "center",
    backgroundColor: "#10B981",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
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
  toastText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
});

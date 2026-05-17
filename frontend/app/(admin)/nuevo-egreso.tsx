import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  Animated,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  SafeAreaView,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/contexts/ThemeContext";
import { ThemePalette } from "@/constants/colors";

const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {};

const formatToYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatFechaAmigable = (d: Date): string =>
  d.toLocaleDateString("es-PE", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const limpiarNombre = (nombre: string): string =>
  nombre
    .split(" ")
    .filter((t) => t !== "NA" && t.toLowerCase() !== "null")
    .join(" ")
    .trim();

interface Empleado {
  id: number;
  nombreCompleto: string;
  dni: string;
  sueldo: number;
}

export default function NuevoEgresoScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [queryEmpleado, setQueryEmpleado] = useState("");
  const [mostrarEmpleados, setMostrarEmpleados] = useState(false);
  const [empleadoSel, setEmpleadoSel] = useState<Empleado | null>(null);
  const [loadingEmpleados, setLoadingEmpleados] = useState(false);
  
  const [monto, setMonto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const slideAnim = useRef(new Animated.Value(-100)).current;
  const scrollViewRef = useRef<ScrollView>(null);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web") {
      const styleId = "web-date-picker-fix";
      let styleTag = document.getElementById(styleId);
      if (!styleTag) {
        styleTag = document.createElement("style");
        styleTag.id = styleId;
        document.head.appendChild(styleTag);
      }
      styleTag.innerHTML = `
        input[type="date"]::-webkit-calendar-picker-indicator {
          filter: ${isDark ? "invert(1) brightness(2)" : "none"};
          cursor: pointer;
          padding: 2px;
          margin-right: 2px;
        }
      `;
    }
  }, [isDark, isDark]);

  useFocusEffect(
    React.useCallback(() => {
      resetFormulario();
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  const empleadosFiltrados = useMemo(() => {
    const q = queryEmpleado.trim().toLowerCase();
    if (!q) return [];
    return empleados
      .filter((e) => e.nombreCompleto.toLowerCase().includes(q))
      .slice(0, 6);
  }, [empleados, queryEmpleado]);

  const puedeGuardar = useMemo(() => {
    return empleadoSel !== null && parseFloat(monto || "0") > 0;
  }, [empleadoSel, monto]);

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
        router.back();
      });
    }
  }, [showToast]);

  useEffect(() => {
    cargarEmpleados();
  }, []);

  async function cargarEmpleados() {
    setLoadingEmpleados(true);
    try {
      const data = await apiClient<Empleado[]>(API_ENDPOINTS.EMPLEADOS_ACTIVOS);
      setEmpleados(data);
    } catch {
    } finally {
      setLoadingEmpleados(false);
    }
  }

  function seleccionarEmpleado(e: Empleado) {
    setEmpleadoSel(e);
    setQueryEmpleado(limpiarNombre(e.nombreCompleto));
    setMostrarEmpleados(false);
    setMonto(String(e.sueldo));
    borrarError("empleado");
  }

  function borrarError(key: string) {
    setErrores((prev) => {
      const n = { ...prev };
      delete n[key];
      return n;
    });
  }

  function validar(): boolean {
    const e: Record<string, string> = {};
    if (!empleadoSel) e.empleado = "Selecciona un empleado.";
    if (!monto || parseFloat(monto) <= 0) e.monto = "Ingresa un monto válido.";
    setErrores(e);
    return Object.keys(e).length === 0;
  }

  async function guardarEgreso() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    if (!validar()) {
      isSubmittingRef.current = false;
      return;
    }
    setGuardando(true);
    try {
      const now = new Date();
      const fechaISO = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      
      const payload: any = { 
        tipo: "SUELDO_EMPLEADO", 
        fechaEgreso: fechaISO,
        empleadoId: empleadoSel!.id,
        monto: parseFloat(monto)
      };
      
      if (descripcion.trim()) payload.descripcion = descripcion.trim();

      await apiClient(API_ENDPOINTS.EGRESOS, { method: "POST", body: payload });

      setExitoso(true);
      setShowToast(true);
    } catch (e: any) {
      Alert.alert("Error", e.message || "No se pudo guardar.");
    } finally {
      isSubmittingRef.current = false;
      setGuardando(false);
    }
  }

  function resetFormulario() {
    setFecha(new Date());
    setQueryEmpleado("");
    setMostrarEmpleados(false);
    setEmpleadoSel(null);
    setMonto("");
    setDescripcion("");
    setErrores({});
    setExitoso(false);
    setGuardando(false);
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            resetFormulario();
            router.back();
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
        <Text style={styles.headerTitle}>Registrar Sueldo</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="always"
      >
        <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          <View style={styles.formContainer}>
            
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Empleado *</Text>
              <View style={styles.autocompleteWrapper}>
                <View style={[styles.inputContainer, errores.empleado ? styles.inputError : null]}>
                  <TextInput
                    style={[styles.formInput, noOutline, { borderWidth: 0 }]}
                    value={queryEmpleado}
                    onChangeText={(t) => {
                      setQueryEmpleado(t);
                      setMostrarEmpleados(t.length > 0);
                      if (!t) {
                        setEmpleadoSel(null);
                        setMonto("");
                      }
                      borrarError("empleado");
                    }}
                    placeholder="Buscar empleado"
                    placeholderTextColor={colors.textMuted}
                    editable={!isBlocked}
                  />
                </View>
                {errores.empleado && <Text style={styles.errorText}>{errores.empleado}</Text>}
                
                {mostrarEmpleados && empleadosFiltrados.length > 0 && (
                  <View style={styles.dropdown}>
                    {empleadosFiltrados.map((e) => (
                      <TouchableOpacity
                        key={e.id}
                        style={styles.dropdownItem}
                        onPress={() => seleccionarEmpleado(e)}
                      >
                        <Text style={styles.dropdownText}>{limpiarNombre(e.nombreCompleto)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            </View>

            <View style={esPC ? styles.formRow : null}>
              <View style={[styles.formField, esPC && { flex: 1 }]}>
                <Text style={styles.formLabel}>Monto del Sueldo (S/) *</Text>
                <TextInput
                  style={[styles.formInput, errores.monto ? { borderColor: "#DC2626" } : null, noOutline]}
                  value={monto}
                  onChangeText={(t) => {
                    let clean = t.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
                    if (clean.length > 1 && clean.startsWith("0") && clean[1] !== ".") {
                      clean = clean.substring(1);
                    }
                    setMonto(clean);
                    borrarError("monto");
                  }}
                  placeholder="Ej: 1500.00"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  editable={!isBlocked}
                />
                {errores.monto && <Text style={styles.errorText}>{errores.monto}</Text>}
              </View>

              <View style={[styles.formField, esPC && { flex: 1 }]}>
                <Text style={styles.formLabel}>Fecha</Text>
                {Platform.OS === "web" ? (
                  <View style={styles.datePickerWeb}>
                    <input
                      type="date"
                      value={formatToYMD(fecha)}
                      onChange={(e: any) => {
                        const now = new Date();
                        const selected = new Date(e.target.value + "T00:00:00");
                        selected.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
                        setFecha(selected);
                      }}
                      style={{
                        ...styles.formInput,
                        flex: 1,
                        width: "100%",
                        border: "none",
                        outline: "none",
                        backgroundColor: "transparent",
                      } as any}
                      disabled={isBlocked}
                    />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={[styles.formInput, styles.dateButton, isBlocked && { opacity: 0.6 }]}
                      onPress={() => !isBlocked && setShowDatePicker(true)}
                      disabled={isBlocked}
                    >
                      <Text style={[styles.dateButtonText, { color: colors.text }]}>
                        {formatFechaAmigable(fecha)}
                      </Text>
                      <Ionicons name="calendar-outline" size={20} color={isDark ? "#FFFFFF" : colors.primary} />
                    </TouchableOpacity>
                    {showDatePicker && (
                      <DateTimePicker
                        value={fecha}
                        mode="date"
                        display="default"
                        onChange={(_: any, d?: Date) => {
                          setShowDatePicker(false);
                          if (d) {
                            const now = new Date();
                            d.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
                            setFecha(d);
                          }
                        }}
                      />
                    )}
                  </>
                )}
              </View>
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Descripción <Text style={styles.opcional}>(opcional)</Text></Text>
              <TextInput
                style={[styles.formInput, styles.inputMultiline, noOutline]}
                value={descripcion}
                onChangeText={setDescripcion}
                placeholder="Ej: Pago de semana del 10 al 16 de Mayo"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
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
              resetFormulario();
              router.back();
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
            onPress={guardarEgreso}
            disabled={isBlocked || !puedeGuardar}
          >
            {guardando ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Text style={styles.btnGuardarText}>Registrar Sueldo</Text>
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
            Sueldo registrado correctamente
          </Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

function createStyles(c: ThemePalette, isDark: boolean) {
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
    headerTitle: { fontSize: 20, fontWeight: "bold", color: c.text },
    scroll: { flex: 1 },
    scrollContent: {},
    formInner: { padding: 16, gap: 12 },
    formInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%", paddingVertical: 24 },
    formContainer: { marginBottom: 20 },
    formRow: { flexDirection: "row", gap: 16, marginBottom: 4 },
    formField: { marginBottom: 16 },
    formLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textSecondary,
      marginBottom: 8,
    },
    opcional: {
      fontSize: 12,
      fontWeight: "400",
      color: c.textMuted,
      textTransform: "none",
    },
    inputContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      overflow: "hidden",
    },
    formInput: {
      flex: 1,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 16,
      color: c.text,
    },
    inputError: { borderColor: "#DC2626" },
    inputMultiline: { minHeight: 100, height: "auto", paddingTop: 12, paddingBottom: 12 },
    inputClear: { paddingRight: 12 },
    errorText: { color: "#DC2626", fontSize: 12, marginTop: 4, marginLeft: 4 },
    autocompleteWrapper: { zIndex: 100 },
    dropdown: {
      marginTop: 8,
      backgroundColor: c.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
      gap: 12,
    },
    dropdownText: { fontSize: 15, color: c.text, flex: 1, fontWeight: "500" },
    datePickerWeb: {
      backgroundColor: c.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
      height: 48,
      justifyContent: "center",
      paddingHorizontal: 12,
    },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    dateButtonText: { fontSize: 16 },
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
    btnCancelarText: { fontSize: 15, fontWeight: "600", color: c.textSecondary },
    btnGuardar: {
      flex: 2,
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: c.primary,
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
}
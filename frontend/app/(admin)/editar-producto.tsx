import React, { useState, useRef, useMemo, useCallback } from "react";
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
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";

export default function EditarProductoScreen() {
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const router = useRouter();
  const params = useLocalSearchParams<{
    idCarga: string;
    nombre: string;
    descripcion: string;
    precio: string;
    cantidadCarga: string;
    cantidadVacio: string;
  }>();

  const [nombre, setNombre] = useState(params.nombre ?? "");
  const [descripcion, setDescripcion] = useState(params.descripcion ?? "");
  const [precio, setPrecio] = useState(params.precio ?? "");
  const [cantidadCarga, setCantidadCarga] = useState(
    params.cantidadCarga ?? "0",
  );
  const [cantidadVacio, setCantidadVacio] = useState(
    params.cantidadVacio ?? "0",
  );
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [errors, setErrors] = useState<{
    nombre?: string;
    precio?: string;
    cantidadCarga?: string;
    cantidadVacio?: string;
  }>({});

  const [editOriginal, setEditOriginal] = useState({
    nombre: params.nombre ?? "",
    descripcion: params.descripcion ?? "",
    precio: params.precio ?? "",
    cantidadCarga: params.cantidadCarga ?? "0",
    cantidadVacio: params.cantidadVacio ?? "0",
  });

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useFocusEffect(
    useCallback(() => {
      const orig = {
        nombre: params.nombre ?? "",
        descripcion: params.descripcion ?? "",
        precio: params.precio ?? "",
        cantidadCarga: params.cantidadCarga ?? "0",
        cantidadVacio: params.cantidadVacio ?? "0",
      };
      setEditOriginal(orig);
      setNombre(orig.nombre);
      setDescripcion(orig.descripcion);
      setPrecio(orig.precio);
      setCantidadCarga(orig.cantidadCarga);
      setCantidadVacio(orig.cantidadVacio);
      setGuardando(false);
      setExitoso(false);
      setErrors({});
      setShowToast(false);
      slideAnim.setValue(-100);
    }, [
      params.idCarga,
      params.nombre,
      params.descripcion,
      params.precio,
      params.cantidadCarga,
      params.cantidadVacio,
    ]),
  );

  const hayEdicionesPendientes = useMemo(
    () =>
      nombre.trim() !== editOriginal.nombre ||
      descripcion.trim() !== editOriginal.descripcion ||
      parseFloat(precio) !== parseFloat(editOriginal.precio) ||
      parseInt(cantidadCarga || "0", 10) !==
        parseInt(editOriginal.cantidadCarga || "0", 10) ||
      parseInt(cantidadVacio || "0", 10) !==
        parseInt(editOriginal.cantidadVacio || "0", 10),
    [nombre, descripcion, precio, cantidadCarga, cantidadVacio, editOriginal],
  );

  const handleGuardarEdicion = async () => {
    const errs: {
      nombre?: string;
      precio?: string;
      cantidadCarga?: string;
      cantidadVacio?: string;
    } = {};
    if (!nombre.trim()) errs.nombre = "El nombre es requerido";
    const precioNum = parseFloat(precio);
    if (!precio.trim() || isNaN(precioNum) || precioNum <= 0)
      errs.precio = "Ingresa un precio válido";
    const cantidadCargaNum = parseInt(cantidadCarga || "0", 10);
    const cantidadVacioNum = parseInt(cantidadVacio || "0", 10);
    if (isNaN(cantidadCargaNum) || cantidadCargaNum < 0)
      errs.cantidadCarga = "Ingresa una cantidad válida (mínimo 0)";
    if (isNaN(cantidadVacioNum) || cantidadVacioNum < 0)
      errs.cantidadVacio = "Ingresa una cantidad válida (mínimo 0)";
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    if (!params.idCarga) {
      Alert.alert("Error", "No se encontró el registro CARGA de esta marca");
      return;
    }
    setGuardando(true);
    try {
      await apiClient(`${API_ENDPOINTS.PRODUCTOS}/${params.idCarga}/par`, {
        method: "PATCH",
        body: {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          precio: precioNum,
          cantidadCarga: cantidadCargaNum,
          cantidadVacio: cantidadVacioNum,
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
      ]).start();
      setTimeout(() => {
        router.replace("/(admin)/productos" as any);
      }, 1500);
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Error al actualizar el producto");
    } finally {
      setGuardando(false);
    }
  };

  const isBlocked = guardando || exitoso;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.replace("/(admin)/productos" as any)}
          style={[styles.backButton, isBlocked && { opacity: 0.6 }]}
          disabled={isBlocked}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={isBlocked ? "#9CA3AF" : "#315762"}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Editar Marca</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Marca / Nombre</Text>
            <TextInput
              style={[
                styles.input,
                errors.nombre ? styles.inputError : null,
                Platform.OS === "web"
                  ? ({ outlineStyle: "none" } as any)
                  : null,
              ]}
              placeholder="Ej: Progas, Primax"
              placeholderTextColor="#9CA3AF"
              value={nombre}
              onChangeText={(t) => {
                setNombre(t);
                setErrors((e) => ({ ...e, nombre: undefined }));
              }}
              editable={!isBlocked}
            />
            {errors.nombre && (
              <Text style={styles.errorText}>{errors.nombre}</Text>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Descripción (Opcional)</Text>
            <TextInput
              style={[
                styles.input,
                styles.inputMultiline,
                Platform.OS === "web"
                  ? ({ outlineStyle: "none" } as any)
                  : null,
              ]}
              placeholder="Observaciones adicionales"
              placeholderTextColor="#9CA3AF"
              value={descripcion}
              onChangeText={setDescripcion}
              multiline
              numberOfLines={3}
              editable={!isBlocked}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Precio Unitario (S/)</Text>
            <TextInput
              style={[
                styles.input,
                errors.precio ? styles.inputError : null,
                Platform.OS === "web"
                  ? ({ outlineStyle: "none" } as any)
                  : null,
              ]}
              placeholder="0.00"
              placeholderTextColor="#9CA3AF"
              value={precio}
              keyboardType="decimal-pad"
              onChangeText={(t) => {
                const n = t.replace(/[^0-9.]/g, "");
                const p = n.split(".");
                setPrecio(p.length > 2 ? p[0] + "." + p.slice(1).join("") : n);
                setErrors((e) => ({ ...e, precio: undefined }));
              }}
              editable={!isBlocked}
            />
            {errors.precio && (
              <Text style={styles.errorText}>{errors.precio}</Text>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Cantidad (CARGA)</Text>
            <TextInput
              style={[
                styles.input,
                errors.cantidadCarga ? styles.inputError : null,
                Platform.OS === "web"
                  ? ({ outlineStyle: "none" } as any)
                  : null,
              ]}
              placeholder="0"
              placeholderTextColor="#9CA3AF"
              value={cantidadCarga}
              keyboardType="number-pad"
              onChangeText={(t) => {
                setCantidadCarga(t.replace(/[^0-9]/g, ""));
                setErrors((e) => ({ ...e, cantidadCarga: undefined }));
              }}
              editable={!isBlocked}
            />
            {errors.cantidadCarga && (
              <Text style={styles.errorText}>{errors.cantidadCarga}</Text>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Cantidad (VACÍO)</Text>
            <TextInput
              style={[
                styles.input,
                errors.cantidadVacio ? styles.inputError : null,
                Platform.OS === "web"
                  ? ({ outlineStyle: "none" } as any)
                  : null,
              ]}
              placeholder="0"
              placeholderTextColor="#9CA3AF"
              value={cantidadVacio}
              keyboardType="number-pad"
              onChangeText={(t) => {
                setCantidadVacio(t.replace(/[^0-9]/g, ""));
                setErrors((e) => ({ ...e, cantidadVacio: undefined }));
              }}
              editable={!isBlocked}
            />
            {errors.cantidadVacio && (
              <Text style={styles.errorText}>{errors.cantidadVacio}</Text>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.5 }]}
            onPress={() => router.replace("/(admin)/productos" as any)}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btnGuardar,
              (isBlocked || !hayEdicionesPendientes) &&
                styles.btnGuardarDisabled,
            ]}
            onPress={handleGuardarEdicion}
            disabled={isBlocked || !hayEdicionesPendientes}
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
            Producto actualizado correctamente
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
  scrollContent: { paddingBottom: 120 },
  formInner: { padding: 16, gap: 4 },
  formInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  fieldGroup: { marginBottom: 20 },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#EFEFEF",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#1F2937",
  },
  inputError: { borderWidth: 2, borderColor: "#EF4444" },
  inputMultiline: { minHeight: 80, textAlignVertical: "top" },
  errorText: { color: "#EF4444", fontSize: 12, marginTop: 4 },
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

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { BalonGasIcon, BidonAguaIcon } from "@/components/ui/custom-icons";
import Input from "@/components/common/Input";
import { useFormValidation } from "@/hooks/useFormValidation";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { router, useFocusEffect } from "expo-router";

export default function NuevoProductoScreen() {
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [precio, setPrecio] = useState("");
  const [stockActual, setStockActual] = useState("");
  const [stockVacio, setStockVacio] = useState("");
  const [tipo, setTipo] = useState<"BALON_GAS" | "BIDON_AGUA">("BALON_GAS");
  const [guardando, setGuardando] = useState(false);
  const [exitoso, setExitoso] = useState(false);

  const [showToast, setShowToast] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  const { getError, setFieldError, clearFieldError, clearAllErrors } =
    useFormValidation();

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
        router.replace("/(admin)/productos" as any);
      });
    }
  }, [showToast]);

  const limpiarFormulario = () => {
    setNombre("");
    setDescripcion("");
    setPrecio("");
    setStockActual("");
    setStockVacio("");
    setTipo("BALON_GAS");
    setGuardando(false);
    setExitoso(false);
    clearAllErrors();
  };

  useFocusEffect(
    useCallback(() => {
      limpiarFormulario();
    }, []),
  );

  const validateFields = (): boolean => {
    clearAllErrors();
    let isValid = true;

    if (!nombre.trim()) {
      setFieldError("nombre", "El nombre es requerido");
      isValid = false;
    }

    if (!precio.trim() || parseFloat(precio) <= 0) {
      setFieldError("precio", "Ingresa un precio válido");
      isValid = false;
    }

    if (parseInt(stockActual || "0", 10) < 0) {
      setFieldError("stockActual", "Ingresa una cantidad válida");
      isValid = false;
    }

    if (parseInt(stockVacio || "0", 10) < 0) {
      setFieldError("stockVacio", "Ingresa una cantidad válida (mínimo 0)");
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async () => {
    if (!validateFields()) return;

    setGuardando(true);
    try {
      await apiClient(API_ENDPOINTS.PRODUCTOS, {
        method: "POST",
        body: {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          precio: parseFloat(precio),
          stockActual: parseInt(stockActual) || 0,
          cantidadInicialVacio: parseInt(stockVacio, 10) || 0,
          tipo,
          activo: true,
        },
      });
      limpiarFormulario();
      setExitoso(true);
      setShowToast(true);
    } catch (error: any) {
      const msg: string = error.message || "Error al agregar producto";
      if (msg.toLowerCase().includes("ya existe")) {
        setFieldError("nombre", msg);
      } else {
        Alert.alert("Error", msg);
      }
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
            limpiarFormulario();
            router.replace("/(admin)/productos" as any);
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
        <Text style={styles.headerTitle}>Nuevo Producto</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.formInner, esPC && styles.formInnerPC]}>
          <View style={styles.tipoContainer}>
            <Text style={styles.tipoLabel}>Tipo de Producto</Text>
            <View style={styles.tipoButtons}>
              <TouchableOpacity
                style={[
                  styles.tipoButton,
                  tipo === "BALON_GAS" && styles.tipoButtonActive,
                ]}
                onPress={() => setTipo("BALON_GAS")}
                disabled={isBlocked}
              >
                <BalonGasIcon
                  size={24}
                  color={tipo === "BALON_GAS" ? "#FFFFFF" : "#6B7280"}
                />
                <Text
                  style={[
                    styles.tipoButtonText,
                    tipo === "BALON_GAS" && styles.tipoButtonTextActive,
                  ]}
                >
                  Balón Gas
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tipoButton,
                  tipo === "BIDON_AGUA" && styles.tipoButtonActive,
                ]}
                onPress={() => setTipo("BIDON_AGUA")}
                disabled={isBlocked}
              >
                <BidonAguaIcon
                  size={24}
                  color={tipo === "BIDON_AGUA" ? "#FFFFFF" : "#6B7280"}
                />
                <Text
                  style={[
                    styles.tipoButtonText,
                    tipo === "BIDON_AGUA" && styles.tipoButtonTextActive,
                  ]}
                >
                  Bidón Agua
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.infoBox}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color="#315762"
            />
            <Text style={styles.infoText}>
              Si no hay registros de CARGA o VACIO para esta marca, se crearán
              automáticamente.
            </Text>
          </View>

          <Input
            label="Marca / Nombre"
            placeholder="Ej: Progas, Primax, Limagas"
            value={nombre}
            onChangeText={(text) => {
              setNombre(text);
              if (getError("nombre")) clearFieldError("nombre");
            }}
            error={getError("nombre")}
            editable={!isBlocked}
          />

          <Input
            label="Descripción (Opcional)"
            placeholder="Observaciones adicionales"
            value={descripcion}
            onChangeText={setDescripcion}
            editable={!isBlocked}
            multiline
            numberOfLines={2}
          />

          <Input
            label="Precio Unitario (S/)"
            placeholder="0.00"
            value={precio}
            onChangeText={(text) => {
              const numericText = text.replace(/[^0-9.]/g, "");
              const parts = numericText.split(".");
              const validText =
                parts.length > 2
                  ? parts[0] + "." + parts.slice(1).join("")
                  : numericText;
              setPrecio(validText);
              if (getError("precio")) clearFieldError("precio");
            }}
            error={getError("precio")}
            keyboardType="decimal-pad"
            editable={!isBlocked}
          />

          <Input
            label="Cantidad Inicial (CARGA)"
            placeholder="0"
            value={stockActual}
            onChangeText={(text) => {
              setStockActual(text.replace(/[^0-9]/g, ""));
              if (getError("stockActual")) clearFieldError("stockActual");
            }}
            error={getError("stockActual")}
            keyboardType="number-pad"
            editable={!isBlocked}
          />

          <Input
            label="Cantidad Inicial (VACÍO)"
            placeholder="0"
            value={stockVacio}
            onChangeText={(text) => {
              setStockVacio(text.replace(/[^0-9]/g, ""));
              if (getError("stockVacio")) clearFieldError("stockVacio");
            }}
            error={getError("stockVacio")}
            keyboardType="number-pad"
            editable={!isBlocked}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.5 }]}
            onPress={() => {
              limpiarFormulario();
              router.replace("/(admin)/productos" as any);
            }}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btnGuardar, isBlocked && styles.btnGuardarDisabled]}
            onPress={handleSubmit}
            disabled={isBlocked}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.btnGuardarText}>Agregar</Text>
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
            Producto registrado correctamente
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
  tipoContainer: {
    marginBottom: 4,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tipoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 12,
  },
  tipoButtons: { flexDirection: "row", gap: 12 },
  tipoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },
  tipoButtonActive: { backgroundColor: "#315762", borderColor: "#315762" },
  tipoButtonText: { fontSize: 14, fontWeight: "600", color: "#6B7280" },
  tipoButtonTextActive: { color: "#FFFFFF" },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 10,
    padding: 12,
    marginBottom: 4,
  },
  infoText: { flex: 1, fontSize: 13, color: "#1E40AF", lineHeight: 18 },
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

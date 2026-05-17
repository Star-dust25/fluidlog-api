import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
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
  KeyboardAvoidingView,
  Platform,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { BalonGasIcon, BidonAguaIcon } from "@/components/ui/custom-icons";
import Input from "@/components/common/Input";
import { useFormValidation } from "@/hooks/useFormValidation";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { router, useFocusEffect } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

export default function NuevoProductoScreen() {
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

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
  const scrollRef = useRef<ScrollView>(null);
  const nombreRef = useRef<TextInput>(null);
  const descripcionRef = useRef<TextInput>(null);
  const precioRef = useRef<TextInput>(null);
  const stockActualRef = useRef<TextInput>(null);
  const stockVacioRef = useRef<TextInput>(null);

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
        router.back();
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
      scrollRef.current?.scrollTo({ y: 0, animated: false });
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

  const formValido = useMemo(() => {
    const precioNum = parseFloat(precio);
    const stockActualNum = parseInt(stockActual || "0", 10);
    const stockVacioNum = parseInt(stockVacio || "0", 10);

    return (
      nombre.trim().length > 0 &&
      precio.trim().length > 0 &&
      !isNaN(precioNum) &&
      precioNum > 0 &&
      !isNaN(stockActualNum) &&
      stockActualNum >= 0 &&
      !isNaN(stockVacioNum) &&
      stockVacioNum >= 0
    );
  }, [nombre, precio, stockActual, stockVacio]);

  const isBlocked = guardando || exitoso;


  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            limpiarFormulario();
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
        <Text style={styles.headerTitle}>Nuevo Producto</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        ref={scrollRef}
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
                  color={
                    tipo === "BALON_GAS"
                      ? colors.textOnPrimary
                      : colors.textMuted
                  }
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
                  color={
                    tipo === "BIDON_AGUA"
                      ? colors.textOnPrimary
                      : colors.textMuted
                  }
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
              color={colors.info}
            />
            <Text style={styles.infoText}>
              Si no hay registros de CARGA o VACIO para esta marca, se asignara 0 en ambos campos automaticamente.
            </Text>
          </View>

          <Input
            ref={nombreRef}
            label="Marca / Nombre"
            placeholder="Ej: Progas, Primax, Limagas"
            value={nombre}
            onChangeText={(text) => {
              setNombre(text);
              if (getError("nombre")) clearFieldError("nombre");
            }}
            error={getError("nombre")}
            editable={!isBlocked}
            returnKeyType="next"
            onSubmitEditing={() => descripcionRef.current?.focus()}
          />

          <Input
            ref={descripcionRef}
            label="Descripción (Opcional)"
            placeholder="Observaciones adicionales"
            value={descripcion}
            onChangeText={setDescripcion}
            editable={!isBlocked}
            multiline
            numberOfLines={2}
          />

          <Input
            ref={precioRef}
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
            returnKeyType="next"
            onSubmitEditing={() => stockActualRef.current?.focus()}
          />

          <Input
            ref={stockActualRef}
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
            returnKeyType="next"
            onSubmitEditing={() => stockVacioRef.current?.focus()}
          />

          <Input
            ref={stockVacioRef}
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
            returnKeyType="done"
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.5 }]}
            onPress={() => {
              limpiarFormulario();
              router.back();
            }}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btnGuardar,
              (isBlocked || !formValido) && styles.btnGuardarDisabled,
            ]}
            onPress={handleSubmit}
            disabled={isBlocked || !formValido}
          >

            {guardando ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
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
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (c: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: c.surface,
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 20, fontWeight: "bold", color: c.text },
    scroll: { flex: 1 },
    scrollContent: { paddingBottom: 300 },
    formInner: { padding: 16, gap: 4 },
    formInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    tipoContainer: {
      marginBottom: 4,
      backgroundColor: c.surfaceAlt,
      borderRadius: 8,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    tipoLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textSecondary,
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
      borderColor: c.border,
      backgroundColor: c.surfaceAlt,
    },
    tipoButtonActive: { backgroundColor: c.primary, borderColor: c.primary },
    tipoButtonText: { fontSize: 14, fontWeight: "600", color: c.textMuted },
    tipoButtonTextActive: { color: c.textOnPrimary },
    infoBox: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      backgroundColor: c.avatarBg,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      padding: 12,
      marginBottom: 4,
    },
    infoText: { flex: 1, fontSize: 13, color: c.textSecondary, lineHeight: 18 },
    footer: {
      borderTopWidth: 1,
      borderTopColor: c.border,
      backgroundColor: c.surface,
      padding: 16,
    },
    footerInner: { flexDirection: "row", gap: 12 },
    footerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
    btnCancelar: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
    },
    btnCancelarText: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textSecondary,
    },
    btnGuardar: {
      flex: 2,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: c.primary,
    },
    btnGuardarDisabled: { backgroundColor: c.borderStrong },
    btnGuardarText: { fontSize: 15, fontWeight: "600", color: c.textOnPrimary },
    toast: {
      position: "absolute",
      top: 0,
      alignSelf: "center",
      backgroundColor: c.success,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      elevation: 8,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      zIndex: 9999,
    },
    toastText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  });

import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import type { ThemePalette } from "@/constants/colors";

interface Producto {
  id: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  tipo: "BALON_GAS" | "BIDON_AGUA";
  estado: "CARGA" | "VACIO";
  stockActual: number;
  activo: boolean;
}

export default function DetalleProductoScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{
    idCarga: string;
    nombre: string;
    descripcion: string;
    precio: string;
    stockCarga: string;
    stockVacio: string;
    tipo: string;
  }>();

  // Local state initialized with navigation params
  const [nombre, setNombre] = useState(params.nombre ?? "");
  const [descripcion, setDescripcion] = useState(params.descripcion ?? "");
  const [precio, setPrecio] = useState(Number(params.precio ?? 0));
  const [stockCarga, setStockCarga] = useState(Number(params.stockCarga ?? 0));
  const [stockVacio, setStockVacio] = useState(Number(params.stockVacio ?? 0));
  const [tipo, setTipo] = useState(params.tipo ?? "BALON_GAS");
  const [loading, setLoading] = useState(false);

  // Fetch updated data from API when screen is focused
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const cargarDatosActualizados = async () => {
        if (!params.idCarga) return;
        try {
          const list = await apiClient<Producto[]>(API_ENDPOINTS.PRODUCTOS_ACTIVOS);
          if (!isMounted) return;

          // Find the charge item matching idCarga
          const currentCarga = list.find((p) => p.id === Number(params.idCarga));
          if (currentCarga) {
            setNombre(currentCarga.nombre);
            setDescripcion(currentCarga.descripcion ?? "");
            setPrecio(currentCarga.precio);
            setTipo(currentCarga.tipo);
            setStockCarga(currentCarga.stockActual);

            // Find matching empty item by name and type
            const currentVacio = list.find(
              (p) => p.nombre === currentCarga.nombre && p.tipo === currentCarga.tipo && p.estado === "VACIO"
            );
            if (currentVacio) {
              setStockVacio(currentVacio.stockActual);
            }
          }
        } catch (error) {
          console.warn("No se pudo refrescar los detalles del producto:", error);
        }
      };

      cargarDatosActualizados();
      return () => {
        isMounted = false;
      };
    }, [params.idCarga])
  );

  const formatMonto = (monto: number) => {
    return `S/ ${Number(monto ?? 0).toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle de Producto</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Main Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, esPC && styles.scrollContentPC]}
      >
        <View style={styles.card}>
          {/* Header section of Card */}
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.productName}>{nombre}</Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.badge,
                    tipo === "BALON_GAS" ? styles.badgeGas : styles.badgeAgua,
                  ]}
                >
                  <Text style={styles.badgeText}>
                    {tipo === "BALON_GAS" ? "Balón de Gas" : "Bidón de Agua"}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Details list */}
          <View style={styles.cardBody}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Descripción</Text>
              <Text style={styles.infoValue}>
                {descripcion.trim() ? descripcion : "Sin descripción adicional."}
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Precio Unitario</Text>
              <Text style={styles.priceValue}>{formatMonto(precio)}</Text>
            </View>

            <View style={styles.divider} />

            {/* Stock Blocks */}
            <View style={styles.stockBlock}>
              <Text style={styles.stockBlockTitle}>INVENTARIO DISPONIBLE</Text>
              
              <View style={styles.stockItem}>
                <View style={[styles.stockDot, styles.stockDotCarga]} />
                <Text style={styles.stockLabel}>Carga (Llenos)</Text>
                <Text style={styles.stockValue}>{stockCarga} uds.</Text>
              </View>

              <View style={styles.stockItem}>
                <View style={[styles.stockDot, styles.stockDotVacio]} />
                <Text style={styles.stockLabel}>Envases Vacíos</Text>
                <Text style={styles.stockValue}>{stockVacio} uds.</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (c: ThemePalette, isDark: boolean) => {
  const textPrimary = isDark ? c.textOnPrimary : c.text;
  const textSecondary = isDark ? c.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? c.textOnPrimary : c.textMuted;
  const cardBorder = isDark ? "#FFFFFF" : "#000000";

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.surfaceAlt },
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
    editHeaderButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: "bold", color: textPrimary },
    scroll: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 60 },
    scrollContentPC: { maxWidth: 800, alignSelf: "center", width: "100%" },
    card: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: cardBorder,
      overflow: "hidden",
    },
    cardHeader: {
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    productName: {
      fontSize: 22,
      fontWeight: "bold",
      color: textPrimary,
      marginBottom: 6,
    },
    badgeRow: { flexDirection: "row", marginTop: 4 },
    badge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
    },
    badgeGas: {
      backgroundColor: c.surface,
      borderColor: textPrimary,
    },
    badgeAgua: {
      backgroundColor: c.surface,
      borderColor: textPrimary,
    },
    badgeText: { fontSize: 11, fontWeight: "700", color: textPrimary },
    cardBody: { padding: 20, gap: 16 },
    infoRow: { gap: 4 },
    infoLabel: { fontSize: 12, fontWeight: "700", color: textMuted, letterSpacing: 1 },
    infoValue: { fontSize: 15, color: textSecondary, lineHeight: 22 },
    priceValue: { fontSize: 24, fontWeight: "bold", color: textPrimary },
    divider: { height: 1, backgroundColor: c.border },
    stockBlock: { gap: 12 },
    stockBlockTitle: { fontSize: 12, fontWeight: "700", color: textMuted, letterSpacing: 1 },
    stockItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: c.surfaceAlt,
      padding: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    stockDot: { width: 10, height: 10, borderRadius: 5 },
    stockDotCarga: { backgroundColor: c.success },
    stockDotVacio: { backgroundColor: c.warning },
    stockLabel: { fontSize: 14, color: textSecondary, flex: 1, fontWeight: "500" },
    stockValue: { fontSize: 15, fontWeight: "700", color: textPrimary },
    cardFooter: {
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: c.border,
      backgroundColor: c.surfaceAlt,
    },
    btnEdit: {
      backgroundColor: c.primary,
      borderRadius: 10,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    btnEditText: { fontSize: 15, fontWeight: "700", color: c.textOnPrimary },
  });
};

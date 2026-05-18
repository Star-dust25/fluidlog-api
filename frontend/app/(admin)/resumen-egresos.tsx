import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

interface Egreso {
  id: number;
  monto: number;
  tipo: "COMPRA_PRODUCTOS" | "SUELDO_EMPLEADO" | "SERVICIOS" | string;
  fechaEgreso: string;
  descripcion?: string;
  empleadoId?: number;
  empleadoNombre?: string;
  proveedorId?: number;
  proveedorNombre?: string;
}

function limpiarNombre(nombre: string): string {
  return (
    (nombre ?? "")
      .split(" ")
      .filter(
        (p) =>
          p.toLowerCase() !== "na" &&
          p.toLowerCase() !== "null" &&
          p.trim() !== "",
      )
      .join(" ")
      .trim() || "Proveedor / Empleado"
  );
}

function formatMontoInteligente(monto: number): string {
  if (monto % 1 === 0) {
    return `S/ ${monto.toFixed(0)}`;
  }
  return `S/ ${monto.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ResumenEgresosScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{ ids: string }>();
  const [loading, setLoading] = useState(true);
  const [egresosFiltrados, setEgresosFiltradas] = useState<Egreso[]>([]);

  const idsSet = useMemo(() => {
    if (!params.ids) return new Set<number>();
    return new Set<number>(params.ids.split(",").map(Number));
  }, [params.ids]);

  useEffect(() => {
    if (params.ids) {
      cargarEgresos();
    } else {
      Alert.alert("Error", "No se seleccionaron egresos para generar el resumen.");
      router.back();
    }
  }, [params.ids]);

  const cargarEgresos = async () => {
    setLoading(true);
    try {
      const data = await apiClient<Egreso[]>(API_ENDPOINTS.EGRESOS);
      const filtered = data
        .filter((e) => idsSet.has(e.id))
        .sort((a, b) => (b.fechaEgreso || "").localeCompare(a.fechaEgreso || ""));

      setEgresosFiltradas(filtered);
    } catch (error) {
      Alert.alert("Error", "No se pudieron cargar los datos de los egresos.");
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const totalGastado = useMemo(() => {
    return egresosFiltrados.reduce((s, e) => s + e.monto, 0);
  }, [egresosFiltrados]);

  const desgloseCategorias = useMemo(() => {
    const tipoLabels: { [k: string]: string } = {
      COMPRA_PRODUCTOS: "Compra de Productos",
      SUELDO_EMPLEADO: "Sueldo de Empleado",
      SERVICIOS: "Servicios",
    };
    const desglose: { [k: string]: { cantidad: number; total: number } } = {};

    egresosFiltrados.forEach((e) => {
      const label = tipoLabels[e.tipo] || e.tipo || "Otros Egresos";
      if (!desglose[label]) desglose[label] = { cantidad: 0, total: 0 };
      desglose[label].cantidad += 1;
      desglose[label].total += e.monto;
    });

    return Object.entries(desglose).map(([nombre, d]) => ({
      nombre,
      cantidad: d.cantidad,
      total: d.total,
    }));
  }, [egresosFiltrados]);

  if (loading) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Generando resumen...
        </Text>
      </SafeAreaView>
    );
  }

  if (egresosFiltrados.length === 0) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.text }]}>
          No se encontraron los egresos seleccionados
        </Text>
        <TouchableOpacity
          style={[styles.btnBackError, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
        >
          <Text style={{ color: colors.textOnPrimary, fontWeight: "600" }}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Resumen de Egresos</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Body Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, esPC && styles.scrollContentPC]}
        showsVerticalScrollIndicator={true}
      >
        {/* Total Gastado Card */}
        <View style={styles.resumenCard}>
          <View style={styles.resumenCardHeader}>
            <Ionicons name="wallet-outline" size={22} color={isDark ? "#FFFFFF" : colors.error} />
            <Text style={styles.resumenCardTitle}>Total Gastado</Text>
          </View>
          <Text style={[styles.resumenTotalAmount, { color: isDark ? "#FFFFFF" : colors.error }]}>
            -{formatMontoInteligente(totalGastado)}
          </Text>
          <Text style={styles.resumenSubtitle}>
            {egresosFiltrados.length} registro
            {egresosFiltrados.length !== 1 ? "s" : ""} seleccionado
            {egresosFiltrados.length !== 1 ? "s" : ""}
          </Text>
        </View>

        {/* Resumen por Categoría */}
        <View style={styles.resumenCard}>
          <View style={styles.resumenCardHeader}>
            <Ionicons name="pie-chart-outline" size={22} color={colors.error} />
            <Text style={styles.resumenCardTitle}>Resumen por Categoría</Text>
          </View>
          {desgloseCategorias.map((cat, i) => (
            <View key={i} style={styles.resumenProductoItem}>
              <View style={styles.resumenProductoInfo}>
                <Text style={styles.resumenProductoNombre}>
                  {cat.nombre}{" "}
                  <Text style={styles.resumenProductoCantidad}>
                    — {cat.cantidad} registro{cat.cantidad !== 1 ? "s" : ""}
                  </Text>
                </Text>
              </View>
              <Text style={[styles.resumenProductoTotal, { color: colors.error }]}>
                -{formatMontoInteligente(cat.total)}
              </Text>
            </View>
          ))}
        </View>

        {/* Egresos Incluidos */}
        <View style={styles.resumenCard}>
          <View style={styles.resumenCardHeader}>
            <Ionicons name="list-outline" size={22} color="#8B5CF6" />
            <Text style={styles.resumenCardTitle}>Egresos Incluidos</Text>
          </View>
          {egresosFiltrados.map((egreso) => {
            const esCompra = egreso.tipo === "COMPRA_PRODUCTOS";
            const nombrePrincipal = esCompra
              ? limpiarNombre(egreso.proveedorNombre ?? "") || "Proveedor"
              : limpiarNombre(egreso.empleadoNombre ?? "") || "Empleado";

            return (
              <View key={egreso.id} style={styles.resumenTicketItem}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.resumenTicketCliente} numberOfLines={1}>
                    {nombrePrincipal}
                  </Text>
                  {egreso.descripcion ? (
                    <Text style={styles.resumenTicketProductos} numberOfLines={2}>
                      {egreso.descripcion}
                    </Text>
                  ) : null}
                  <Text style={styles.resumenTicketFecha}>
                    {new Date(egreso.fechaEgreso).toLocaleString("es-PE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Text style={[styles.resumenTicketMonto, { color: colors.error }]}>
                    -{formatMontoInteligente(egreso.monto)}
                  </Text>
                  <View
                    style={[
                      styles.ventaCardBadge,
                      esCompra
                        ? styles.egresoCardBadgeCompra
                        : styles.egresoCardBadgeSueldo,
                    ]}
                  >
                    <Text
                      style={[
                        styles.ventaCardBadgeText,
                        { color: esCompra ? (isDark ? "#38BDF8" : colors.primary) : (isDark ? "#FFFFFF" : colors.error) },
                      ]}
                    >
                      {esCompra ? "Compra" : "Sueldo"}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) => {
  const c = colors;
  const textPrimary = isDark ? colors.textOnPrimary : c.text;
  const textSecondary = isDark ? colors.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? colors.textOnPrimary : c.textMuted;
  const actionText = isDark ? colors.textOnPrimary : colors.primary;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    containerCenter: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: c.background,
      gap: 12,
    },
    loadingText: {
      fontSize: 15,
      marginTop: 4,
    },
    errorText: {
      fontSize: 16,
      fontWeight: "600",
    },
    btnBackError: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
      marginTop: 10,
    },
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
    backButton: {
      padding: 4,
    },
    headerTitle: {
      fontSize: 19,
      fontWeight: "bold",
      color: textPrimary,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    scrollContentPC: {
      maxWidth: 700,
      alignSelf: "center",
      width: "100%",
    },
    resumenCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 20,
      marginBottom: 16,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
    },
    resumenCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingBottom: 10,
    },
    resumenCardTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: textPrimary,
    },
    resumenTotalAmount: {
      fontSize: 32,
      fontWeight: "bold",
      color: textPrimary,
      marginTop: 4,
    },
    resumenSubtitle: {
      fontSize: 13,
      color: textSecondary,
      marginTop: 6,
    },
    resumenProductoItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 8,
      borderBottomWidth: 0.5,
      borderBottomColor: c.border,
    },
    resumenProductoInfo: {
      flex: 1,
      marginRight: 10,
    },
    resumenProductoNombre: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
    },
    resumenProductoCantidad: {
      fontWeight: "normal",
      color: textSecondary,
    },
    resumenProductoTotal: {
      fontSize: 14,
      fontWeight: "700",
      color: actionText,
    },
    resumenTicketItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceAlt,
      marginBottom: 10,
    },
    resumenTicketCliente: {
      fontSize: 14,
      fontWeight: "700",
      color: textPrimary,
    },
    resumenTicketProductos: {
      fontSize: 12,
      color: textSecondary,
      marginTop: 2,
    },
    resumenTicketFecha: {
      fontSize: 11,
      color: textMuted,
      marginTop: 4,
    },
    resumenTicketMonto: {
      fontSize: 15,
      fontWeight: "700",
    },
    ventaCardBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      borderWidth: 1,
    },
    egresoCardBadgeCompra: {
      backgroundColor: isDark ? "rgba(14, 165, 233, 0.15)" : "#E0F2FE",
      borderColor: isDark ? "rgba(14, 165, 233, 0.3)" : "#BAE6FD",
    },
    egresoCardBadgeSueldo: {
      backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEE2E2",
      borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#FECACA",
    },
    ventaCardBadgeText: {
      fontSize: 11,
      fontWeight: "600",
    },
  });
};

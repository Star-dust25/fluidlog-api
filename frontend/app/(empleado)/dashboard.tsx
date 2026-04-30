import React, { useState, useRef } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { useTheme } from "@/contexts/ThemeContext";
import { useFocusEffect } from "expo-router";
import { apiClient } from "@/services/apiClient";
import { API_ENDPOINTS } from "@/constants/api";
import ResponsiveWrapper from "@/components/ui/ResponsiveWrapper";
import StatsCard from "@/components/common/StatsCard";
import { StockVentaIcon } from "@/components/ui/custom-icons";
import { Ionicons } from "@expo/vector-icons";

interface EmpleadoDashboardData {
  totalVentasHoy: number;
  cantidadVentasHoy: number;
  totalVentasMes: number;
  cantidadVentasMes: number;
  stockListoParaVenta: number;
}

export default function EmpleadoDashboard() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<EmpleadoDashboardData | null>(null);
  const tieneDataRef = useRef(false);

  const cargarDatos = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const result = await apiClient<EmpleadoDashboardData>(
        API_ENDPOINTS.DASHBOARD_EMPLEADO,
      );
      setData(result);
      tieneDataRef.current = true;
    } catch {
      // Error silencioso: la pantalla muestra los datos previos si los hay
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      cargarDatos(tieneDataRef.current);
    }, []),
  );

  const cantVentasHoy = data?.cantidadVentasHoy ?? 0;
  const cantVentasMes = data?.cantidadVentasMes ?? 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.surfaceAlt }]}
      contentContainerStyle={{ paddingBottom: 0, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <ResponsiveWrapper style={styles.content}>
        {loading && data === null ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <View
            style={[
              styles.statsSection,
              esPC && styles.statsSectionGrid,
              esPC && { paddingTop: 32 },
            ]}
          >
            <View style={styles.cardFull}>
              <StatsCard
                title="Mis Ventas Hoy"
                value={`S/ ${(data?.totalVentasHoy || 0).toFixed(2)}`}
                customIcon={
                  <Ionicons
                    name="cash-outline"
                    size={esPC ? 33 : 24}
                    color="#FFFFFF"
                  />
                }
                subtitle={`${cantVentasHoy} venta${cantVentasHoy !== 1 ? "s" : ""} registrada${cantVentasHoy !== 1 ? "s" : ""}`}
                color="primary"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>
            <View style={styles.cardFull}>
              <StatsCard
                title="Mis Ventas del Mes"
                value={`S/ ${(data?.totalVentasMes || 0).toFixed(2)}`}
                customIcon={
                  <Ionicons
                    name="bar-chart-outline"
                    size={esPC ? 33 : 24}
                    color="#FFFFFF"
                  />
                }
                subtitle={`${cantVentasMes} venta${cantVentasMes !== 1 ? "s" : ""} este mes`}
                color="primary"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>
            <View style={styles.cardFull}>
              <StatsCard
                title="Envases cargados"
                value={`${data?.stockListoParaVenta ?? 0}`}
                customIcon={
                  <StockVentaIcon size={esPC ? 33 : 24} color="#FFFFFF" />
                }
                subtitle="Envases listos para venta"
                color="primary"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>
          </View>
        )}
      </ResponsiveWrapper>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 19 },
  statsSection: { gap: 12 },
  statsSectionGrid: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    justifyContent: "space-between" as const,
    gap: 0,
  },
  cardFull: { width: "100%", marginBottom: 16 },
  loadingContainer: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});

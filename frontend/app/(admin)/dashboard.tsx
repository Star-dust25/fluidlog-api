import React, { useState, useRef } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { useTheme } from "@/contexts/ThemeContext";
import ResponsiveWrapper from "@/components/ui/ResponsiveWrapper";
import { useFocusEffect } from "@react-navigation/native";
import StatsCard from "@/components/common/StatsCard";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import {
  IngresosHoyIcon,
  EgresosHoyIcon,
  BalanceDiaIcon,
  StockVentaIcon,
  EnvasesPrestadosIcon,
  PhEmpty,
} from "@/components/ui/custom-icons";
import { Ionicons } from "@expo/vector-icons";

interface DashboardData {
  totalVentasHoy: number;
  totalEgresosHoy: number;
  gananciaHoy: number;
  stockListoParaVenta: number;
  envasesPrestados: number;
  stockVacio: number;
}

const formatMontoInteligente = (monto: number): string => {
  if (monto >= 1000000) {
    return `S/ ${(monto / 1000000).toFixed(1)}M`;
  }
  if (monto >= 10000) {
    return `S/ ${(monto / 1000).toFixed(1)}K`;
  }
  return `S/ ${monto.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatInteligente = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 10000) return `${(num / 1000).toFixed(1)}K`;
  return num.toLocaleString("es-PE");
};

export default function AdminDashboard() {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const tieneDataRef = useRef(false);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const cargarDatos = async (silencioso = false) => {
    try {
      if (!silencioso) setLoading(true);
      const result = await apiClient<DashboardData>(
        API_ENDPOINTS.DASHBOARD_ADMIN,
      );
      setData(result);
      tieneDataRef.current = true;
    } catch {
      // silencioso
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      cargarDatos(tieneDataRef.current);
    }, []),
  );

  const iconSize = esPC ? 33 : 24;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.surfaceAlt }]}
      contentContainerStyle={{ paddingBottom: 0, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <ResponsiveWrapper maxWidth={1200} style={styles.content}>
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
            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Ingresos Hoy"
                value={formatMontoInteligente(data?.totalVentasHoy || 0)}
                customIcon={<IngresosHoyIcon size={iconSize} color="#FFFFFF" />}
                color="primary"
                subtitle="Ventas del día"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Egresos Hoy"
                value={formatMontoInteligente(data?.totalEgresosHoy || 0)}
                customIcon={<EgresosHoyIcon size={iconSize} color="#FFFFFF" />}
                color="primary"
                subtitle="Gastos del día"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Balance del Día"
                value={formatMontoInteligente(data?.gananciaHoy || 0)}
                customIcon={<BalanceDiaIcon size={iconSize} color="#FFFFFF" />}
                color="primary"
                subtitle="Ingresos − Egresos"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Envases cargados"
                value={formatInteligente(data?.stockListoParaVenta || 0)}
                customIcon={<StockVentaIcon size={iconSize} color="#FFFFFF" />}
                color="primary"
                subtitle="Envases llenos"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Envases Vacíos"
                value={formatInteligente(data?.stockVacio || 0)}
                customIcon={<PhEmpty size={iconSize} color="#FFFFFF" />}
                color="primary"
                subtitle="Envases vacíos en stock"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Prestamos Pendientes"
                value={formatInteligente(data?.envasesPrestados || 0)}
                customIcon={
                  <EnvasesPrestadosIcon size={iconSize} color="#FFFFFF" />
                }
                color="primary"
                subtitle="Registros sin devolver"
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
  container: {
    flex: 1,
  },
  content: {
    padding: 10,
  },
  statsSection: {
    gap: 2,
  },
  statsSectionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 0,
  },
  cardFull: {
    width: "100%",
    marginBottom: 8,
  },
  cardHalf: {
    width: "48.5%",
    minHeight: 150,
    marginBottom: 16,
  },
  loadingContainer: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});

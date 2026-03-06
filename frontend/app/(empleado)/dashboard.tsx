import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, useWindowDimensions } from 'react-native';
import ResponsiveWrapper from '@/components/ui/ResponsiveWrapper';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import StatsCard from '@/components/common/StatsCard';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import { StockVentaIcon } from '@/components/ui/custom-icons';
import { Ionicons } from '@expo/vector-icons';

interface EmpleadoDashboardData {
  totalVentasHoy: number;
  cantidadVentasHoy: number;
  totalVentasMes: number;
  cantidadVentasMes: number;
  stockListoParaVenta: number;
}

export default function EmpleadoDashboard() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<EmpleadoDashboardData | null>(null);
  // Ref para silent-refresh sin generar bucle reactivo
  const tieneDataRef = useRef(false);

  const cargarDatos = async (silencioso = false) => {
    try {
      if (!silencioso) setLoading(true);
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.DASHBOARD_EMPLEADO}`, {
        headers: {
          Authorization: `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });
      if (response.ok) {
        const result = await response.json();
        setData(result);
        tieneDataRef.current = true;
      }
    } catch (error) {
      console.error('Error cargando dashboard empleado:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      cargarDatos(tieneDataRef.current);
    }, [])
  );

  const cantVentasHoy = data?.cantidadVentasHoy ?? 0;
  const cantVentasMes = data?.cantidadVentasMes ?? 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 0, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <ResponsiveWrapper style={styles.content}>

        {/* Tarjetas de estadísticas */}
        {loading && data === null ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#315762" />
          </View>
        ) : (
          <View style={[styles.statsSection, esPC && styles.statsSectionGrid, esPC && { paddingTop: 32 }]}>

            {/* Ventas Hoy — filtradas por el empleado autenticado */}
            <View style={styles.cardFull}>
            <StatsCard
              title="Mis Ventas Hoy"
              value={`S/ ${(data?.totalVentasHoy || 0).toFixed(2)}`}
              customIcon={<Ionicons name="cash-outline" size={esPC ? 33 : 24} color="#FFFFFF" />}
              subtitle={`${cantVentasHoy} venta${cantVentasHoy !== 1 ? 's' : ''} registrada${cantVentasHoy !== 1 ? 's' : ''}`}
              color="success"
              valueSize={esPC ? 33 : undefined}
              titleSize={esPC ? 15 : undefined}
            />
            </View>

            {/* Ventas del Mes — filtradas por el empleado */}
            <View style={styles.cardFull}>
            <StatsCard
              title="Mis Ventas del Mes"
              value={`S/ ${(data?.totalVentasMes || 0).toFixed(2)}`}
              customIcon={<Ionicons name="bar-chart-outline" size={esPC ? 33 : 24} color="#FFFFFF" />}
              subtitle={`${cantVentasMes} venta${cantVentasMes !== 1 ? 's' : ''} este mes`}
              color="primary"
              valueSize={esPC ? 33 : undefined}
              titleSize={esPC ? 15 : undefined}
            />
            </View>

            {/* Inventario disponible — stock global de la empresa */}
            <View style={styles.cardFull}>
            <StatsCard
              title="Inventario Disponible"
              value={`${data?.stockListoParaVenta ?? 0}`}
              customIcon={<StockVentaIcon size={esPC ? 33 : 24} color="#FFFFFF" />}
              subtitle="Envases listos para venta"
              color="warning"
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
    backgroundColor: '#EFEFEF',
  },
  content: {
    padding: 19,
  },
  welcomeSection: {
    marginBottom: 24,
  },
  statsSection: {
    gap: 12,
  },
  statsSectionGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'space-between' as const,
    gap: 0,
  },
  cardFull: {
    width: '100%',
    marginBottom: 16,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

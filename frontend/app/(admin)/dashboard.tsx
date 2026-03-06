import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, useWindowDimensions } from 'react-native';
import ResponsiveWrapper from '@/components/ui/ResponsiveWrapper';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import StatsCard from '@/components/common/StatsCard';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';
import {
  IngresosHoyIcon,
  EgresosHoyIcon,
  BalanceDiaIcon,
  StockVentaIcon,
  EnvasesPrestadosIcon,
} from '@/components/ui/custom-icons';
import { Ionicons } from '@expo/vector-icons';

interface DashboardData {
  totalVentasHoy: number;
  totalEgresosHoy: number;
  gananciaHoy: number;
  stockListoParaVenta: number;
  envasesPrestados: number;
  stockVacio: number;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  // Ref para saber si ya hay datos cargados sin introducirlo como dependencia reactiva
  const tieneDataRef = useRef(false);

  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const cargarDatos = async (silencioso = false) => {
    try {
      if (!silencioso) setLoading(true);
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.DASHBOARD_ADMIN}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const result = await response.json();
        setData(result);
        tieneDataRef.current = true;
      }
    } catch (error) {
      console.error('Error cargando dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      // tieneDataRef.current no es reactivo: leer el ref no re-crea el callback
      cargarDatos(tieneDataRef.current);
    }, [])
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 0, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <ResponsiveWrapper maxWidth={1200} style={styles.content}>
        {/* Tarjetas estadisticas */}
        {loading && data === null ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#315762" />
          </View>
        ) : (
          <View style={[styles.statsSection, esPC && styles.statsSectionGrid, esPC && { paddingTop: 32 }]}>
            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Ingresos Hoy"
                value={`S/ ${(data?.totalVentasHoy || 0).toFixed(2)}`}
                customIcon={<IngresosHoyIcon size={esPC ? 33 : 24} color="#FFFFFF" />}
                color="success"
                subtitle="Ventas del día"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Egresos Hoy"
                value={`S/ ${(data?.totalEgresosHoy || 0).toFixed(2)}`}
                customIcon={<EgresosHoyIcon size={esPC ? 33 : 24} color="#FFFFFF" />}
                color="error"
                subtitle="Gastos del día"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Balance del Día"
                value={`S/ ${(data?.gananciaHoy || 0).toFixed(2)}`}
                customIcon={<BalanceDiaIcon size={esPC ? 33 : 24} color="#FFFFFF" />}
                color={(data?.gananciaHoy ?? 0) >= 0 ? "success" : "error"}
                subtitle="Ingresos − Egresos"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Envases cargados"
                value={`${data?.stockListoParaVenta || 0}`}
                customIcon={<StockVentaIcon size={esPC ? 33 : 24} color="#FFFFFF" />}
                color="primary"
                subtitle="Envases llenos"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Envases Vacíos"
                value={`${data?.stockVacio || 0}`}
                customIcon={<Ionicons name="archive-outline" size={esPC ? 33 : 24} color="#FFFFFF" />}
                color="secondary"
                subtitle="Envases vacíos en stock"
                valueSize={esPC ? 33 : undefined}
                titleSize={esPC ? 15 : undefined}
              />
            </View>

            <View style={esPC ? styles.cardHalf : styles.cardFull}>
              <StatsCard
                title="Envases Prestados"
                value={`${data?.envasesPrestados || 0}`}
                customIcon={<EnvasesPrestadosIcon size={esPC ? 33 : 24} color="#FFFFFF" />}
                color="warning"
                subtitle="Pendientes"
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
    padding: 10,
  },
  statsSection: {
    gap: 2,
  },
  statsSectionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 0,
  },
  cardFull: {
    width: '100%',
    marginBottom: 8,
  },
  cardHalf: {
    width: '48.5%',
    minHeight: 150,
    marginBottom: 16,
    
  },
  quickActionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
  },
  quickActionsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  quickActionsText: {
    fontSize: 14,
    color: '#6B7280',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

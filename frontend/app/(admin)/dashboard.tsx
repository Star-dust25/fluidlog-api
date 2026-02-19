import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import StatsCard from '@/components/common/StatsCard';
import { API_BASE_URL, API_ENDPOINTS } from '@/constants/api';

interface DashboardData {
  totalVentasHoy: number;
  totalEgresosHoy: number;
  totalClientes: number;
  stockBidonesAgua: number;
  stockBalonesGas: number;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.DASHBOARD_ADMIN}`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error('Error cargando dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      cargarDatos();
    }, [])
  );

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Bienvenida */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>
            ¡Bienvenid@, {user?.nombreCompleto}!
          </Text>
          <Text style={styles.welcomeSubtitle}>Panel de Administración</Text>
        </View>

        {/* Tarjetas estadisticas */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#3B82F6" />
          </View>
        ) : (
          <View style={styles.statsSection}>
            <StatsCard
              title="Ventas Hoy"
              value={`S/ ${(data?.totalVentasHoy || 0).toFixed(2)}`}
              icon="cash-outline"
              color="success"
            />
            
            <StatsCard
              title="Productos"
              value={`${(data?.stockBidonesAgua || 0) + (data?.stockBalonesGas || 0)}`}
              icon="cube-outline"
              color="primary"
            />
            
            <StatsCard
              title="Clientes"
              value={`${data?.totalClientes || 0}`}
              icon="people-outline"
              color="primary"
            />
            
            <StatsCard
              title="Egresos Hoy"
              value={`S/ ${(data?.totalEgresosHoy || 0).toFixed(2)}`}
              icon="trending-down-outline"
              color="error"
            />
          </View>
        )}

        {/* Acciones rápidas */}
        <View style={styles.quickActionsCard}>
          <Text style={styles.quickActionsTitle}>
            Acciones Rápidas
          </Text>
          <Text style={styles.quickActionsText}>
            Usa las pestañas inferiores para navegar por el sistema
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EFEFEF',
  },
  content: {
    padding: 16,
  },
  welcomeSection: {
    marginBottom: 24,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  statsSection: {
    gap: 16,
    marginBottom: 24,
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

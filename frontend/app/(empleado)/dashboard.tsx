import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import StatsCard from '@/components/common/StatsCard';

export default function EmpleadoDashboard() {
  const { user } = useAuth();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Bienvenida */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>
            ¡Hola, {user?.nombreCompleto}!
          </Text>
          <Text style={styles.welcomeSubtitle}>Panel de Empleado</Text>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsSection}>
          <View style={styles.statsRow}>
            <StatsCard
              title="Ventas Hoy"
              value="S/ 0.00"
              icon="cash-outline"
              color="success"
            />
            <StatsCard
              title="Mis Ventas"
              value="0"
              icon="clipboard-outline"
              color="primary"
            />
          </View>
        </View>

        {/* Acciones rápidas */}
        <View style={styles.quickActionsCard}>
          <Text style={styles.quickActionsTitle}>
            Acciones Disponibles
          </Text>
          <Text style={styles.quickActionsText}>
            • Registrar ventas{'\n'}
            • Ver productos disponibles{'\n'}
            • Consultar tu historial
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
  statsRow: {
    flexDirection: 'row',
    gap: 16,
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
    lineHeight: 22,
  },
});

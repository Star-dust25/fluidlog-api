import React, { ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon?: keyof typeof Ionicons.glyphMap;
  customIcon?: ReactNode;
  subtitle?: string;
  color?: 'primary' | 'success' | 'warning' | 'error' | 'secondary';
  /** Tamaño de fuente del valor principal. Por defecto 24. */
  valueSize?: number;
  /** Tamaño de fuente del título. Por defecto 12. */
  titleSize?: number;
}

export default function StatsCard({
  title,
  value,
  icon,
  customIcon,
  subtitle,
  color = 'primary',
  valueSize,
  titleSize,
}: StatsCardProps) {
  const getIconBackgroundColor = () => {
    switch (color) {
      case 'primary':
        return '#315762';
      case 'success':
        return '#10B981';
      case 'warning':
        return '#F59E0B';
      case 'error':
        return '#EF4444';
      case 'secondary':
        return '#2563EB';
      default:
        return '#315762';
    }
  };

  return (
    <Card style={styles.container}>
      <View style={styles.content}>
        <View style={styles.textContainer}>
          <Text style={[styles.title, titleSize ? { fontSize: titleSize } : undefined]}>
            {title}
          </Text>
          <Text style={[styles.value, valueSize ? { fontSize: valueSize } : undefined]}>{value}</Text>
          {subtitle && (
            <Text style={styles.subtitle}>{subtitle}</Text>
          )}
        </View>
        {(customIcon || icon) && (
          <View style={[styles.iconContainer, { backgroundColor: getIconBackgroundColor() }]}>
            {customIcon
              ? customIcon
              : icon
              ? <Ionicons name={icon} size={24} color="#FFFFFF" />
              : null}
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  textContainer: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  value: {
    color: '#111827',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  iconContainer: {
    borderRadius: 12,
    padding: 12,
  },
});

import React, { ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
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
  const { colors, isDark } = useTheme();

  const getIconBg = () => {
    switch (color) {
      case 'primary':
        return colors.primary;
      case 'success':
        return colors.success;
      case 'warning':
        return colors.warning;
      case 'error':
        return colors.error;
      case 'secondary':
        return colors.info;
      default:
        return colors.primary;
    }
  };

  return (
    <Card style={[styles.container, { borderColor: isDark ? '#FFFFFF' : '#000000', borderWidth: 1.5 }]}>
      <View style={styles.content}>
        <View style={styles.textContainer}>
          <Text
            style={[
              styles.title,
              { color: colors.textMuted },
              titleSize ? { fontSize: titleSize } : undefined,
            ]}
          >
            {title}
          </Text>
          <Text
            style={[
              styles.value,
              { color: colors.text },
              valueSize ? { fontSize: valueSize } : undefined,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {value}
          </Text>
          {subtitle && (
            <Text style={[styles.subtitle, { color: colors.tabInactive }]}>
              {subtitle}
            </Text>
          )}
        </View>
        {(customIcon || icon) && (
          <View style={[styles.iconContainer, { backgroundColor: getIconBg() }]}>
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
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  value: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
  },
  iconContainer: {
    borderRadius: 12,
    padding: 12,
  },
});

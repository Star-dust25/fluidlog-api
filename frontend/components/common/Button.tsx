import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, TouchableOpacityProps, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline';
  isLoading?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export default function Button({
  title,
  variant = 'primary',
  isLoading = false,
  size = 'medium',
  disabled,
  style,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();

  const getButtonStyle = (): ViewStyle[] => {
    const baseStyle: ViewStyle[] = [styles.button];

    if (variant === 'primary') baseStyle.push({ backgroundColor: colors.primary });
    if (variant === 'secondary') baseStyle.push({ backgroundColor: colors.surfaceAlt, borderWidth: 2, borderColor: colors.borderStrong });
    if (variant === 'outline') baseStyle.push({ backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.primary });

    if (size === 'small') baseStyle.push(styles.smallButton);
    if (size === 'large') baseStyle.push(styles.largeButton);

    if (disabled || isLoading) baseStyle.push(styles.disabledButton);

    if (style) baseStyle.push(style as ViewStyle);

    return baseStyle;
  };

  const getTextStyle = (): TextStyle[] => {
    const baseStyle: TextStyle[] = [styles.text];

    if (variant === 'primary') baseStyle.push({ color: colors.textOnPrimary });
    if (variant === 'secondary') baseStyle.push({ color: colors.textSecondary });
    if (variant === 'outline') baseStyle.push({ color: colors.primary });

    return baseStyle;
  };

  return (
    <TouchableOpacity
      style={getButtonStyle()}
      disabled={disabled || isLoading}
      activeOpacity={0.8}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.textOnPrimary : colors.primary} />
      ) : (
        <Text style={getTextStyle()}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  smallButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  largeButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  disabledButton: {
    opacity: 0.5,
  },
  text: {
    fontWeight: '600',
    fontSize: 16,
  },
});

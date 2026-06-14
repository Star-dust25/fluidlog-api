import React, { useState } from 'react';
import { View, Text, TextInput, TextInputProps, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  isPassword?: boolean;
  leftIcon?: keyof typeof Ionicons.glyphMap;
}

export default React.forwardRef<TextInput, InputProps>(function Input({
  label,
  error,
  isPassword = false,
  leftIcon,
  ...props
}, ref) {
  const [showPassword, setShowPassword] = useState(false);
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {label && <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          { backgroundColor: colors.surface, borderColor: colors.border },
          !!error && { borderColor: colors.error },
        ]}
      >
        {leftIcon && (
          <Ionicons
            name={leftIcon}
            size={18}
            color={colors.tabInactive}
            style={styles.leftIcon}
          />
        )}
        <TextInput
          style={[
            styles.input,
            { color: colors.text },
            leftIcon ? styles.inputWithLeftIcon : null,
            isPassword ? styles.inputWithRightIcon : null,
            Platform.OS === 'web' ? ({ outline: 'none' } as any) : null,
          ]}
          placeholderTextColor={colors.tabInactive}
          secureTextEntry={isPassword && !showPassword}
          textContentType={isPassword ? 'none' : undefined}
          autoComplete={isPassword ? 'off' : undefined}
          // @ts-ignore
          outlineStyle="none"
          {...props}
          ref={ref}
        />
        {isPassword && (
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.tabInactive}
            />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.errorContainer}>
        {error && <Text style={[styles.error, { color: colors.error }]}>{error}</Text>}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  errorContainer: {
    minHeight: 18,
    marginTop: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  leftIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15,
    minWidth: 0,
  },
  inputWithLeftIcon: {},
  inputWithRightIcon: {
    paddingRight: 4,
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
  },
  error: {
    fontSize: 12,
  },
});

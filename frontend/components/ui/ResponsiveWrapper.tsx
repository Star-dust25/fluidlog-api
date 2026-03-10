import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';

interface ResponsiveWrapperProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  maxWidth?: number;
}

export default function ResponsiveWrapper({
  children,
  style,
  maxWidth = 600,
}: ResponsiveWrapperProps) {
  return (
    <View style={styles.outer}>
      <View style={[styles.inner, { maxWidth }, style]}>
        {children}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  outer: {
    width: '100%',
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
  },
});

/**
 * ResponsiveWrapper
 *
 * Limita el ancho del contenido a `maxWidth` px y lo centra horizontalmente.
 * En pantallas más estrechas (móvil) ocupa el 100% del ancho de forma natural.
 *
 * Uso típico:
 *   <ScrollView>
 *     <ResponsiveWrapper>
 *       ...tarjetas, formularios, listas...
 *     </ResponsiveWrapper>
 *   </ScrollView>
 *
 * El fondo/color del ScrollView sigue ocupando el 100% del ancho para que
 * no queden franjas blancas a los lados en monitores anchos.
 */
import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';

interface ResponsiveWrapperProps {
  children: React.ReactNode;
  /** Estilos adicionales para el contenedor interno (ej. padding). */
  style?: StyleProp<ViewStyle>;
  /** Ancho máximo en píxeles. Por defecto 600. */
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
  /** Ocupa todo el ancho disponible para que el fondo del padre se extienda. */
  outer: {
    width: '100%',
  },
  /** Contenedor interno: centrado y con ancho máximo. */
  inner: {
    width: '100%',
    alignSelf: 'center',
  },
});

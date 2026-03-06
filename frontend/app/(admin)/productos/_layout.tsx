import { Stack } from 'expo-router';

// Garantiza que al recargar/deep-link siempre se inicie desde el index,
// preservando el historial del Stack y el botón Atrás correctamente.
export const unstable_settings = { initialRouteName: 'index' };

export default function ProductosLayout() {
  return (
    <Stack
      initialRouteName="index"
      screenOptions={{
        headerStyle: { backgroundColor: '#315762' },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="prestamos-envases"
        options={{
          title: 'Préstamos de Envases',
          headerRight: () => null,
          headerBackTitle: 'Productos',
          animation: 'none',
        }}
      />
    </Stack>
  );
}

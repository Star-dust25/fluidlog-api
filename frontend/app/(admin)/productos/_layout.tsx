import { Stack } from 'expo-router';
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
          headerBackTitle: 'Productos',
          animation: 'slide_from_right',
        }}
      />
    </Stack>
  );
}
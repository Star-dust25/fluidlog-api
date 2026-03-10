import { Redirect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#315762" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user?.rol === 'ADMIN') {
    return <Redirect href="/(admin)/dashboard" />;
  } else if (user?.rol === 'EMPLEADO') {
    return <Redirect href="/(empleado)/dashboard" />;
  }

  return <Redirect href="/(auth)/login" />;
}

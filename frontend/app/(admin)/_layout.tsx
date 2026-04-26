import { Tabs, Redirect, useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import {
  View,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import {
  DashboardIcon,
  ProductosIcon,
  VentasIcon,
  PersonalIcon,
  FinanzasIcon,
} from "@/components/ui/custom-tab-icons";
import { PerfilIcon } from "@/components/ui/custom-icons";

export default function AdminLayout() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#315762" />
      </View>
    );
  }

  if (!isAuthenticated || user?.rol !== "ADMIN") {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#315762",
        tabBarInactiveTintColor: "#9CA3AF",
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: esPC ? 2 : 1,
          borderTopColor: esPC ? "#D1D5DB" : "#E5E7EB",
          paddingHorizontal: 20,
          paddingBottom: 8,
          height: esPC ? 72 : 65,
        },
        tabBarLabelStyle: {
          fontSize: esPC ? 16 : 12,
        },
        headerStyle: {
          backgroundColor: "#315762",
        },
        headerTintColor: "#FFFFFF",
        headerTitleStyle: {
          fontWeight: "bold",
        },
        headerRight: () => (
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => router.push("/(admin)/perfil")}
          >
            <PerfilIcon size={28} color="#FFFFFF" />
          </TouchableOpacity>
        ),
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) => <DashboardIcon size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="productos"
        options={{
          title: "Productos",
          tabBarIcon: ({ color }) => <ProductosIcon size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="ventas"
        options={{
          title: "Ventas",
          tabBarIcon: ({ color }) => <VentasIcon size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="personal"
        options={{
          title: "Personal",
          tabBarIcon: ({ color }) => <PersonalIcon size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="finanzas"
        options={{
          title: "Finanzas",
          tabBarIcon: ({ color }) => <FinanzasIcon size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          href: null,
        }}
      />
      <Tabs.Screen
        name="nueva-venta"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="nuevo-egreso"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="compra-multimarca"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="nuevo-cliente"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="nuevo-empleado"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="prestamos-envases"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="nuevo-producto"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="nuevo-prestamo"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="editar-producto"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  profileButton: {
    marginRight: 16,
    padding: 4,
  },
});

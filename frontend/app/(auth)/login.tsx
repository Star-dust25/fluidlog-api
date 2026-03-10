import React from "react";
import {
  View,
  Text,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import LoginForm from "@/components/auth/LoginForm";

const Wrapper = Platform.OS === "ios" ? KeyboardAvoidingView : View;

export default function LoginScreen() {
  return (
    <Wrapper
      {...(Platform.OS === "ios" ? { behavior: "padding" } : {})}
      style={styles.container}
    >
      <StatusBar style="light" />
      <View style={styles.content}>
        {/* Cabecera con logo */}
        <View style={styles.header}>
          <Image
            source={require("../../assets/images/pngwing.com.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.titleBrand}>
            <Text style={styles.titleFluid}>Fluid</Text>
            <Text style={styles.titleLog}>Log</Text>
          </Text>
        </View>

        {/* Tarjeta del formulario */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Iniciar sesión</Text>
          <LoginForm />
        </View>
      </View>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1C3D47",
  },
  content: {
    paddingTop: 60,
    paddingHorizontal: 24,
    maxWidth: 400,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: 10,
  },
  titleBrand: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginTop: 6,
  },
  titleFluid: {
    color: "#FFFFFF",
  },
  titleLog: {
    color: "#F97316",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingTop: 28,
    paddingBottom: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1C3D47",
    marginBottom: 24,
  },
});

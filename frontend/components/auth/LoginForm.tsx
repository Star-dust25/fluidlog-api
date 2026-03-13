import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useFormValidation } from "@/hooks/useFormValidation";
import Input from "@/components/common/Input";
import Button from "@/components/common/Button";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();
  const { getError, setFieldError, clearFieldError, clearAllErrors } =
    useFormValidation();

  const validateFields = (): boolean => {
    clearAllErrors();
    let isValid = true;

    if (!username.trim()) {
      setFieldError("username", "El usuario es requerido");
      isValid = false;
    }

    if (!password.trim()) {
      setFieldError("password", "La contraseña es requerida");
      isValid = false;
    }

    return isValid;
  };

  const handleLogin = async () => {
    if (!validateFields()) {
      return;
    }

    setIsLoading(true);
    try {
      const userData = await login(username.trim(), password.trim());
      clearAllErrors();

      // Redirigir al dashboard correspondiente según el rol
      if (userData?.rol === "ADMIN") {
        router.replace("/(admin)/dashboard");
      } else if (userData?.rol === "EMPLEADO") {
        router.replace("/(empleado)/dashboard");
      } else {
        router.replace("/");
      }
    } catch (error: any) {
      let errorMessage = "Usuario o contraseña incorrectos";
      if (error.message?.includes("Network request failed")) {
        errorMessage =
          "No se puede conectar al servidor. Verifica que el backend esté ejecutándose.";
        setFieldError("username", errorMessage);
        setFieldError("password", errorMessage);
      } else if (error.message?.includes("desactivada")) {
        setFieldError("username", error.message);
      } else {
        setFieldError("username", errorMessage);
        setFieldError("password", errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    if (getError("username")) {
      clearFieldError("username");
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (getError("password")) {
      clearFieldError("password");
    }
  };

  return (
    <View>
      <Input
        label="Usuario"
        placeholder="Ingresa tu usuario"
        value={username}
        onChangeText={handleUsernameChange}
        error={getError("username")}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!isLoading}
        leftIcon="person-outline"
        keyboardType="email-address"
        textContentType="username"
      />

      <Input
        label="Contraseña"
        placeholder="Ingresa tu contraseña"
        value={password}
        onChangeText={handlePasswordChange}
        error={getError("password")}
        isPassword
        autoCapitalize="none"
        autoCorrect={false}
        editable={!isLoading}
        onSubmitEditing={handleLogin}
        leftIcon="lock-closed-outline"
        textContentType="password"
      />

      <Button
        title="Ingresar"
        onPress={handleLogin}
        isLoading={isLoading}
        variant="primary"
        size="large"
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: 6,
  },
});

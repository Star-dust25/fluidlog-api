import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeMode } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

// ─── Constantes ────────────────────────────────────────────────────────────────

const THEME_OPTIONS: {
  value: ThemeMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "light", label: "Claro", icon: "sunny-outline" },
  { value: "dark", label: "Oscuro", icon: "moon-outline" },
  { value: "system", label: "Sistema", icon: "phone-portrait-outline" },
];

// ─── Componente principal ──────────────────────────────────────────────────────

function limpiarNombre(nombre: string): string {
  return (nombre ?? "")
    .split(" ")
    .filter((p) => {
      const t = p.toLowerCase().trim();
      return t !== "na" && t !== "null" && t !== "-" && t !== "";
    })
    .join(" ")
    .trim();
}

export default function ProfileContent() {
  const { user, logout } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const { width } = useWindowDimensions();
  const [modalVisible, setModalVisible] = useState(false);

  const esPC = width > 768;
  const s = useMemo(() => createStyles(colors, esPC), [colors, esPC]);

  const handleLogout = async () => {
    setModalVisible(false);
    await logout();
  };

  const nombreMostrar = limpiarNombre(user?.nombreCompleto ?? "");
  const nombreFinal = nombreMostrar || "Usuario";

  const initials = nombreFinal
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const rolLabel = user?.rol === "ADMIN" ? "Administrador" : "Empleado";

  return (
    <SafeAreaView style={s.safe} edges={["bottom"]}>
      <View style={s.wrapper}>
        <View style={s.layout}>
          {/* ── Columna izquierda: identidad ── */}
          <View style={s.identityCol}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{initials || "?"}</Text>
            </View>
            <Text style={s.name} numberOfLines={2}>
              {nombreFinal}
            </Text>
          </View>

          {/* ── Columna derecha: ajustes ── */}
          <View style={s.settingsCol}>
            {/* Info de cuenta */}
            <View style={s.infoCard}>
              <InfoItem
                icon="person-outline"
                label="Nombre"
                value={nombreFinal}
                colors={colors}
                s={s}
              />
              <View style={s.infoDivider} />
              <InfoItem
                icon="shield-checkmark-outline"
                label="Rol"
                value={rolLabel}
                colors={colors}
                s={s}
              />
            </View>

            {/* Tema + logout */}
            <View style={s.bottomRow}>
              {/* Selector de tema */}
              <View style={s.themeCard}>
                <Text style={s.themeLabel}>Apariencia</Text>
                <View style={s.themeRow}>
                  {THEME_OPTIONS.map((opt) => {
                    const active = mode === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        style={[s.themePill, active && s.themePillActive]}
                        onPress={() => setMode(opt.value)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={opt.icon}
                          size={esPC ? 20 : 18}
                          color={
                            active ? colors.textOnPrimary : colors.textMuted
                          }
                        />
                        <Text
                          style={[
                            s.themePillText,
                            active && s.themePillTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Logout */}
              <TouchableOpacity
                style={s.logoutBtn}
                onPress={() => setModalVisible(true)}
                activeOpacity={0.65}
              >
                <Ionicons
                  name="log-out-outline"
                  size={20}
                  color={colors.error}
                />
                <Text style={s.logoutText}>Cerrar sesión</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ── Modal ── */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>¿Cerrar sesión?</Text>
            <Text style={s.modalMsg}>
              Tu sesión se cerrará. Podrás volver a iniciar sesión en cualquier
              momento.
            </Text>
            <View style={s.modalBtns}>
              <TouchableOpacity
                style={s.modalBtnCancel}
                onPress={() => setModalVisible(false)}
              >
                <Text style={s.modalBtnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.modalBtnConfirm}
                onPress={handleLogout}
              >
                <Text style={s.modalBtnConfirmText}>Cerrar sesión</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Fila de info ──────────────────────────────────────────────────────────────

function InfoItem({
  icon,
  label,
  value,
  colors,
  s,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  colors: ThemePalette;
  s: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={s.infoRow}>
      <View style={s.infoIconWrap}>
        <Ionicons name={icon} size={20} color={colors.text} />
      </View>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

// ─── Estilos dinámicos ─────────────────────────────────────────────────────────

const createStyles = (c: ThemePalette, esPC: boolean) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    wrapper: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: esPC ? 48 : 20,
      maxWidth: esPC ? 960 : 500,
      width: "100%",
      alignSelf: "center",
    },

    // ── Layout responsivo ──
    layout: {
      flexDirection: esPC ? "row" : "column",
      alignItems: esPC ? "stretch" : "center",
      gap: esPC ? 28 : 20,
    },

    // ── Identidad ──
    identityCol: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderRadius: 24,
      paddingVertical: esPC ? 40 : 28,
      paddingHorizontal: esPC ? 40 : 28,
      ...(esPC ? { width: 280 } : { width: "100%" }),
    },
    avatar: {
      width: esPC ? 90 : 76,
      height: esPC ? 90 : 76,
      borderRadius: esPC ? 45 : 38,
      backgroundColor: c.primary,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    avatarText: {
      fontSize: esPC ? 32 : 28,
      fontWeight: "700",
      color: c.textOnPrimary,
      letterSpacing: 1,
    },
    name: {
      fontSize: esPC ? 22 : 20,
      fontWeight: "700",
      color: c.text,
      textAlign: "center",
      marginBottom: 10,
    },
    roleBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.roleBadgeBg,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 20,
    },
    roleDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: c.roleBadgeText,
    },
    roleText: {
      fontSize: esPC ? 14 : 13,
      fontWeight: "600",
      color: c.roleBadgeText,
      letterSpacing: 0.3,
    },

    // ── Ajustes ──
    settingsCol: {
      flex: esPC ? 1 : undefined,
      width: esPC ? undefined : "100%",
      gap: 16,
      justifyContent: "center",
    },

    // Info card
    infoCard: {
      backgroundColor: c.surface,
      borderRadius: 20,
      paddingVertical: 6,
      paddingHorizontal: 18,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 16,
      gap: 14,
    },
    infoIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: c.avatarBg,
      justifyContent: "center",
      alignItems: "center",
    },
    infoLabel: {
      fontSize: esPC ? 15 : 14,
      fontWeight: "500",
      color: c.textMuted,
      width: 70,
    },
    infoValue: {
      flex: 1,
      fontSize: esPC ? 16 : 15,
      fontWeight: "600",
      color: c.text,
      textAlign: "right",
    },
    infoDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: 52,
    },

    // ── Bottom row (tema + logout) ──
    bottomRow: {
      flexDirection: esPC ? "row" : "column",
      gap: 16,
    },
    themeCard: {
      flex: esPC ? 1 : undefined,
      backgroundColor: c.surface,
      borderRadius: 20,
      padding: 18,
    },
    themeLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: c.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      marginBottom: 12,
    },
    themeRow: {
      flexDirection: "row",
      gap: 8,
    },
    themePill: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: esPC ? 12 : 11,
      borderRadius: 12,
      backgroundColor: c.background,
    },
    themePillActive: {
      backgroundColor: c.primary,
    },
    themePillText: {
      fontSize: esPC ? 14 : 13,
      fontWeight: "600",
      color: c.textMuted,
    },
    themePillTextActive: {
      color: c.textOnPrimary,
    },

    // Logout
    logoutBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: c.surface,
      borderRadius: 20,
      paddingVertical: 16,
      ...(esPC ? { paddingHorizontal: 28 } : {}),
    },
    logoutText: {
      fontSize: esPC ? 16 : 15,
      fontWeight: "600",
      color: c.error,
    },

    // ── Modal ──
    overlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
    },
    modal: {
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 40,
      alignItems: "center",
      maxWidth: 440,
      width: "92%",
      borderWidth: 1,
      borderColor: c.border,
    },
    modalIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: c.logoutBg,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    modalTitle: {
      fontSize: 24,
      fontWeight: "800",
      color: c.text,
      marginBottom: 12,
    },
    modalMsg: {
      fontSize: 16,
      color: c.textMuted,
      textAlign: "center",
      lineHeight: 24,
      marginBottom: 32,
    },
    modalBtns: {
      flexDirection: "row",
      gap: 16,
      width: "100%",
    },
    modalBtnCancel: {
      flex: 1,
      paddingVertical: 16,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: c.border,
    },
    modalBtnCancelText: {
      fontSize: 16,
      fontWeight: "700",
      color: c.textSecondary,
    },
    modalBtnConfirm: {
      flex: 1,
      paddingVertical: 16,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: c.error,
    },
    modalBtnConfirmText: {
      fontSize: 16,
      fontWeight: "700",
      color: "#FFFFFF",
    },
  });

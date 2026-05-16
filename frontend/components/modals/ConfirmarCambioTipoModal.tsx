import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTheme } from "@/contexts/ThemeContext";

interface ConfirmarCambioTipoModalProps {
  visible: boolean;
  tipoActualLabel: string;
  tipoNuevoLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmarCambioTipoModal({
  visible,
  tipoActualLabel,
  tipoNuevoLabel,
  onCancel,
  onConfirm,
}: ConfirmarCambioTipoModalProps) {
  const { colors, isDark } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.text }]}>
              Confirmar cambio de tipo
            </Text>
          </View>

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Vas a cambiar de <Text style={{ color: colors.text, fontWeight: "700" }}>{tipoActualLabel}</Text> a <Text style={{ color: colors.text, fontWeight: "700" }}>{tipoNuevoLabel}</Text>.
          </Text>

          <View
            style={[
              styles.warningBox,
              {
                backgroundColor: isDark
                  ? "rgba(239, 68, 68, 0.1)"
                  : "rgba(239, 68, 68, 0.05)",
                borderColor: "rgba(239, 68, 68, 0.3)",
              },
            ]}
          >
            <Text style={[styles.warningTitle, { color: colors.error }]}>
              ATENCION:
            </Text>
            <Text style={[styles.warningText, { color: colors.error }]}>
              Se perderá todo lo cargado en Envases Vacíos Entregados y en
              Productos Cargados a Recibir.
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[
                styles.btnCancel,
                {
                  backgroundColor: isDark ? colors.surfaceAlt : "#F3F4F6",
                  borderColor: colors.borderStrong,
                },
              ]}
              onPress={onCancel}
            >
              <Text style={[styles.btnCancelText, { color: colors.text }]}>
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnConfirm, { backgroundColor: colors.error }]}
              onPress={onConfirm}
            >
              <Text style={styles.btnConfirmText}>Si, cambiar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 600,
    borderRadius: 24,
    borderWidth: 1,
    padding: 32,
    gap: 20,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  headerRow: {
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
  },
  warningBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 8,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.5,
  },
  warningText: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 16,
    marginTop: 8,
  },
  btnCancel: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCancelText: {
    fontSize: 16,
    fontWeight: "700",
  },
  btnConfirm: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnConfirmText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});

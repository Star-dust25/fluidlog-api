import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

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
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Ionicons name="alert-circle" size={22} color="#B91C1C" />
            <Text style={styles.title}>Confirmar cambio de tipo</Text>
          </View>

          <Text style={styles.subtitle}>
            Vas a cambiar de {tipoActualLabel} a {tipoNuevoLabel}.
          </Text>

          <View style={styles.warningBox}>
            <Text style={styles.warningTitle}>Atencion:</Text>
            <Text style={styles.warningText}>
              Se perdera todo lo cargado en Envases Vacios Entregados (Por
              Marca) y en Productos Cargados (Marca a Recibir).
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.btnCancel} onPress={onCancel}>
              <Text style={styles.btnCancelText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnConfirm} onPress={onConfirm}>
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
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  subtitle: {
    fontSize: 13,
    color: "#374151",
    fontWeight: "500",
  },
  warningBox: {
    borderWidth: 1,
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  warningTitle: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  warningText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  btnCancel: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  btnCancelText: {
    color: "#374151",
    fontSize: 14,
    fontWeight: "700",
  },
  btnConfirm: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: "#B91C1C",
    alignItems: "center",
    justifyContent: "center",
  },
  btnConfirmText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});

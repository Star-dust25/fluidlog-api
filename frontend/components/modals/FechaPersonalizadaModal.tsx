import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import Button from "@/components/common/Button";

interface FechaPersonalizadaModalProps {
  visible: boolean;
  onClose: () => void;
  onAplicar: (fechaInicio: string, fechaFin: string) => void;
}

export default function FechaPersonalizadaModal({
  visible,
  onClose,
  onAplicar,
}: FechaPersonalizadaModalProps) {
  const [fechaInicio, setFechaInicio] = useState(new Date());
  const [fechaFin, setFechaFin] = useState(new Date());
  const [showInicio, setShowInicio] = useState(false);
  const [showFin, setShowFin] = useState(false);

  const formatearFecha = (fecha: Date): string => {
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, "0");
    const day = String(fecha.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatearFechaDisplay = (fecha: Date): string => {
    const day = fecha.getDate().toString().padStart(2, "0");
    const month = (fecha.getMonth() + 1).toString().padStart(2, "0");
    const year = fecha.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleAplicar = () => {
    onAplicar(formatearFecha(fechaInicio), formatearFecha(fechaFin));
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons name="calendar-number" size={24} color="#315762" />
              <Text style={styles.headerTitle}>Fecha Personalizada</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body}>
            {/* Fecha Inicio */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Fecha Inicio</Text>
              {Platform.OS === "web" ? (
                <input
                  type="date"
                  value={formatearFecha(fechaInicio)}
                  onChange={(e) =>
                    setFechaInicio(new Date(e.target.value + "T00:00:00"))
                  }
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid #D1D5DB",
                    fontSize: 16,
                    fontFamily: "inherit",
                  }}
                />
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowInicio(true)}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={20}
                      color="#315762"
                    />
                    <Text style={styles.dateButtonText}>
                      {formatearFechaDisplay(fechaInicio)}
                    </Text>
                  </TouchableOpacity>
                  {showInicio && (
                    <DateTimePicker
                      value={fechaInicio}
                      mode="date"
                      display="default"
                      onChange={(_event, selectedDate) => {
                        setShowInicio(false);
                        if (selectedDate) setFechaInicio(selectedDate);
                      }}
                    />
                  )}
                </>
              )}
            </View>

            {/* Fecha Fin */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Fecha Fin</Text>
              {Platform.OS === "web" ? (
                <input
                  type="date"
                  value={formatearFecha(fechaFin)}
                  onChange={(e) =>
                    setFechaFin(new Date(e.target.value + "T00:00:00"))
                  }
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid #D1D5DB",
                    fontSize: 16,
                    fontFamily: "inherit",
                  }}
                />
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowFin(true)}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={20}
                      color="#315762"
                    />
                    <Text style={styles.dateButtonText}>
                      {formatearFechaDisplay(fechaFin)}
                    </Text>
                  </TouchableOpacity>
                  {showFin && (
                    <DateTimePicker
                      value={fechaFin}
                      mode="date"
                      display="default"
                      onChange={(_event, selectedDate) => {
                        setShowFin(false);
                        if (selectedDate) setFechaFin(selectedDate);
                      }}
                    />
                  )}
                </>
              )}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <View style={styles.buttonRow}>
              <View style={styles.buttonWrapper}>
                <Button
                  title="Cancelar"
                  onPress={onClose}
                  variant="secondary"
                />
              </View>
              <View style={styles.buttonWrapper}>
                <Button
                  title="Aplicar"
                  onPress={handleAplicar}
                  variant="primary"
                />
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "60%",
    maxWidth: 700,
    alignSelf: "center",
    width: "100%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
  },
  closeButton: {
    padding: 4,
  },
  body: {
    padding: 16,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
  },
  dateButtonText: {
    fontSize: 16,
    color: "#111827",
    fontWeight: "500",
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
  },
  buttonWrapper: {
    flex: 1,
  },
});

import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import Button from "@/components/common/Button";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemePalette } from "@/constants/colors";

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
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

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
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable
          style={styles.modalContent}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons
                name="calendar-number"
                size={24}
                color={isDark ? colors.text : colors.primary}
              />
              <Text style={styles.headerTitle}>Fecha Personalizada</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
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
                    border: `1px solid ${colors.border}`,
                    backgroundColor: colors.surfaceAlt,
                    color: colors.text,
                    fontSize: 16,
                    fontFamily: "inherit",
                    outline: "none",
                    colorScheme: isDark ? "dark" : "light",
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
                      color={isDark ? colors.text : colors.primary}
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
                    border: `1px solid ${colors.border}`,
                    backgroundColor: colors.surfaceAlt,
                    color: colors.text,
                    fontSize: 16,
                    fontFamily: "inherit",
                    outline: "none",
                    colorScheme: isDark ? "dark" : "light",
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
                      color={isDark ? colors.text : colors.primary}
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
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (c: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 16,
    },
    modalContent: {
      backgroundColor: c.surface,
      borderRadius: 24,
      maxHeight: "80%",
      maxWidth: 450,
      width: "100%",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.25,
      shadowRadius: 15,
      elevation: 10,
      overflow: "hidden",
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    headerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: c.text,
    },
    closeButton: {
      padding: 4,
    },
    body: {
      padding: 20,
    },
    inputGroup: {
      marginBottom: 24,
    },
    label: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textSecondary,
      marginBottom: 10,
    },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      backgroundColor: c.surfaceAlt,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: 12,
    },
    dateButtonText: {
      fontSize: 16,
      color: c.text,
      fontWeight: "500",
    },
    footer: {
      padding: 20,
      backgroundColor: isDark ? c.surfaceAlt : c.surface,
      borderTopWidth: 1,
      borderTopColor: c.divider,
    },
    buttonRow: {
      flexDirection: "row",
      gap: 12,
    },
    buttonWrapper: {
      flex: 1,
    },
  });

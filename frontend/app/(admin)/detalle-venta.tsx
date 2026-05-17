import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions,
  Animated,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useTheme } from "@/contexts/ThemeContext";
import { ThemePalette } from "@/constants/colors";

interface DetalleVentaItem {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvaseAplicado: number;
  subtotal: number;
  canje: boolean;
}

interface Venta {
  id: number;
  fechaVenta: string;
  total: number;
  tipoVenta: "CONTADO" | "CREDITO";
  estado?: string;
  usuarioId: number;
  usuarioNombre: string;
  clienteId: number;
  clienteNombre: string;
  detalles: DetalleVentaItem[];
  montoPagado?: number;
  saldoPendiente?: number;
  fechaVencimiento?: string;
}

function limpiarNombre(nombre: string): string {
  return (
    (nombre ?? "")
      .split(" ")
      .filter(
        (p) =>
          p.toLowerCase() !== "na" &&
          p.toLowerCase() !== "null" &&
          p.trim() !== "",
      )
      .join(" ")
      .trim() || "Cliente General"
  );
}

export default function DetalleVentaScreen() {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const esPC = width > 768;
  const styles = useMemo(() => createStyles(colors, isDark, esPC), [colors, isDark, esPC]);

  const params = useLocalSearchParams<{ id: string; tipo: "CONTADO" | "CREDITO" }>();
  const [loading, setLoading] = useState(true);
  const [venta, setVenta] = useState<Venta | null>(null);
  const [isMarcandoPagado, setIsMarcandoPagado] = useState(false);
  const [confirmPagoVisible, setConfirmPagoVisible] = useState(false);

  // Success Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const toastTranslateY = useRef(new Animated.Value(-100)).current;
  const toastOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (params.id && params.tipo) {
      cargarDetalle();
    } else {
      Alert.alert("Error", "Faltan parámetros para cargar el detalle.");
      router.back();
    }
  }, [params.id, params.tipo]);

  const cargarDetalle = async () => {
    setLoading(true);
    try {
      const isCredito = params.tipo === "CREDITO";
      const endpoint = isCredito
        ? `${API_ENDPOINTS.VENTAS_CREDITO}/${params.id}`
        : `${API_ENDPOINTS.VENTAS}/${params.id}`;

      const data = await apiClient<any>(endpoint);

      if (isCredito) {
        setVenta({
          id: data.id,
          fechaVenta: data.fechaVenta,
          total: Number(data.montoTotal ?? 0),
          tipoVenta: "CREDITO" as const,
          estado: data.estado ?? "PENDIENTE",
          usuarioId: data.usuarioRegistroId ?? 0,
          usuarioNombre: data.usuarioRegistroNombre ?? "",
          clienteId: data.clienteCreditoId ?? 0,
          clienteNombre: data.clienteCreditoNombre ?? "",
          montoPagado: Number(data.montoPagado ?? 0),
          saldoPendiente: Number(data.saldoPendiente ?? 0),
          fechaVencimiento: data.fechaVencimiento ?? null,
          detalles: (data.detalles ?? []).map((d: any) => ({
            id: d.id,
            productoId: d.productoId,
            productoNombre: d.productoNombre,
            cantidad: d.cantidad,
            precioUnitario: Number(d.precioUnitario ?? 0),
            precioEnvaseAplicado: Number(d.precioEnvaseAplicado ?? 0),
            subtotal: Number(d.subtotal ?? 0),
            canje: d.canje ?? d.entregaEnvaseVacio ?? false,
          })),
        });
      } else {
        setVenta({
          ...data,
          tipoVenta: "CONTADO" as const,
          detalles: (data.detalles ?? []).map((d: any) => ({
            ...d,
            canje: d.canje ?? d.entregaEnvaseVacio ?? false,
          })),
        });
      }
    } catch (error) {
      Alert.alert("Error", "No se pudo cargar el detalle de la venta.");
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const ejecutarPago = async () => {
    if (!venta) return;
    setIsMarcandoPagado(true);
    try {
      await apiClient(
        `${API_ENDPOINTS.VENTAS_CREDITO}/${venta.id}/marcar-pagado`,
        { method: "PATCH" },
      );
      setVenta((prev) =>
        prev ? { ...prev, estado: "PAGADO", montoPagado: prev.total, saldoPendiente: 0 } : null,
      );
      mostrarToast();
    } catch (error: any) {
      Alert.alert("Error", error.message || "No se pudo marcar como pagado.");
    } finally {
      setIsMarcandoPagado(false);
    }
  };

  const mostrarToast = () => {
    setToastVisible(true);
    Animated.parallel([
      Animated.timing(toastTranslateY, {
        toValue: 20,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start();

    setTimeout(() => {
      Animated.parallel([
        Animated.timing(toastTranslateY, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setToastVisible(false);
      });
    }, 2200);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Cargando detalle...
        </Text>
      </SafeAreaView>
    );
  }

  if (!venta) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.text }]}>
          No se encontró la venta
        </Text>
        <TouchableOpacity
          style={[styles.btnBackError, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
        >
          <Text style={{ color: colors.textOnPrimary, fontWeight: "600" }}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle de Venta</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Body Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, esPC && styles.scrollContentPC]}
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.detalleCard}>
          <View style={styles.detalleVentaHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.detalleVentaCliente} numberOfLines={2}>
                {limpiarNombre(venta.clienteNombre)}
              </Text>
              <Text style={styles.detalleVentaFecha}>
                {new Date(venta.fechaVenta).toLocaleString("es-PE", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
              {venta.usuarioNombre ? (
                <Text style={styles.detalleVentaFecha}>
                  Vendedor: {venta.usuarioNombre}
                </Text>
              ) : null}
            </View>

            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <View
                style={[
                  styles.ventaCardBadge,
                  venta.tipoVenta === "CREDITO"
                    ? styles.ventaCardBadgeCredito
                    : styles.ventaCardBadgeContado,
                ]}
              >
                <Text
                  style={[
                    styles.ventaCardBadgeText,
                    {
                      color: isDark
                        ? venta.tipoVenta === "CREDITO"
                          ? colors.warning
                          : "#FFFFFF"
                        : venta.tipoVenta === "CREDITO"
                          ? "#92400E"
                          : "#065F46",
                    },
                  ]}
                >
                  {venta.tipoVenta === "CREDITO" ? "Crédito" : "Contado"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.detalleVentaBody}>
            {venta.tipoVenta === "CREDITO" && (
              <View style={styles.detalleVentaCreditoCard}>
                <View style={{ flexDirection: "row", alignItems: "center", flex: esPC ? 1 : undefined }}>
                  <Ionicons
                    name={venta.estado === "PAGADO" ? "checkmark-circle" : "time"}
                    size={24}
                    color={venta.estado === "PAGADO" ? colors.success : colors.warning}
                  />
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text
                      style={[
                        styles.detalleVentaCreditoEstado,
                        { color: venta.estado === "PAGADO" ? colors.success : colors.warning },
                      ]}
                    >
                      {venta.estado === "PAGADO" ? "Cobrado" : "Pendiente de cobro"}
                    </Text>
                    {venta.fechaVencimiento && (
                      <Text style={styles.detalleVentaFecha}>
                        Vencimiento: {new Date(venta.fechaVencimiento).toLocaleDateString("es-PE")}
                      </Text>
                    )}
                  </View>
                </View>
                {venta.estado !== "PAGADO" ? (
                  <TouchableOpacity
                    style={[styles.headerPagarBtn, isMarcandoPagado && { opacity: 0.7 }]}
                    onPress={() => setConfirmPagoVisible(true)}
                    disabled={isMarcandoPagado}
                    activeOpacity={0.8}
                  >
                    {isMarcandoPagado ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
                        <Text style={styles.headerPagarText}>Marcar como Pagado</Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : (
                  <View style={styles.headerPagadoBadge}>
                    <Ionicons name="checkmark-done-circle" size={16} color={colors.success} />
                    <Text style={styles.headerPagadoBadgeText}>Marcado como pagado</Text>
                  </View>
                )}
              </View>
            )}

            <Text style={styles.detalleSeccionLabel}>PRODUCTOS ADQUIRIDOS</Text>

            {venta.detalles.map((d, index) => {
              const precioEnvaseUnit = d.precioEnvaseAplicado ?? 0;
              const envaseGratis = d.canje === true || precioEnvaseUnit === 0;
              const costoGas = d.precioUnitario * d.cantidad;
              const costoEnvase = envaseGratis ? 0 : precioEnvaseUnit * d.cantidad;

              return (
                <View key={d.id} style={styles.ticketItem}>
                  <Text style={styles.ticketProductoNombre}>{d.productoNombre}</Text>
                  <View style={styles.ticketPrecioRow}>
                    <Text style={styles.ticketQtyPrecio}>
                      {d.cantidad} × S/ {d.precioUnitario.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                    </Text>
                    <Text style={styles.ticketSubtotal}>
                      S/ {costoGas.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                  {!envaseGratis && costoEnvase > 0 && (
                    <View style={styles.ticketPrecioRow}>
                      <Text style={[styles.ticketQtyPrecio, { color: colors.warning }]}>
                        Sin envase (+S/ {precioEnvaseUnit.toLocaleString("es-PE", { minimumFractionDigits: 2 })} × {d.cantidad})
                      </Text>
                      <Text style={[styles.ticketSubtotal, { color: colors.warning }]}>
                        +S/ {costoEnvase.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                      </Text>
                    </View>
                  )}
                  {d.canje ? (
                    <View style={styles.envaseEntregadoRow}>
                      <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                      <Text style={styles.envaseEntregadoText}>Envase entregado</Text>
                    </View>
                  ) : (
                    <View style={styles.envaseNoRow}>
                      <Ionicons name="alert-circle" size={14} color={colors.warning} />
                      <Text style={styles.envaseNoText}>Sin envase</Text>
                    </View>
                  )}
                  {index < venta.detalles.length - 1 && (
                    <View style={styles.ticketItemSeparator} />
                  )}
                </View>
              );
            })}
          </View>

          <View style={styles.ticketTotalStickyFooter}>
            <View style={styles.ticketTotalRow}>
              <Text style={styles.ticketTotalLabel}>TOTAL DE VENTA</Text>
              <Text style={styles.ticketTotalValor}>
                S/ {venta.total.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>

          {venta.tipoVenta === "CREDITO" && (
            <View style={styles.detalleVentaCreditoInfo}>
              <View style={styles.creditoInfoRow}>
                <Text style={styles.creditoInfoLabel}>Monto Cobrado:</Text>
                <Text style={[styles.creditoInfoValue, { color: colors.success }]}>
                  S/ {Number(venta.montoPagado ?? 0).toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                </Text>
              </View>
              <View style={styles.creditoInfoRow}>
                <Text style={styles.creditoInfoLabel}>Saldo Pendiente:</Text>
                <Text style={[styles.creditoInfoValue, { color: colors.error }]}>
                  S/ {Number(venta.saldoPendiente ?? 0).toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal Confirmar Pago */}
      <Modal
        visible={confirmPagoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmPagoVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmContainer}>
            <Text style={styles.confirmTitle}>¿Estás seguro?</Text>
            <Text style={styles.confirmMessage}>
              Confirma que el cliente ha cancelado la totalidad de esta deuda.
            </Text>
            <View style={styles.confirmBtnRow}>
              <TouchableOpacity
                style={styles.confirmCancelBtn}
                onPress={() => setConfirmPagoVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmOkBtn}
                onPress={() => {
                  setConfirmPagoVisible(false);
                  ejecutarPago();
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmOkText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Success Toast */}
      {toastVisible && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastOverlay,
            {
              transform: [{ translateY: toastTranslateY }],
              opacity: toastOpacity,
            },
          ]}
        >
          <View style={[styles.toastContent, { backgroundColor: colors.success }]}>
            <Ionicons name="checkmark-circle" size={22} color={colors.textOnPrimary} />
            <Text style={styles.toastText}>¡Crédito cobrado correctamente!</Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (c: ThemePalette, isDark: boolean, esPC: boolean) => {
  const textPrimary = isDark ? c.textOnPrimary : c.text;
  const textSecondary = isDark ? c.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? c.textOnPrimary : c.textMuted;
  const cardBorder = isDark ? "#FFFFFF" : "#000000";

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.surfaceAlt },
    containerCenter: {
      flex: 1,
      backgroundColor: c.surfaceAlt,
      justifyContent: "center",
      alignItems: "center",
      gap: 12,
    },
    loadingText: { fontSize: 15, fontWeight: "500" },
    errorText: { fontSize: 16, fontWeight: "600", marginTop: 8 },
    btnBackError: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
      marginTop: 8,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: "bold", color: textPrimary },
    scroll: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 60 },
    scrollContentPC: { maxWidth: 800, alignSelf: "center", width: "100%" },
    detalleCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: cardBorder,
      overflow: "hidden",
    },
    detalleVentaHeader: {
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    detalleVentaCliente: {
      fontSize: 18,
      fontWeight: "bold",
      color: textPrimary,
      marginBottom: 4,
    },
    detalleVentaFecha: { fontSize: 13, color: textMuted, marginTop: 2 },
    ventaCardBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      borderWidth: 1,
    },
    ventaCardBadgeContado: {
      backgroundColor: isDark ? c.success : c.roleBadgeBg,
      borderColor: isDark ? c.success : c.roleBadgeBorder,
    },
    ventaCardBadgeCredito: {
      backgroundColor: c.warningBg,
      borderColor: c.warningBorder,
    },
    ventaCardBadgeText: { fontSize: 11, fontWeight: "700" },
    detalleVentaBody: { padding: 20, gap: 16 },
    detalleVentaCreditoCard: {
      flexDirection: esPC ? "row" : "column",
      alignItems: esPC ? "center" : "stretch",
      gap: 12,
      padding: 14,
      backgroundColor: c.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    detalleVentaCreditoEstado: { fontSize: 14, fontWeight: "700" },
    detalleSeccionLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: textMuted,
      letterSpacing: 1.2,
      marginTop: 8,
      marginBottom: 4,
    },
    ticketItem: { paddingVertical: 10, gap: 4 },
    ticketProductoNombre: { fontSize: 15, fontWeight: "700", color: textPrimary },
    ticketPrecioRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    ticketQtyPrecio: { fontSize: 13, color: textMuted },
    ticketSubtotal: { fontSize: 15, fontWeight: "700", color: textPrimary },
    envaseEntregadoRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
    envaseEntregadoText: { fontSize: 12, color: c.success, fontWeight: "600" },
    envaseNoRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
    envaseNoText: { fontSize: 12, color: c.warning, fontWeight: "600" },
    ticketItemSeparator: {
      height: 1.5,
      backgroundColor: isDark ? "rgba(255, 255, 255, 0.25)" : "rgba(0, 0, 0, 0.15)",
      marginVertical: 12,
    },
    headerPagarBtn: {
      backgroundColor: c.success,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    headerPagarText: {
      fontSize: 12,
      fontWeight: "700",
      color: "#FFFFFF",
    },
    headerPagadoBadge: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "rgba(16, 185, 129, 0.1)",
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.success,
    },
    headerPagadoBadgeText: {
      fontSize: 12,
      fontWeight: "700",
      color: c.success,
    },
    ticketTotalStickyFooter: {
      borderTopWidth: 1,
      borderTopColor: c.border,
      padding: 20,
      backgroundColor: c.surfaceAlt,
    },
    ticketTotalRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    ticketTotalLabel: { fontSize: 12, fontWeight: "700", color: textMuted, letterSpacing: 1.2 },
    ticketTotalValor: { fontSize: 24, fontWeight: "bold", color: textPrimary },
    detalleVentaCreditoInfo: {
      paddingHorizontal: 20,
      paddingBottom: 20,
      gap: 10,
    },
    creditoInfoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    creditoInfoLabel: { fontSize: 13, color: textSecondary, fontWeight: "500" },
    creditoInfoValue: { fontSize: 15, fontWeight: "700" },
    detalleFooter: {
      padding: 16,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    detallePagarBtn: {
      backgroundColor: c.success,
      borderRadius: 10,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    detallePagarText: { fontSize: 15, fontWeight: "700", color: c.textOnPrimary },
    toastOverlay: {
      position: "absolute",
      top: 60,
      left: 16,
      right: 16,
      zIndex: 9999,
      alignItems: "center",
    },
    toastContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 12,
      elevation: 6,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
    },
    toastText: { fontSize: 14, fontWeight: "700", color: c.textOnPrimary },
    confirmOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 32,
    },
    confirmContainer: {
      backgroundColor: c.surface,
      borderRadius: 16,
      paddingHorizontal: 32,
      paddingTop: 48,
      paddingBottom: 36,
      width: "90%",
      maxWidth: 500,
      alignItems: "center",
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 10,
    },
    confirmTitle: {
      fontSize: 26,
      fontWeight: "700",
      color: textPrimary,
      marginBottom: 16,
      textAlign: "center",
    },
    confirmMessage: {
      fontSize: 18,
      color: textMuted,
      textAlign: "center",
      lineHeight: 28,
      marginBottom: 28,
    },
    confirmBtnRow: { flexDirection: "row", gap: 12, width: "100%" },
    confirmCancelBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceAlt,
    },
    confirmCancelText: {
      fontSize: 16,
      fontWeight: "600",
      color: textSecondary,
    },
    confirmOkBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      backgroundColor: c.success,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    confirmOkText: { fontSize: 16, fontWeight: "700", color: c.textOnPrimary },
  });
};

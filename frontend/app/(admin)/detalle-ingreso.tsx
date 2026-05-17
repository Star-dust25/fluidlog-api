import React, { useState, useEffect, useMemo } from "react";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useTheme } from "@/contexts/ThemeContext";
import { ThemePalette } from "@/constants/colors";

interface DetalleVenta {
  id: number;
  productoId: number;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvaseAplicado: number;
  subtotal: number;
  canje: boolean;
  entregaEnvaseVacio?: boolean;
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
  detalles: DetalleVenta[];
  montoPagado?: number;
  saldoPendiente?: number;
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

export default function DetalleIngresoScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{ id: string; tipo: "CONTADO" | "CREDITO" }>();
  const [loading, setLoading] = useState(true);
  const [venta, setVenta] = useState<Venta | null>(null);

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
        // Mapear venta a crédito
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
        // Mapear venta al contado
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
      Alert.alert("Error", "No se pudo cargar el detalle del ingreso.");
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const esEnvaseEntregado = (d: DetalleVenta): boolean =>
    d.canje === true || (d.precioEnvaseAplicado ?? 0) === 0;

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
          No se encontró el ingreso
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
        <Text style={styles.headerTitle}>Detalle de Ingreso</Text>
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
                <Ionicons
                  name={venta.estado === "PAGADO" ? "checkmark-circle" : "time"}
                  size={20}
                  color={colors.warning}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.detalleVentaCreditoEstado,
                      { color: colors.warning },
                    ]}
                  >
                    {venta.estado === "PAGADO" ? "Cobrado" : "Pendiente de cobro"}
                  </Text>
                  {venta.estado !== "PAGADO" && (
                    <Text style={styles.detalleVentaCreditoSaldo}>
                      Por cobrar: S/{" "}
                      {(venta.saldoPendiente ?? 0).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </Text>
                  )}
                  {(venta.montoPagado ?? 0) > 0 && (
                    <Text style={styles.detalleVentaCreditoPagado}>
                      Pagado: S/{" "}
                      {(venta.montoPagado ?? 0).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </Text>
                  )}
                </View>
              </View>
            )}

            <Text
              style={[
                styles.detalleVentaSeccionTitulo,
                venta.tipoVenta === "CREDITO" ? { marginTop: 12 } : {},
              ]}
            >
              Productos
            </Text>

            {(venta.detalles ?? []).map((d, idx) => {
              const envaseGratis = esEnvaseEntregado(d);
              const costoGas = d.precioUnitario * d.cantidad;
              const costoEnvase = envaseGratis
                ? 0
                : (d.precioEnvaseAplicado ?? 0) * d.cantidad;

              return (
                <View key={idx} style={styles.detalleVentaProductoRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detalleVentaProductoNombre}>
                      {d.productoNombre}
                    </Text>
                    <View style={styles.detalleVentaTicketPrecioRow}>
                      <Text style={styles.detalleVentaProductoPrecio}>
                        {d.cantidad} × S/{" "}
                        {d.precioUnitario.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </Text>
                      <Text style={styles.detalleVentaProductoSubtotal}>
                        S/{" "}
                        {costoGas.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </Text>
                    </View>
                    {!envaseGratis && costoEnvase > 0 && (
                      <View style={styles.detalleVentaTicketPrecioRow}>
                        <Text
                          style={[
                            styles.detalleVentaProductoPrecio,
                            { color: colors.warning },
                          ]}
                        >
                          Sin envase (+S/{" "}
                          {(d.precioEnvaseAplicado ?? 0).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}{" "}
                          × {d.cantidad})
                        </Text>
                        <Text
                          style={[
                            styles.detalleVentaProductoSubtotal,
                            { color: colors.warning },
                          ]}
                        >
                          +S/{" "}
                          {costoEnvase.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}
                        </Text>
                      </View>
                    )}
                    {envaseGratis ? (
                      <View style={styles.envaseEntregadoRow}>
                        <Ionicons
                          name="checkmark-circle"
                          size={14}
                          color={colors.success}
                        />
                        <Text style={styles.envaseEntregadoText}>
                          Envase entregado
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.envaseNoRow}>
                        <Ionicons name="alert-circle" size={14} color="#F59E0B" />
                        <Text style={styles.envaseNoText}>Sin envase</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}

            <View style={styles.detalleSeparadorPunteado} />
            <View style={styles.detalleTotalFilaFinal}>
              <Text style={styles.detalleTotalEtiquetaFinal}>TOTAL</Text>
              <Text style={styles.detalleTotalMontoFinal}>
                S/{" "}
                {(venta.total ?? 0).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) => {
  const c = colors;
  const textPrimary = isDark ? colors.textOnPrimary : c.text;
  const textSecondary = isDark ? colors.textOnPrimary : c.textSecondary;
  const textMuted = isDark ? colors.textOnPrimary : c.textMuted;
  const actionText = isDark ? colors.textOnPrimary : colors.primary;
  const warningText = isDark ? colors.warning : colors.warning;
  const successText = isDark ? colors.success : colors.success;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    containerCenter: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: c.background,
      gap: 12,
    },
    loadingText: {
      fontSize: 15,
      marginTop: 4,
    },
    errorText: {
      fontSize: 16,
      fontWeight: "600",
    },
    btnBackError: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
      marginTop: 10,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    backButton: {
      padding: 4,
    },
    headerTitle: {
      fontSize: 19,
      fontWeight: "bold",
      color: textPrimary,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    scrollContentPC: {
      maxWidth: 700,
      alignSelf: "center",
      width: "100%",
    },
    detalleCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
    },
    detalleVentaHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingHorizontal: 20,
      paddingVertical: 18,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: 10,
    },
    detalleVentaCliente: {
      fontSize: 18,
      fontWeight: "700",
      color: textPrimary,
    },
    detalleVentaFecha: {
      fontSize: 12,
      color: textSecondary,
      marginTop: 3,
    },
    detalleVentaBody: {
      padding: 20,
    },
    detalleVentaCreditoCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      backgroundColor: c.surfaceAlt,
      borderRadius: 10,
      padding: 12,
      marginBottom: 16,
    },
    detalleVentaCreditoEstado: {
      fontSize: 14,
      fontWeight: "600",
    },
    detalleVentaCreditoSaldo: {
      fontSize: 13,
      color: warningText,
      marginTop: 2,
    },
    detalleVentaCreditoPagado: {
      fontSize: 13,
      color: successText,
      marginTop: 2,
    },
    detalleVentaSeccionTitulo: {
      fontSize: 12,
      fontWeight: "800",
      color: textMuted,
      marginBottom: 12,
      letterSpacing: 1.2,
      textTransform: "uppercase",
    },
    detalleVentaProductoRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceAlt,
      borderRadius: 8,
      padding: 12,
      marginBottom: 8,
    },
    detalleVentaProductoNombre: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
    },
    detalleVentaProductoPrecio: {
      fontSize: 12,
      color: textSecondary,
      marginTop: 2,
    },
    detalleVentaProductoSubtotal: {
      fontSize: 14,
      fontWeight: "700",
      color: actionText,
    },
    detalleVentaTicketPrecioRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 2,
    },
    envaseEntregadoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 4,
    },
    envaseEntregadoText: {
      fontSize: 12,
      color: successText,
      fontWeight: "600",
    },
    envaseNoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 4,
    },
    envaseNoText: {
      fontSize: 12,
      color: warningText,
      fontWeight: "600",
    },
    detalleSeparadorPunteado: {
      borderTopWidth: 1.5,
      borderStyle: "dashed",
      borderColor: c.borderStrong,
      marginVertical: 20,
    },
    detalleTotalFilaFinal: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    detalleTotalEtiquetaFinal: {
      fontSize: 13,
      fontWeight: "700",
      color: textMuted,
      letterSpacing: 1.2,
    },
    detalleTotalMontoFinal: {
      fontSize: 30,
      fontWeight: "bold",
      color: textPrimary,
    },
    ventaCardBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      borderWidth: 1,
    },
    ventaCardBadgeContado: {
      backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#D1FAE5",
      borderColor: isDark ? "rgba(16, 185, 129, 0.3)" : "#A7F3D0",
    },
    ventaCardBadgeCredito: {
      backgroundColor: isDark ? "rgba(245, 158, 11, 0.15)" : "#FEF3C7",
      borderColor: isDark ? "rgba(245, 158, 11, 0.3)" : "#FDE68A",
    },
    ventaCardBadgeText: {
      fontSize: 12,
      fontWeight: "600",
    },
  });
};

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

interface DetalleEgreso {
  id: number;
  productoId: number;
  productoNombre: string;
  productoOrigenId?: number;
  productoOrigenNombre?: string;
  productoOrigenTipo?: string;
  productoOrigenEstado?: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  precioEnvaseAplicado?: number;
  entregaEnvaseVacio?: boolean;
  cantidadCanje?: number;
}

interface Egreso {
  id: number;
  fechaEgreso: string;
  descripcion: string;
  monto: number;
  tipo: "COMPRA_PRODUCTOS" | "SUELDO_EMPLEADO";
  usuarioRegistroId: number;
  usuarioRegistroNombre: string;
  proveedorId?: number;
  proveedorNombre?: string;
  empleadoId?: number;
  empleadoNombre?: string;
  detalles?: DetalleEgreso[];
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

const parseFechaEgreso = (str: string): Date => {
  if (!str) return new Date();
  if (str.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(str)) return new Date(str);
  return new Date(str);
};

export default function DetalleEgresoScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [egreso, setEgreso] = useState<Egreso | null>(null);

  useEffect(() => {
    if (params.id) {
      cargarDetalle();
    } else {
      Alert.alert("Error", "Faltan parámetros para cargar el detalle.");
      router.back();
    }
  }, [params.id]);

  const cargarDetalle = async () => {
    setLoading(true);
    try {
      const data = await apiClient<Egreso>(
        `${API_ENDPOINTS.EGRESOS}/${params.id}`,
      );
      setEgreso(data);
    } catch (error) {
      Alert.alert("Error", "No se pudo cargar el detalle del egreso.");
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const detalleOperacionEgreso = useMemo(() => {
    if (egreso?.tipo !== "COMPRA_PRODUCTOS") return null;

    const recibidos: Record<
      string,
      {
        nombre: string;
        precioUnitario: number;
        shadowKey?: string;
        cantidadTotal: number;
        costoGasTotal: number;
        canjeCantidad: number;
        sinCanjeCantidad: number;
        sinCanjeCostoTotal: number;
      }
    > = {};

    (egreso.detalles ?? []).forEach((d) => {
      const nombreCarga = d.productoNombre
        ? limpiarNombre(d.productoNombre)
        : "Producto";

      const pUni = Number(d.precioUnitario ?? 0);
      const qty = Number(d.cantidad ?? 0);
      const cCanje = Number(d.cantidadCanje ?? 0);
      const subtotalItem = Number(d.subtotal ?? 0);

      const costoGasSolo = pUni * qty;
      const diferenciaEnvases = subtotalItem - costoGasSolo;

      const key = `${nombreCarga}-${pUni}`;

      if (!recibidos[key]) {
        recibidos[key] = {
          nombre: nombreCarga,
          precioUnitario: pUni,
          cantidadTotal: 0,
          costoGasTotal: 0,
          canjeCantidad: 0,
          sinCanjeCantidad: 0,
          sinCanjeCostoTotal: 0,
        };
      }

      recibidos[key].cantidadTotal += qty;
      recibidos[key].costoGasTotal += costoGasSolo;
      recibidos[key].canjeCantidad += cCanje;

      if (diferenciaEnvases > 0) {
        const cantSinCanje = Math.max(0, qty - cCanje);
        recibidos[key].sinCanjeCantidad += cantSinCanje > 0 ? cantSinCanje : 1;
        recibidos[key].sinCanjeCostoTotal += diferenciaEnvases;
      }
    });

    return Object.values(recibidos);
  }, [egreso]);

  const envasesEntregadosResumen = useMemo(() => {
    if (egreso?.tipo !== "COMPRA_PRODUCTOS") return [];
    const resumen: Record<string, number> = {};
    (egreso.detalles ?? []).forEach((d) => {
      const nombreVacio = d.productoOrigenNombre
        ? limpiarNombre(d.productoOrigenNombre)
        : (d.cantidadCanje ?? 0) > 0
          ? limpiarNombre(d.productoNombre)
          : null;

      if (nombreVacio) {
        resumen[nombreVacio] =
          (resumen[nombreVacio] || 0) + (d.cantidadCanje ?? 0);
      }
    });
    return Object.entries(resumen).map(([nombre, cantidad]) => ({
      nombre,
      cantidad,
    }));
  }, [egreso]);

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

  if (!egreso) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.text }]}>
          No se encontró el egreso
        </Text>
        <TouchableOpacity
          style={[styles.btnBackError, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
        >
          <Text style={{ color: colors.textOnPrimary, fontWeight: "600" }}>
            Volver
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const esCompra = egreso.tipo === "COMPRA_PRODUCTOS";
  const nombrePrincipal = esCompra
    ? limpiarNombre(egreso.proveedorNombre ?? "") || "Proveedor"
    : limpiarNombre(egreso.empleadoNombre ?? "") || "Empleado";

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle de Egreso</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Body Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          esPC && styles.scrollContentPC,
        ]}
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.detalleCard}>
          <View style={styles.detalleVentaHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.detalleVentaCliente} numberOfLines={2}>
                {nombrePrincipal}
              </Text>
              <Text style={styles.detalleVentaFecha}>
                {parseFechaEgreso(egreso.fechaEgreso).toLocaleString("en-US", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>

            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <View
                style={[
                  styles.ventaCardBadge,
                  esCompra
                    ? styles.egresoCardBadgeCompra
                    : styles.egresoCardBadgeSueldo,
                ]}
              >
                <Text
                  style={[
                    styles.ventaCardBadgeText,
                    {
                      color: esCompra
                        ? isDark
                          ? "#38BDF8"
                          : colors.primary
                        : colors.error,
                    },
                  ]}
                >
                  {esCompra ? "Compra" : "Sueldo"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.detalleVentaBody}>
            {esCompra ? (
              <>
                <Text style={styles.detalleVentaSeccionTitulo}>
                  ENVASES VACÍOS ENTREGADOS
                </Text>

                <View style={styles.resumenRecibidosCard}>
                  {envasesEntregadosResumen &&
                  envasesEntregadosResumen.length > 0 ? (
                    envasesEntregadosResumen.map((item, idx) => (
                      <View key={idx} style={styles.resumenRecibidosRow}>
                        <View
                          style={{
                            flex: 1,
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Text style={styles.resumenRecibidosNombre}>
                            {item.nombre}
                          </Text>
                          <Text style={styles.resumenRecibidosMonto}>
                            {Number(item.cantidad ?? 0).toLocaleString("en-US")}{" "}
                            unidad
                            {item.cantidad !== 1 ? "es" : ""}
                          </Text>
                        </View>
                      </View>
                    ))
                  ) : (
                    <View style={styles.resumenRecibidosRow}>
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.textMuted,
                          fontStyle: "italic",
                        }}
                      >
                        No se entregaron envases vacíos.
                      </Text>
                    </View>
                  )}
                </View>

                <Text
                  style={[styles.detalleVentaSeccionTitulo, { marginTop: 24 }]}
                >
                  PRODUCTOS RECIBIDOS (CARGAS) Y CÁLCULOS
                </Text>

                {detalleOperacionEgreso &&
                  detalleOperacionEgreso.length > 0 && (
                    <View style={styles.detalleOperacionCard}>
                      {detalleOperacionEgreso.map((item, idx) => {
                        const totalItem =
                          item.costoGasTotal + item.sinCanjeCostoTotal;
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.detalleOperacionRow,
                              {
                                flexDirection: "column",
                                alignItems: "stretch",
                                marginBottom:
                                  idx === detalleOperacionEgreso.length - 1
                                    ? 0
                                    : 16,
                                borderBottomWidth:
                                  idx === detalleOperacionEgreso.length - 1
                                    ? 0
                                    : 1,
                                borderBottomColor: colors.border,
                                paddingBottom:
                                  idx === detalleOperacionEgreso.length - 1
                                    ? 0
                                    : 12,
                              },
                            ]}
                          >
                            <View
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                marginBottom: 4,
                              }}
                            >
                              <Text
                                style={[
                                  styles.detalleOperacionText,
                                  {
                                    fontWeight: "bold",
                                    flex: 1,
                                    marginRight: 12,
                                  },
                                ]}
                              >
                                {item.nombre} (S/{" "}
                                {item.precioUnitario.toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                })}
                                ) x {item.cantidadTotal}
                              </Text>
                              <Text
                                style={[
                                  styles.detalleOperacionMonto,
                                  { fontWeight: "bold" },
                                ]}
                              >
                                S/{" "}
                                {totalItem.toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                })}
                              </Text>
                            </View>

                            {item.canjeCantidad > 0 && (
                              <View
                                style={{
                                  flexDirection: "row",
                                  justifyContent: "space-between",
                                  paddingLeft: 12,
                                  marginTop: 6,
                                }}
                              >
                                <Text
                                  style={[
                                    styles.detalleOperacionText,
                                    {
                                      color: colors.textSecondary,
                                      flex: 1,
                                      marginRight: 12,
                                    },
                                  ]}
                                >
                                  ↳ {item.canjeCantidad} Canje Total
                                </Text>
                                <Text
                                  style={[
                                    styles.detalleOperacionMonto,
                                    { color: colors.textSecondary },
                                  ]}
                                >
                                  S/ 0.00
                                </Text>
                              </View>
                            )}

                            {item.sinCanjeCantidad > 0 && (
                              <View
                                style={{
                                  flexDirection: "row",
                                  justifyContent: "space-between",
                                  paddingLeft: 12,
                                  marginTop: 6,
                                }}
                              >
                                <Text
                                  style={[
                                    styles.detalleOperacionText,
                                    {
                                      color: colors.warning,
                                      flex: 1,
                                      marginRight: 12,
                                    },
                                  ]}
                                >
                                  ↳ {item.sinCanjeCantidad} Sin Envase (+S/{" "}
                                  {(
                                    item.sinCanjeCostoTotal /
                                    item.sinCanjeCantidad
                                  ).toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                  })}{" "}
                                  c/u)
                                </Text>
                                <Text
                                  style={[
                                    styles.detalleOperacionMonto,
                                    { color: colors.warning },
                                  ]}
                                >
                                  +S/{" "}
                                  {item.sinCanjeCostoTotal.toLocaleString(
                                    "en-US",
                                    {
                                      minimumFractionDigits: 2,
                                    },
                                  )}
                                </Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}
              </>
            ) : (
              <>
                <Text style={styles.detalleVentaSeccionTitulo}>Concepto</Text>
                <View style={styles.detalleVentaProductoRow}>
                  <Text style={styles.detalleVentaProductoNombre}>
                    {egreso.descripcion || "Sin descripción"}
                  </Text>
                </View>
              </>
            )}

            <View style={styles.detalleSeparadorPunteado} />
            <View style={styles.detalleTotalFilaFinal}>
              <Text style={styles.detalleTotalEtiquetaFinal}>TOTAL</Text>
              <Text
                style={[styles.detalleTotalMontoFinal, { color: colors.error }]}
              >
                -S/{" "}
                {(egreso.monto ?? 0).toLocaleString("en-US", {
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
    detalleVentaSeccionTitulo: {
      fontSize: 12,
      fontWeight: "800",
      color: textMuted,
      marginBottom: 12,
      letterSpacing: 1.2,
      textTransform: "uppercase",
    },
    resumenRecibidosCard: {
      backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
    },
    resumenRecibidosRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
      paddingBottom: 8,
    },
    resumenRecibidosNombre: {
      fontSize: 15,
      fontWeight: "700",
      color: textPrimary,
    },
    resumenRecibidosMonto: {
      fontSize: 16,
      fontWeight: "800",
      color: textPrimary,
    },
    detalleOperacionCard: {
      backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
      borderRadius: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
    },
    detalleOperacionRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    detalleOperacionText: {
      fontSize: 14,
      color: textPrimary,
      fontWeight: "500",
    },
    detalleOperacionMonto: {
      fontSize: 14,
      fontWeight: "700",
      color: textPrimary,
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
    egresoCardBadgeCompra: {
      backgroundColor: isDark ? "rgba(14, 165, 233, 0.15)" : "#E0F2FE",
      borderColor: isDark ? "rgba(14, 165, 233, 0.3)" : "#BAE6FD",
    },
    egresoCardBadgeSueldo: {
      backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEE2E2",
      borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#FECACA",
    },
    ventaCardBadgeText: {
      fontSize: 12,
      fontWeight: "600",
    },
  });
};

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
import type { ThemePalette } from "@/constants/colors";
import {
  FluentMoneyCalculator20RegularIcon,
  VaadinStockIcon,
  WhhCashregisterIcon,
} from "@/components/ui/custom-icons";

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

const esEnvaseEntregado = (d: any): boolean =>
  d.canje === true || d.entregaEnvaseVacio === true || (d.precioEnvaseAplicado ?? 0) === 0;

export default function ResumenIngresosScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const params = useLocalSearchParams<{ ids: string }>();
  const [loading, setLoading] = useState(true);
  const [ventasFiltradas, setVentasFiltradas] = useState<Venta[]>([]);

  const idsSet = useMemo(() => {
    if (!params.ids) return new Set<string>();
    return new Set<string>(params.ids.split(","));
  }, [params.ids]);

  useEffect(() => {
    if (params.ids) {
      cargarVentas();
    } else {
      Alert.alert("Error", "No se seleccionaron ventas para generar el resumen.");
      router.back();
    }
  }, [params.ids]);

  const cargarVentas = async () => {
    setLoading(true);
    try {
      const [ventasData, creditosData] = await Promise.all([
        apiClient<any[]>(API_ENDPOINTS.VENTAS),
        apiClient<any[]>(API_ENDPOINTS.VENTAS_CREDITO),
      ]);

      const normales: Venta[] = ventasData.map((v) => ({
        ...v,
        tipoVenta: "CONTADO" as const,
      }));

      const creditos: Venta[] = creditosData.map((c) => ({
        id: c.id,
        fechaVenta: c.fechaVenta,
        total: Number(c.montoTotal ?? 0),
        tipoVenta: "CREDITO" as const,
        estado: c.estado ?? "PENDIENTE",
        usuarioId: c.usuarioRegistroId ?? 0,
        usuarioNombre: c.usuarioRegistroNombre ?? "",
        clienteId: c.clienteCreditoId ?? 0,
        clienteNombre: c.clienteCreditoNombre ?? "",
        montoPagado: Number(c.montoPagado ?? 0),
        saldoPendiente: Number(c.saldoPendiente ?? 0),
        detalles: (c.detalles ?? []).map((d: any) => ({
          id: d.id,
          productoId: d.productoId,
          productoNombre: d.productoNombre,
          cantidad: d.cantidad,
          precioUnitario: Number(d.precioUnitario ?? 0),
          precioEnvaseAplicado: Number(d.precioEnvaseAplicado ?? 0),
          subtotal: Number(d.subtotal ?? 0),
          canje: d.canje ?? false,
          entregaEnvaseVacio: d.canje ?? false,
        })),
      }));

      const sorted = [...normales, ...creditos]
        .filter((v) => idsSet.has(`${v.tipoVenta}-${v.id}`))
        .sort((a, b) => (b.fechaVenta || "").localeCompare(a.fechaVenta || ""));

      setVentasFiltradas(sorted);
    } catch (error) {
      Alert.alert("Error", "No se pudieron cargar los datos de las ventas.");
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const totalGenerado = useMemo(() => {
    return ventasFiltradas.reduce((s, v) => s + v.total, 0);
  }, [ventasFiltradas]);

  const desgloseProductos = useMemo(() => {
    const desglose: {
      [k: string]: {
        cantidad: number;
        total: number;
        intercambio: { cantidad: number; total: number };
        pagadoPorPrecio: {
          [precio: string]: { cantidad: number; total: number };
        };
      };
    } = {};

    ventasFiltradas.forEach((v) => {
      v.detalles.forEach((d) => {
        if (!desglose[d.productoNombre])
          desglose[d.productoNombre] = {
            cantidad: 0,
            total: 0,
            intercambio: { cantidad: 0, total: 0 },
            pagadoPorPrecio: {},
          };
        desglose[d.productoNombre].cantidad += d.cantidad;
        desglose[d.productoNombre].total += d.subtotal;
        if (esEnvaseEntregado(d)) {
          desglose[d.productoNombre].intercambio.cantidad += d.cantidad;
          desglose[d.productoNombre].intercambio.total += d.subtotal;
        } else {
          const precioKey = String(d.precioEnvaseAplicado ?? 0);
          if (!desglose[d.productoNombre].pagadoPorPrecio[precioKey])
            desglose[d.productoNombre].pagadoPorPrecio[precioKey] = {
              cantidad: 0,
              total: 0,
            };
          desglose[d.productoNombre].pagadoPorPrecio[precioKey].cantidad +=
            d.cantidad;
          desglose[d.productoNombre].pagadoPorPrecio[precioKey].total +=
            d.subtotal;
        }
      });
    });

    return Object.entries(desglose).map(([nombre, d]) => ({
      nombre,
      cantidad: d.cantidad,
      total: d.total,
      intercambio: d.intercambio,
      pagadoGrupos: Object.entries(d.pagadoPorPrecio)
        .map(([precio, v]) => ({ precio: parseFloat(precio), ...v }))
        .sort((a, b) => a.precio - b.precio),
    }));
  }, [ventasFiltradas]);

  if (loading) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Generando resumen...
        </Text>
      </SafeAreaView>
    );
  }

  if (ventasFiltradas.length === 0) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.text }]}>
          No se encontraron los ingresos seleccionados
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
        <Text style={styles.headerTitle}>Resumen de Ventas</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Body Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, esPC && styles.scrollContentPC]}
        showsVerticalScrollIndicator={true}
      >
        {/* Total Card */}
        <View style={styles.resumenCard}>
          <View style={styles.resumenCardHeader}>
            <FluentMoneyCalculator20RegularIcon
              size={24}
              color={isDark ? "#FFFFFF" : colors.primary}
            />
            <Text style={styles.resumenCardTitle}>Total Generado</Text>
          </View>
          <Text style={styles.resumenTotalAmount}>
            S/ {totalGenerado.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </Text>
          <Text style={styles.resumenSubtitle}>
            De {ventasFiltradas.length} venta
            {ventasFiltradas.length !== 1 ? "s" : ""} seleccionada
            {ventasFiltradas.length !== 1 ? "s" : ""}
          </Text>
        </View>

        {/* Desglose de Productos */}
        <View style={styles.resumenCard}>
          <View style={styles.resumenCardHeader}>
            <VaadinStockIcon
              size={24}
              color={isDark ? "#FFFFFF" : colors.primary}
            />
            <Text style={styles.resumenCardTitle}>Desglose por Producto</Text>
          </View>
          {desgloseProductos.map((p, i) => (
            <View key={i} style={styles.resumenProductoItem}>
              <View style={styles.resumenProductoInfo}>
                <Text style={styles.resumenProductoNombre}>
                  {p.nombre}{" "}
                  <Text style={styles.resumenProductoCantidad}>
                    — {p.cantidad} unid.
                  </Text>
                </Text>
                {p.intercambio.cantidad > 0 && (
                  <View style={styles.resumenDesgloseSubrow}>
                    <Text style={styles.resumenDesgloseArrow}>↳</Text>
                    <Text style={styles.resumenDesgloseIntercambio}>
                      {p.intercambio.cantidad} Envase entregado
                    </Text>
                  </View>
                )}
                {p.pagadoGrupos.map((g, gi) => (
                  <View key={gi} style={styles.resumenDesgloseSubrow}>
                    <Text style={styles.resumenDesgloseArrow}>↳</Text>
                    <Text style={styles.resumenDesglosePagado}>
                      {g.cantidad} Sin envase (+S/ {g.precio.toLocaleString("en-US", { minimumFractionDigits: 2 })} c/u)
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={styles.resumenProductoTotal}>
                S/ {p.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </Text>
            </View>
          ))}
        </View>

        {/* Tickets Incluidos */}
        <View style={styles.resumenCard}>
          <View style={styles.resumenCardHeader}>
            <WhhCashregisterIcon size={24} color="#8B5CF6" />
            <Text style={styles.resumenCardTitle}>Ventas Incluidas</Text>
          </View>
          {ventasFiltradas.map((venta) => {
            const esCredito = venta.tipoVenta === "CREDITO";
            const todosEntregados =
              venta.detalles.length > 0 &&
              venta.detalles.every((d) => esEnvaseEntregado(d));
            const sinEnvaseDetalles = venta.detalles.filter(
              (d) => !esEnvaseEntregado(d)
            );
            const sinEnvase = sinEnvaseDetalles.length > 0;
            const sinEnvasePrecioUnit =
              sinEnvaseDetalles[0]?.precioEnvaseAplicado ?? 0;
            const sinEnvaseCantidad = sinEnvaseDetalles.reduce(
              (s, d) => s + d.cantidad,
              0
            );
            const envaseLabel = todosEntregados
              ? "Envase entregado"
              : sinEnvase
                ? `Sin envase (+S/ ${sinEnvasePrecioUnit.toFixed(2)} x ${sinEnvaseCantidad})`
                : "";
            const envaseColor = todosEntregados ? "#10B981" : colors.warning;
            const envaseIcon = todosEntregados ? "checkmark-circle" : "alert-circle";

            return (
              <View
                key={`${venta.tipoVenta}-${venta.id}`}
                style={styles.resumenTicketItem}
              >
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.resumenTicketCliente} numberOfLines={1}>
                    {limpiarNombre(venta.clienteNombre)}
                  </Text>
                  {venta.detalles.length > 0 && (
                    <Text style={styles.resumenTicketProductos} numberOfLines={2}>
                      {venta.detalles
                        .map((d) => `${d.productoNombre} x${d.cantidad}`)
                        .join(" · ")}
                    </Text>
                  )}
                  <Text style={styles.resumenTicketFecha}>
                    {new Date(venta.fechaVenta).toLocaleString("es-PE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                  {envaseLabel.length > 0 && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                      <Ionicons name={envaseIcon} size={12} color={envaseColor} />
                      <Text style={[styles.resumenTicketEnvase, { color: envaseColor }]}>
                        {envaseLabel}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Text
                    style={[
                      styles.resumenTicketMonto,
                      { color: isDark ? colors.textOnPrimary : colors.primary },
                    ]}
                  >
                    S/ {venta.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </Text>
                  <View
                    style={[
                      styles.ventaCardBadge,
                      esCredito
                        ? styles.ventaCardBadgeCredito
                        : styles.ventaCardBadgeContado,
                    ]}
                  >
                    <Text
                      style={[
                        styles.ventaCardBadgeText,
                        { color: esCredito ? colors.warning : (isDark ? "#FFFFFF" : colors.success) },
                      ]}
                    >
                      {esCredito ? "Crédito" : "Contado"}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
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
    resumenCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 20,
      marginBottom: 16,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
    },
    resumenCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingBottom: 10,
    },
    resumenCardTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: textPrimary,
    },
    resumenTotalAmount: {
      fontSize: 32,
      fontWeight: "bold",
      color: textPrimary,
      marginTop: 4,
    },
    resumenSubtitle: {
      fontSize: 13,
      color: textSecondary,
      marginTop: 6,
    },
    resumenProductoItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 8,
      borderBottomWidth: 0.5,
      borderBottomColor: c.border,
    },
    resumenProductoInfo: {
      flex: 1,
      marginRight: 10,
    },
    resumenProductoNombre: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
    },
    resumenProductoCantidad: {
      fontWeight: "normal",
      color: textSecondary,
    },
    resumenDesgloseSubrow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 2,
      paddingLeft: 10,
    },
    resumenDesgloseArrow: {
      fontSize: 12,
      color: textMuted,
    },
    resumenDesgloseIntercambio: {
      fontSize: 12,
      color: c.success,
      fontWeight: "500",
    },
    resumenDesglosePagado: {
      fontSize: 12,
      color: textSecondary,
    },
    resumenProductoTotal: {
      fontSize: 14,
      fontWeight: "700",
      color: actionText,
    },
    resumenTicketItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceAlt,
      marginBottom: 10,
    },
    resumenTicketCliente: {
      fontSize: 14,
      fontWeight: "700",
      color: textPrimary,
    },
    resumenTicketProductos: {
      fontSize: 12,
      color: textSecondary,
      marginTop: 2,
    },
    resumenTicketFecha: {
      fontSize: 11,
      color: textMuted,
      marginTop: 4,
    },
    resumenTicketEnvase: {
      fontSize: 11,
      fontWeight: "600",
    },
    resumenTicketMonto: {
      fontSize: 15,
      fontWeight: "700",
    },
    ventaCardBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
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
      fontSize: 11,
      fontWeight: "600",
    },
  });
};

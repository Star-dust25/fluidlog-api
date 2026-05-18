import DateTimePicker from "@react-native-community/datetimepicker";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import ConfirmarCambioTipoModal from "@/components/modals/ConfirmarCambioTipoModal";
import { API_ENDPOINTS } from "@/constants/api";
import { apiClient } from "@/services/apiClient";
import { useTheme } from "@/contexts/ThemeContext";

const noOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {};

interface Proveedor {
  id: number;
  nombre: string;
  telefono?: string;
}

interface ProductoCatalogo {
  id: number;
  nombre: string;
  tipo: string;
  estado: string;
  precio: number;
  precioEnvase: number;
  stockActual: number;
}

interface ItemCompra {
  productoId: number;
  productoNombre: string;
  productoTipo: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvase: number;
  cantidadCanje: number;
  cantidadSinCanje: number;
  stockCarga: number;
  usarCanje: boolean;
}

interface EntregaVacioItem {
  productoId: number;
  productoNombre: string;
  productoTipo: string;
  cantidad: number;
  stockDisponible: number;
}

type TipoCompra = "BIDON_AGUA" | "BALON_GAS";

const TIPO_OPTIONS: Array<{ value: TipoCompra; label: string }> = [
  { value: "BIDON_AGUA", label: "Bidones de Agua" },
  { value: "BALON_GAS", label: "Balones de Gas" },
];

const formatNumero = (num: number): string => {
  if (isNaN(num)) return "0";
  return num.toLocaleString("en-US");
};

const formatMonto = (monto: number): string => {
  if (isNaN(monto)) return "0.00";
  return monto.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const limpiarNombre = (nombre: string): string =>
  nombre
    .split(" ")
    .filter((t) => t !== "NA")
    .join(" ")
    .trim();

const formatToYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatoFechaAmigable = (d: Date): string =>
  d.toLocaleDateString("es-PE", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const getPrecioEnvaseDefault = (p: ProductoCatalogo): number => {
  if (p.precioEnvase > 0) return p.precioEnvase;
  const upper = p.nombre.toUpperCase();
  return upper.includes("GAS") || upper.includes("BALON") ? 50 : 20;
};

const tipoLabel = (tipo: TipoCompra): string =>
  tipo === "BIDON_AGUA" ? "Bidones de Agua" : "Balones de Gas";

export default function CompraMultimarcaScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { width } = useWindowDimensions();
  const esPC = width > 768;

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [queryProveedor, setQueryProveedor] = useState("");
  const [mostrarProveedores, setMostrarProveedores] = useState(false);
  const [proveedorSel, setProveedorSel] = useState<Proveedor | null>(null);
  const [esProveedorNuevo, setEsProveedorNuevo] = useState(false);
  const [provNuevoNombre, setProvNuevoNombre] = useState("");
  const [provNuevoTel, setProvNuevoTel] = useState("");

  const [catalogo, setCatalogo] = useState<ProductoCatalogo[]>([]);
  const [loadingCatalogo, setLoadingCatalogo] = useState(false);
  const [queryCatalogo, setQueryCatalogo] = useState("");
  const [mostrarCatalogo, setMostrarCatalogo] = useState(false);
  const [tipoSeleccionado, setTipoSeleccionado] =
    useState<TipoCompra>("BIDON_AGUA");

  const [queryVacios, setQueryVacios] = useState("");
  const [mostrarVacios, setMostrarVacios] = useState(false);
  const [entregasVacio, setEntregasVacio] = useState<EntregaVacioItem[]>([]);
  const [cantidadesEntregaTexto, setCantidadesEntregaTexto] = useState<
    Record<number, string>
  >({});
  const [preciosCarritoTexto, setPreciosCarritoTexto] = useState<
    Record<number, string>
  >({});
  const [preciosEnvaseCarritoTexto, setPreciosEnvaseCarritoTexto] = useState<
    Record<number, string>
  >({});
  const [cantidadesCarritoTexto, setCantidadesCarritoTexto] = useState<
    Record<number, string>
  >({});

  const [carrito, setCarrito] = useState<ItemCompra[]>([]);

  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [compraExitosa, setCompraExitosa] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [showCambioTipoModal, setShowCambioTipoModal] = useState(false);
  const [tipoPendiente, setTipoPendiente] = useState<TipoCompra | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const scrollViewRef = useRef<ScrollView>(null);
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const isSubmittingRef = useRef(false);
  const isBlocked = guardando || compraExitosa;

  useFocusEffect(
    useCallback(() => {
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const proveedoresFiltrados = useMemo(() => {
    const q = queryProveedor.trim().toLowerCase();
    if (!q) return [];
    return proveedores
      .filter((p) => p.nombre.toLowerCase().includes(q))
      .slice(0, 8);
  }, [proveedores, queryProveedor]);

  const vaciosCatalogoFiltrado = useMemo(() => {
    const q = queryVacios.trim().toLowerCase();
    if (!q) return [];

    return catalogo
      .filter(
        (p) =>
          p.estado === "VACIO" &&
          p.tipo === tipoSeleccionado &&
          p.nombre.toLowerCase().includes(q) &&
          !entregasVacio.some((e) => e.productoId === p.id),
      )
      .slice(0, 10);
  }, [catalogo, queryVacios, entregasVacio, tipoSeleccionado]);

  // Total de vacíos entregados por tipo = "créditos de canje" globales
  const totalEntregadoPorTipo = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of entregasVacio) {
      map[e.productoTipo] = (map[e.productoTipo] ?? 0) + e.cantidad;
    }
    return map;
  }, [entregasVacio]);

  const totalEntregadoTipoSeleccionado =
    totalEntregadoPorTipo[tipoSeleccionado] ?? 0;

  const catalogoFiltrado = useMemo(() => {
    const q = queryCatalogo.trim().toLowerCase();
    if (!q || totalEntregadoTipoSeleccionado <= 0) return [];
    return catalogo
      .filter(
        (p) =>
          p.estado === "CARGA" &&
          p.tipo === tipoSeleccionado &&
          p.nombre.toLowerCase().includes(q) &&
          !carrito.some((item) => item.productoId === p.id),
      )
      .slice(0, 10);
  }, [catalogo, queryCatalogo, tipoSeleccionado, totalEntregadoTipoSeleccionado, carrito.length]);

  // El total a pagar se calcula sobre LO RECIBIDO:
  // gas (precioUnitario × cantidad) + envase (precioEnvase × cantidadSinCanje)
  const totalCompra = useMemo(
    () =>
      carrito.reduce((acc, item) => {
        const costoGas = item.precioUnitario * item.cantidad;
        const costoEnvase = item.precioEnvase * item.cantidadSinCanje;
        return acc + costoGas + costoEnvase;
      }, 0),
    [carrito],
  );

  const totalEntregado = useMemo(
    () => entregasVacio.reduce((sum, e) => sum + e.cantidad, 0),
    [entregasVacio],
  );
  const totalRecibido = useMemo(
    () => carrito.reduce((sum, c) => sum + c.cantidad, 0),
    [carrito],
  );
  const totalCanjeado = useMemo(
    () => carrito.reduce((sum, c) => sum + c.cantidadCanje, 0),
    [carrito],
  );

  const puedeGuardar = useMemo(() => {
    const hayEntregas = entregasVacio.some((e) => e.cantidad > 0);
    const hayCarrito = carrito.length > 0;
    const carritoValido = carrito.every((i) => {
      if (i.precioUnitario <= 0) return false;
      if (i.cantidadSinCanje > 0 && i.precioEnvase <= 0) return false;
      return true;
    });
    const proveedorOk = esProveedorNuevo
      ? provNuevoNombre.trim().length > 0
      : proveedorSel !== null;
    return hayEntregas && hayCarrito && carritoValido && proveedorOk;
  }, [carrito, entregasVacio, esProveedorNuevo, provNuevoNombre, proveedorSel]);

  const creditosDisponiblesPorTipo = useCallback(
    (tipo: string, excludeProductoId?: number) => {
      const totalDelivered = totalEntregadoPorTipo[tipo] ?? 0;
      const assigned = carrito
        .filter((i) => i.productoId !== excludeProductoId && i.productoTipo === tipo)
        .reduce((sum, i) => sum + i.cantidadCanje, 0);
      return Math.max(0, totalDelivered - assigned);
    },
    [totalEntregadoPorTipo, carrito],
  );

  const ajustarCanjePorTipo = useCallback(
    (items: ItemCompra[]): ItemCompra[] => {
      const totalDisponible: Record<string, number> = {};
      for (const t of Object.keys(totalEntregadoPorTipo)) {
        totalDisponible[t] = totalEntregadoPorTipo[t] ?? 0;
      }

      const restante: Record<string, number> = { ...totalDisponible };

      return items.map((item) => {
        const tipo = item.productoTipo;
        if (restante[tipo] === undefined) {
          restante[tipo] = totalEntregadoPorTipo[tipo] ?? 0;
        }

        let cc = item.usarCanje ? item.cantidadCanje : 0;
        cc = Math.min(cc, item.cantidad);
        cc = Math.min(cc, Math.max(0, restante[tipo]));
        restante[tipo] = Math.max(0, restante[tipo] - cc);

        const cantidadSinCanje = Math.max(0, item.cantidad - cc);
        const productoActual = catalogo.find((p) => p.id === item.productoId);
        const precioUnitario = item.precioUnitario > 0
          ? item.precioUnitario
          : (productoActual?.precio ?? 0);
        const precioEnvase = item.precioEnvase > 0
          ? item.precioEnvase
          : (productoActual ? getPrecioEnvaseDefault(productoActual) : 0);
        const stockCarga = productoActual?.stockActual ?? item.stockCarga;

        return {
          ...item,
          cantidadCanje: cc,
          cantidadSinCanje,
          precioUnitario,
          precioEnvase,
          stockCarga,
        };
      });
    },
    [totalEntregadoPorTipo, catalogo],
  );

  const cargarDatosIniciales = useCallback(async (silencioso = false) => {
    setLoadingCatalogo(true);
    try {
      const [proveedoresData, productosData] = await Promise.all([
        apiClient<Proveedor[]>(API_ENDPOINTS.PROVEEDORES),
        apiClient<ProductoCatalogo[]>(API_ENDPOINTS.PRODUCTOS_ACTIVOS),
      ]);
      setProveedores(proveedoresData);
      setCatalogo(productosData);
    } catch {
      if (!silencioso) {
        Alert.alert("Error", "No se pudieron cargar proveedores/productos.");
      }
    } finally {
      setLoadingCatalogo(false);
    }
  }, []);

  const resetFormulario = useCallback(() => {
    setTipoSeleccionado("BIDON_AGUA");
    setQueryProveedor("");
    setMostrarProveedores(false);
    setProveedorSel(null);
    setEsProveedorNuevo(false);
    setProvNuevoNombre("");
    setProvNuevoTel("");

    setQueryVacios("");
    setMostrarVacios(false);
    setEntregasVacio([]);
    setCantidadesEntregaTexto({});

    setQueryCatalogo("");
    setMostrarCatalogo(false);
    setCarrito([]);
    setPreciosCarritoTexto({});
    setPreciosEnvaseCarritoTexto({});
    setCantidadesCarritoTexto({});

    setDescripcion("");
    setFecha(new Date());
    setShowDatePicker(false);
    setErrores({});

    setShowCambioTipoModal(false);
    setTipoPendiente(null);

    setGuardando(false);
    setCompraExitosa(false);
    setShowSuccessToast(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      resetFormulario();
      cargarDatosIniciales(true);
    }, [cargarDatosIniciales, resetFormulario]),
  );

  useEffect(() => {
    if (showSuccessToast) {
      slideAnim.setValue(-100);
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 60,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.delay(2200),
      ]).start(() => setShowSuccessToast(false));
    }
  }, [showSuccessToast, slideAnim]);

  useEffect(() => {
    setCarrito((prev) => ajustarCanjePorTipo(prev));
  }, [ajustarCanjePorTipo]);

  useEffect(() => {
    setEntregasVacio((prev) =>
      prev.map((entrega) => {
        const actualizado = catalogo.find((p) => p.id === entrega.productoId);
        if (!actualizado) return entrega;
        const stockDisponible = Math.max(0, actualizado.stockActual || 0);
        return { ...entrega, stockDisponible };
      }),
    );
  }, [catalogo]);

  const agregarEntregaVacio = (producto: ProductoCatalogo) => {
    if (producto.tipo !== tipoSeleccionado) {
      Alert.alert("Info", "Solo puedes agregar envases del tipo seleccionado.");
      return;
    }
    if (entregasVacio.some((e) => e.productoId === producto.id)) {
      Alert.alert("Info", "Esa marca de vacíos ya está seleccionada.");
      return;
    }
    const stockDisponible = Math.max(0, producto.stockActual || 0);
    if (stockDisponible === 0) {
      Alert.alert("Sin stock", "No tienes vacíos disponibles de esta marca.");
      return;
    }
    setEntregasVacio((prev) => [
      {
        productoId: producto.id,
        productoNombre: producto.nombre,
        productoTipo: producto.tipo,
        cantidad: 1,
        stockDisponible,
      },
      ...prev,
    ]);
    setQueryVacios("");
    setMostrarVacios(false);
  };

  const quitarEntregaVacio = (productoId: number) => {
    setEntregasVacio((prev) => prev.filter((e) => e.productoId !== productoId));
    setCantidadesEntregaTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
  };

  const cambiarCantidadEntrega = (productoId: number, valor: string) => {
    const soloDigitos = valor.replace(/[^0-9]/g, "");
    
    setEntregasVacio((prev) =>
      prev.map((e) => {
        if (e.productoId !== productoId) return e;
        if (soloDigitos === "") {
          setCantidadesEntregaTexto((prevText) => ({ ...prevText, [productoId]: "" }));
          return { ...e, cantidad: 0 };
        }
        const parsed = parseInt(soloDigitos, 10);
        const candidata = Math.max(1, isNaN(parsed) ? 1 : parsed);
        const cantidad = e.stockDisponible > 0
          ? Math.min(candidata, e.stockDisponible)
          : candidata;
        
        setCantidadesEntregaTexto((prevText) => ({ ...prevText, [productoId]: String(cantidad) }));
        return { ...e, cantidad };
      }),
    );
  };

  const cambiarPrecioCarrito = (productoId: number, valor: string) => {
    const cleaned = valor.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosCarritoTexto((prev) => ({ ...prev, [productoId]: cleaned }));
    setCarrito((prev) =>
      ajustarCanjePorTipo(prev.map((c) =>
        c.productoId === productoId
          ? { ...c, precioUnitario: parseFloat(cleaned) || 0 }
          : c,
      )),
    );
  };

  const cambiarPrecioEnvaseCarrito = (productoId: number, valor: string) => {
    const cleaned = valor.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosEnvaseCarritoTexto((prev) => ({ ...prev, [productoId]: cleaned }));
    setCarrito((prev) =>
      ajustarCanjePorTipo(prev.map((c) =>
        c.productoId === productoId
          ? { ...c, precioEnvase: parseFloat(cleaned) || 0 }
          : c,
      )),
    );
  };



  const cambiarCantidadCanje = (productoId: number, delta: number) => {
    setCarrito((prev) => {
      const items = prev.map((item) => {
        if (item.productoId !== productoId) return item;
        
        const tipo = item.productoTipo;
        const totalDelivered = totalEntregadoPorTipo[tipo] ?? 0;
        const assignedOthers = prev
          .filter((i) => i.productoId !== productoId && i.productoTipo === tipo)
          .reduce((sum, i) => sum + i.cantidadCanje, 0);
        const maxAllowedForThisItem = Math.min(item.cantidad, totalDelivered - assignedOthers);
        
        const nextCanje = Math.max(0, Math.min(item.cantidadCanje + delta, maxAllowedForThisItem));
        const usarCanje = nextCanje > 0;
        
        return {
          ...item,
          cantidadCanje: nextCanje,
          usarCanje,
        };
      });
      return ajustarCanjePorTipo(items);
    });
  };

  const toggleCanjeCarrito = (productoId: number) => {
    setCarrito((prev) => {
      const items = prev.map((item) => {
        if (item.productoId !== productoId) return item;
        const nextUsarCanje = !item.usarCanje;
        let nextCanje = 0;
        if (nextUsarCanje) {
          const tipo = item.productoTipo;
          const totalDelivered = totalEntregadoPorTipo[tipo] ?? 0;
          const assignedOthers = prev
            .filter((i) => i.productoId !== productoId && i.productoTipo === tipo)
            .reduce((sum, i) => sum + i.cantidadCanje, 0);
          nextCanje = Math.min(item.cantidad, totalDelivered - assignedOthers);
        }
        return {
          ...item,
          usarCanje: nextUsarCanje,
          cantidadCanje: nextCanje,
        };
      });
      return ajustarCanjePorTipo(items);
    });
  };

  const cambiarCantidadCarrito = (productoId: number, valor: string) => {
    const soloDigitos = valor.replace(/[^0-9]/g, "");
    setCantidadesCarritoTexto((prev) => ({ ...prev, [productoId]: soloDigitos }));
    setCarrito((prev) =>
      ajustarCanjePorTipo(prev.map((c) => {
        if (c.productoId !== productoId) return c;
        if (soloDigitos === "") return { ...c, cantidad: 0 };
        const parsed = parseInt(soloDigitos, 10);
        const newCantidad = Math.max(1, isNaN(parsed) ? 1 : parsed);
        const nextCanje = Math.min(c.cantidadCanje, newCantidad);
        return { 
          ...c, 
          cantidad: newCantidad,
          cantidadCanje: nextCanje,
          usarCanje: nextCanje > 0,
        };
      }))
    );
  };

  const aplicarCambioTipoCompra = (tipo: TipoCompra) => {
    if (tipo === tipoSeleccionado) return;
    setTipoSeleccionado(tipo);
    setEntregasVacio([]);
    setCarrito([]);
    setCantidadesEntregaTexto({});
    setPreciosCarritoTexto({});
    setPreciosEnvaseCarritoTexto({});
    setQueryVacios("");
    setMostrarVacios(false);
    setQueryCatalogo("");
    setMostrarCatalogo(false);
    setErrores((prev) => {
      const next = { ...prev };
      delete next.carrito;
      delete next.precios;
      return next;
    });
  };

  const solicitarCambioTipoCompra = (tipo: TipoCompra) => {
    if (isBlocked || tipo === tipoSeleccionado) return;

    const hayDatosCargados = entregasVacio.length > 0 || carrito.length > 0;
    if (!hayDatosCargados) {
      aplicarCambioTipoCompra(tipo);
      return;
    }

    setTipoPendiente(tipo);
    setShowCambioTipoModal(true);
  };

  const confirmarCambioTipoCompra = () => {
    if (!tipoPendiente) return;
    aplicarCambioTipoCompra(tipoPendiente);
    setShowCambioTipoModal(false);
    setTipoPendiente(null);
  };

  const cancelarCambioTipoCompra = () => {
    setShowCambioTipoModal(false);
    setTipoPendiente(null);
  };

  const agregarAlCarrito = (producto: ProductoCatalogo) => {
    const alreadyInCarrito = carrito.find((i) => i.productoId === producto.id);
    if (alreadyInCarrito) {
      Alert.alert("Info", "Esta marca ya ha sido seleccionada.");
      return;
    }
    if (producto.tipo !== tipoSeleccionado) {
      Alert.alert("Info", "La marca a recibir debe corresponder al tipo seleccionado arriba.");
      return;
    }
    const tipo = producto.tipo;
    const totalDelivered = totalEntregadoPorTipo[tipo] ?? 0;
    const assignedOthers = carrito
      .filter((i) => i.productoTipo === tipo)
      .reduce((sum, i) => sum + i.cantidadCanje, 0);
    const initialCanje = Math.min(1, totalDelivered - assignedOthers);

    const newItem: ItemCompra = {
      productoId: producto.id,
      productoNombre: producto.nombre,
      productoTipo: producto.tipo,
      cantidad: 1,
      precioUnitario: producto.precio,
      precioEnvase: getPrecioEnvaseDefault(producto),
      cantidadCanje: initialCanje,
      cantidadSinCanje: 1 - initialCanje,
      stockCarga: producto.stockActual,
      usarCanje: initialCanje > 0,
    };
    setCarrito((prev) => ajustarCanjePorTipo([newItem, ...prev]));
    setQueryCatalogo("");
    setMostrarCatalogo(false);
    setErrores((prev) => {
      const next = { ...prev };
      delete next.carrito;
      return next;
    });
  };

  const quitarDelCarrito = (productoId: number) => {
    setCarrito((prev) => prev.filter((i) => i.productoId !== productoId));
    setQueryCatalogo("");
    setMostrarCatalogo(false);
  };

  const validar = (): boolean => {
    const e: Record<string, string> = {};
    if (esProveedorNuevo) {
      if (!provNuevoNombre.trim()) e.proveedor = "El nombre del proveedor es obligatorio.";
    } else if (!proveedorSel) {
      e.proveedor = "Selecciona un proveedor.";
    }
    if (entregasVacio.filter((x) => x.cantidad > 0).length === 0) {
      e.vacios = "Agrega al menos una marca de envases vacíos entregados.";
    }
    if (carrito.length === 0) {
      e.carrito = "Selecciona al menos una marca cargada a recibir.";
    } else {
      const preciosInvalidos = carrito.some((i) => {
        if (i.precioUnitario <= 0) return true;
        if (i.cantidadSinCanje > 0 && i.precioEnvase <= 0) return true;
        return false;
      });
      if (preciosInvalidos) {
        e.precios = "Verifica los precios en los productos a recibir.";
      }
    }
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const guardarCompraMultimarca = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    if (!validar()) {
      isSubmittingRef.current = false;
      return;
    }

    setGuardando(true);

    try {
      let proveedorId: number | undefined;

      if (esProveedorNuevo) {
        const nuevoProveedor = await apiClient<Proveedor>(
          API_ENDPOINTS.PROVEEDORES,
          {
            method: "POST",
            body: {
              nombre: provNuevoNombre.trim(),
              telefono: provNuevoTel.trim() || null,
            },
          },
        );

        proveedorId = nuevoProveedor.id;
        setProveedores((prev) => [...prev, nuevoProveedor]);
      }

      const now = new Date();
      const fechaISO = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      const payload = {
        tipo: "COMPRA_PRODUCTOS",
        fechaEgreso: fechaISO,
        proveedorId: proveedorId ?? proveedorSel?.id,
        descripcion: descripcion.trim() || "Compra multimarca",
        entregasVacio: entregasVacio
          .filter((e) => e.cantidad > 0)
          .map((e) => ({
            productoId: e.productoId,
            cantidad: e.cantidad,
          })),
        detalles: carrito.map((item) => ({
          productoId: item.productoId,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
          precioEnvaseAplicado: item.cantidadSinCanje > 0 ? item.precioEnvase : 0,
          entregaEnvaseVacio: item.cantidadCanje > 0,
          cantidadCanje: item.cantidadCanje,
        })),
      };


      await apiClient(API_ENDPOINTS.EGRESOS, {
        method: "POST",
        body: payload,
      });

      setCompraExitosa(true);
      setShowSuccessToast(true);
      setTimeout(() => {
        resetFormulario();
        router.replace({
          pathname: "/(admin)/finanzas",
          params: { tab: "egresos" },
        });
      }, 2800);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.message || "No se pudo registrar la compra multimarca.",
      );
    } finally {
      isSubmittingRef.current = false;
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={isBlocked && { opacity: 0.5 }}
          onPress={() => router.replace("/(admin)/finanzas")}
          disabled={isBlocked}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={isBlocked ? colors.tabInactive : colors.text}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Compra Multimarca</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="always"
      >
        <View
          style={[styles.formInner, esPC && styles.formInnerPC]}
          pointerEvents={isBlocked ? "none" : "auto"}
        >
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Proveedor</Text>

            <View style={styles.inputRow}>
              <Ionicons name="search-outline" size={16} color={colors.textMuted} />
              <TextInput
                style={[styles.inputInline, noOutline]}
                value={queryProveedor}
                onChangeText={(t) => {
                  if (esProveedorNuevo) return;
                  setQueryProveedor(t);
                  setMostrarProveedores(t.length > 0);
                  if (!t) setProveedorSel(null);
                }}
                placeholder="Buscar proveedor..."
                placeholderTextColor="#9CA3AF"
                editable={!esProveedorNuevo && !guardando}
              />
              {queryProveedor.length > 0 && !esProveedorNuevo && (
                <TouchableOpacity
                  onPress={() => {
                    setQueryProveedor("");
                    setProveedorSel(null);
                    setMostrarProveedores(false);
                  }}
                >
                  <Ionicons name="close-circle" size={16} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>

            {mostrarProveedores && proveedoresFiltrados.length > 0 && (
              <View style={styles.dropdown}>
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="always"
                  style={{ maxHeight: 180 }}
                >
                  {proveedoresFiltrados.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setProveedorSel(p);
                        setQueryProveedor(p.nombre);
                        setMostrarProveedores(false);
                      }}
                    >
                      <Text style={styles.dropdownText}>{p.nombre}</Text>
                      {!!p.telefono && (
                        <Text style={styles.dropdownSub}>{p.telefono}</Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => {
                const next = !esProveedorNuevo;
                setEsProveedorNuevo(next);
                if (next) {
                  setProveedorSel(null);
                  setQueryProveedor("");
                  setMostrarProveedores(false);
                } else {
                  setProvNuevoNombre("");
                  setProvNuevoTel("");
                }
              }}
            >
              <View
                style={[
                  styles.customCheck,
                  esProveedorNuevo && {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary,
                  },
                ]}
              >
                {esProveedorNuevo && (
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.checkLabel}>Registrar proveedor nuevo</Text>
            </TouchableOpacity>

            {esProveedorNuevo && (
              <View style={styles.nuevoProveedorBox}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Nombre del proveedor *</Text>
                  <TextInput
                    style={[styles.input, noOutline]}
                    value={provNuevoNombre}
                    onChangeText={setProvNuevoNombre}
                    placeholder="Ej: Distribuidora Central"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Teléfono (opcional)</Text>
                  <TextInput
                    style={[styles.input, noOutline]}
                    value={provNuevoTel}
                    onChangeText={(text) =>
                      setProvNuevoTel(
                        Platform.OS === "web"
                          ? text.replace(/[^0-9]/g, "")
                          : text,
                      )
                    }
                    placeholder="9 dígitos"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="phone-pad"
                    maxLength={9}
                  />
                </View>
              </View>
            )}

            {errores.proveedor && (
              <Text style={styles.errorText}>{errores.proveedor}</Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Descripción</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline, noOutline]}
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Ej: Compra multimarca semanal"
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={2}
              textAlignVertical="top"
              editable={!guardando}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Fecha</Text>
            {Platform.OS === "web" ? (
              <View style={styles.dateButton}>
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={isDark ? colors.textOnPrimary : colors.primary}
                />
                <input
                  type="date"
                  value={formatToYMD(fecha)}
                  onChange={(e: any) => {
                    const now = new Date();
                    setFecha(
                      new Date(
                        e.target.value +
                        `T${String(now.getHours()).padStart(2, "0")}:${String(
                          now.getMinutes(),
                        ).padStart(
                          2,
                          "0",
                        )}:${String(now.getSeconds()).padStart(2, "0")}`,
                      ),
                    );
                  }}
                  style={
                    {
                      flex: 1,
                      border: "none",
                      outline: "none",
                      fontSize: 15,
                      color: isDark ? "#FFFFFF" : colors.text,
                      colorScheme: isDark ? "dark" : "light",
                      backgroundColor: "transparent",
                    } as any
                  }
                />
              </View>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={isDark ? colors.textOnPrimary : colors.primary}
                  />
                  <Text style={styles.dateButtonText}>
                    {formatoFechaAmigable(fecha)}
                  </Text>
                  <Ionicons
                    name="chevron-down-outline"
                    size={16}
                    color={isDark ? colors.textOnPrimary : colors.primary}
                  />
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={fecha}
                    mode="date"
                    display="default"
                    onChange={(_: any, d?: Date) => {
                      setShowDatePicker(false);
                      if (d) {
                        const now = new Date();
                        d.setHours(
                          now.getHours(),
                          now.getMinutes(),
                          now.getSeconds(),
                        );
                        setFecha(d);
                      }
                    }}
                  />
                )}
              </>
            )}
          </View>

          <View style={[styles.card, { zIndex: 55 }]}>
            <Text style={styles.sectionTitle}>
              Envases Vacíos Entregados (Por Marca)
            </Text>

            <View style={styles.tipoSwitchRow}>
              {TIPO_OPTIONS.map((opt) => {
                const activo = tipoSeleccionado === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.tipoSwitchBtn,
                      activo && styles.tipoSwitchBtnActive,
                    ]}
                    onPress={() => solicitarCambioTipoCompra(opt.value)}
                    disabled={isBlocked}
                  >
                    <Text
                      style={[
                        styles.tipoSwitchText,
                        activo && styles.tipoSwitchTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.inputRow}>
              <Ionicons name="search-outline" size={16} color={colors.textMuted} />
              <TextInput
                style={[styles.inputInline, noOutline]}
                value={queryVacios}
                onChangeText={(t) => {
                  setQueryVacios(t);
                  setMostrarVacios(t.length > 0);
                }}
                placeholder={
                  tipoSeleccionado === "BIDON_AGUA"
                    ? "Buscar marca vacía de bidón..."
                    : "Buscar marca vacía de balón..."
                }
                placeholderTextColor="#9CA3AF"
                editable={!guardando}
              />
              {queryVacios.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setQueryVacios("");
                    setMostrarVacios(false);
                  }}
                >
                  <Ionicons name="close-circle" size={16} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>

            {mostrarVacios && vaciosCatalogoFiltrado.length > 0 && (
              <View style={styles.dropdown}>
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="always"
                  style={{ maxHeight: 220 }}
                >
                  {vaciosCatalogoFiltrado.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={styles.dropdownItem}
                      onPress={() => agregarEntregaVacio(p)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.dropdownText}>{p.nombre}</Text>
                        <Text style={styles.dropdownSub}>
                          Tipo: {p.tipo === "BIDON_AGUA" ? "Bidón" : "Balón"} ·
                          Vacíos: {formatNumero(p.stockActual)}
                        </Text>
                      </View>
                      <Ionicons
                        name="add-circle-outline"
                        size={20}
                        color={colors.primary}
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {entregasVacio.length > 0 ? (
              <View style={styles.entregasList}>
                {entregasVacio.map((e) => (
                  <View key={e.productoId} style={[styles.carritoItem, styles.entregaItem]}>
                    <View style={styles.carritoItemHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.carritoNombre} numberOfLines={2}>
                          {e.productoNombre}
                        </Text>
                        <Text style={styles.carritoStock}>
                          {e.productoTipo === "BIDON_AGUA" ? "Bidón" : "Balón"}{" "}
                          · Stock vacíos: {formatNumero(e.stockDisponible)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.eliminarBtn}
                        onPress={() => quitarEntregaVacio(e.productoId)}
                        disabled={guardando}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.qtyPriceRow}>
                      <View style={styles.vntaQtyCol}>
                        <Text style={styles.vntaQtyLabel}>Cant. a entregar</Text>
                        <View style={styles.cantidadRow}>
                          <TouchableOpacity
                            style={[
                              styles.cantidadBtn, 
                              (guardando || e.cantidad <= 1) && { opacity: 0.5 }
                            ]}
                            onPress={() => cambiarCantidadEntrega(e.productoId, String(Math.max(1, e.cantidad - 1)))}
                            disabled={guardando || e.cantidad <= 1}
                          >
                            <Ionicons name="remove" size={18} color={colors.text} />
                          </TouchableOpacity>
                          <TextInput
                            style={[styles.cantidadValor, noOutline]}
                            value={cantidadesEntregaTexto[e.productoId] !== undefined
                              ? cantidadesEntregaTexto[e.productoId]
                              : String(e.cantidad)
                            }
                            onChangeText={(v) => cambiarCantidadEntrega(e.productoId, v)}
                            onBlur={() => {
                              if (cantidadesEntregaTexto[e.productoId] === "") {
                                setCantidadesEntregaTexto((prev) => {
                                  const next = { ...prev };
                                  delete next[e.productoId];
                                  return next;
                                });
                                setEntregasVacio((prev) =>
                                  prev.map((item) =>
                                    item.productoId === e.productoId ? { ...item, cantidad: 1 } : item
                                  ),
                                );
                              }
                            }}
                            keyboardType="number-pad"
                            editable={!guardando}
                            selectTextOnFocus
                          />
                          <TouchableOpacity
                            style={[
                              styles.cantidadBtn, 
                              (guardando || e.cantidad >= e.stockDisponible) && { opacity: 0.5 }
                            ]}
                            onPress={() => cambiarCantidadEntrega(e.productoId, String(e.cantidad + 1))}
                            disabled={guardando || e.cantidad >= e.stockDisponible}
                          >
                            <Ionicons name="add" size={18} color={colors.text} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={styles.subtotalBox}>
                        <Text style={styles.subtotalLabel}>Máx. disponible</Text>
                        <Text style={[styles.subtotalValor, { color: e.cantidad > e.stockDisponible ? colors.error : (isDark ? "#FFFFFF" : colors.success) }]}>
                          {formatNumero(e.cantidad)}/{formatNumero(e.stockDisponible)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyHintText}>
                Agrega aquí las marcas vacías que entregarás al proveedor.
              </Text>
            )}
          </View>

          <View style={[styles.card, { zIndex: 50 }]}>
            <Text style={styles.sectionTitle}>
              Productos Cargados (Marca a Recibir)
            </Text>
            <Text style={styles.emptyHintText}>
              Selecciona las marcas a recibir. Puedes pedir más vacíos de los
              que entregaste — el exceso se cobra como sin canje (+ envase).
            </Text>
            {loadingCatalogo ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <View
                  style={[
                    styles.inputRow,
                    errores.carrito ? styles.inputRowError : null,
                  ]}
                >
                  <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                  <TextInput
                    style={[styles.inputInline, noOutline]}
                    value={queryCatalogo}
                    onChangeText={(t) => {
                      setQueryCatalogo(t);
                      setMostrarCatalogo(t.length > 0);
                    }}
                    placeholder={
                      totalEntregadoTipoSeleccionado <= 0
                        ? "Primero agrega envases vacíos entregados"
                        : "Buscar marca cargada a recibir..."
                    }
                    placeholderTextColor="#9CA3AF"
                    editable={
                      !isBlocked &&
                      totalEntregadoTipoSeleccionado > 0
                    }
                    onFocus={() => {
                      if (
                        carrito.length === 0 &&
                        totalEntregadoTipoSeleccionado > 0
                      ) {
                        setTimeout(
                          () =>
                            scrollViewRef.current?.scrollToEnd({
                              animated: true,
                            }),
                          120,
                        );
                      }
                    }}
                  />
                </View>

                {mostrarCatalogo && catalogoFiltrado.length > 0 && (
                  <View style={styles.dropdown}>
                    <ScrollView
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="always"
                      style={{ maxHeight: 260 }}
                    >
                      {catalogoFiltrado.map((p) => (
                        <TouchableOpacity
                          key={p.id}
                          style={styles.dropdownItem}
                          onPress={() => agregarAlCarrito(p)}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.dropdownText}>{p.nombre}</Text>
                            <Text style={styles.dropdownSub}>
                              Tipo:{" "}
                              {p.tipo === "BIDON_AGUA" ? "Bidón" : "Balón"}
                            </Text>
                          </View>
                          <Ionicons
                            name="add-circle-outline"
                            size={20}
                            color={isDark ? colors.textOnPrimary : colors.primary}
                          />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </>
            )}
            {errores.carrito && (
              <Text style={styles.errorText}>{errores.carrito}</Text>
            )}
          </View>

          {carrito.length > 0 && (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <Text style={styles.sectionTitle}>Carrito Multimarca</Text>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: "600" }}>CANJEADOS / ENTREGADOS</Text>
                  <Text style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: totalCanjeado <= totalEntregado ? (isDark ? "#FFFFFF" : colors.success) : "#F59E0B",
                  }}>
                    {formatNumero(totalCanjeado)}/{formatNumero(totalEntregado)}
                  </Text>
                </View>
              </View>
              {(() => {
                return (
                  <>
                    {carrito.map((item, idx) => (
                      <View
                        key={item.productoId}
                        style={styles.carritoItem}
                      >
                        {/* Cabecera: nombre + stock + eliminar (igual que NV) */}
                        <View style={styles.carritoItemHeader}>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={styles.carritoNombre} numberOfLines={2}>
                              {limpiarNombre(item.productoNombre)}
                            </Text>
                            <Text style={styles.carritoStock}>
                              Carga disponible: {formatNumero(item.stockCarga)}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={[styles.eliminarBtn, isBlocked && { opacity: 0.4 }]}
                            onPress={() => quitarDelCarrito(item.productoId)}
                            disabled={isBlocked}
                          >
                            <Ionicons name="trash-outline" size={20} color="#EF4444" />
                          </TouchableOpacity>
                        </View>

                        {/* Precio unitario + Cantidad + Subtotal (igual que NV) */}
                        <View style={styles.qtyPriceRow}>
                          <View style={styles.precioEditableCol}>
                            <Text style={styles.precioEditableLabel}>Precio Gas</Text>
                            <View style={[
                              styles.precioInputWrapper,
                              item.precioUnitario <= 0 && styles.precioInputWrapperError,
                            ]}>
                              <View style={styles.precioInputPrefixWrap}>
                                <Text style={styles.precioInputPrefix}>S/</Text>
                              </View>
                              <TextInput
                                style={[styles.precioInput, noOutline]}
                                value={
                                  preciosCarritoTexto[item.productoId] !== undefined
                                    ? preciosCarritoTexto[item.productoId]
                                    : item.precioUnitario > 0 ? String(item.precioUnitario) : ""
                                }
                                onChangeText={(v) => cambiarPrecioCarrito(item.productoId, v)}
                                keyboardType="decimal-pad"
                                placeholder="0.00"
                                placeholderTextColor={colors.textMuted}
                                editable={!isBlocked}
                              />
                            </View>
                          </View>

                          <View style={styles.vntaQtyCol}>
                            <Text style={styles.vntaQtyLabel}>Cant.</Text>
                            <View style={styles.cantidadRow}>
                              <TouchableOpacity
                                style={[
                                  styles.cantidadBtn, 
                                  (isBlocked || item.cantidad <= 1) && { opacity: 0.5 }
                                ]}
                                onPress={() => cambiarCantidadCarrito(item.productoId, String(item.cantidad - 1))}
                                disabled={isBlocked || item.cantidad <= 1}
                              >
                                <Ionicons name="remove" size={18} color={colors.text} />
                              </TouchableOpacity>
                              <TextInput
                                style={[styles.cantidadValor, noOutline]}
                                value={
                                  cantidadesCarritoTexto[item.productoId] !== undefined
                                    ? cantidadesCarritoTexto[item.productoId]
                                    : String(item.cantidad)
                                }
                                onChangeText={(v) => cambiarCantidadCarrito(item.productoId, v)}
                                onBlur={() => {
                                  if (cantidadesCarritoTexto[item.productoId] === "") {
                                    setCantidadesCarritoTexto((prev) => {
                                      const next = { ...prev };
                                      delete next[item.productoId];
                                      return next;
                                    });
                                    setCarrito((prev) =>
                                      ajustarCanjePorTipo(
                                        prev.map((c) =>
                                          c.productoId === item.productoId ? { ...c, cantidad: 1 } : c
                                        )
                                      )
                                    );
                                  }
                                }}
                                keyboardType="number-pad"
                                editable={!isBlocked}
                                selectTextOnFocus
                              />
                              <TouchableOpacity
                                style={[styles.cantidadBtn, isBlocked && { opacity: 0.5 }]}
                                onPress={() => cambiarCantidadCarrito(item.productoId, String(item.cantidad + 1))}
                                disabled={isBlocked}
                              >
                                <Ionicons name="add" size={18} color={colors.text} />
                              </TouchableOpacity>
                            </View>
                          </View>

                          <View style={styles.subtotalBox}>
                            <Text style={styles.subtotalLabel}>Subtotal prod.</Text>
                            <Text style={styles.subtotalValor}>
                              S/ {formatMonto(item.precioUnitario * item.cantidad)}
                            </Text>
                          </View>
                        </View>

                        {/* Envase card (igual que NV) */}
                        <View style={[
                          styles.envaseCard,
                          item.usarCanje && item.cantidadCanje > 0 && item.cantidadSinCanje === 0
                            ? styles.envaseCardCanje
                            : item.usarCanje && item.cantidadCanje > 0
                              ? styles.envaseCardCanjeParcial
                              : null,
                          isBlocked && { opacity: 0.6 },
                        ]}>
                          <View style={styles.envaseCardHeader}>
                            <View style={styles.envaseCardTitleRow}>
                              <Text style={[
                                styles.envaseCardTitle,
                                item.usarCanje && item.cantidadCanje > 0 && item.cantidadSinCanje === 0
                                  && styles.envaseCardTitleCanje,
                              ]}>
                                Depósito de envase
                              </Text>
                            </View>
                            {item.usarCanje && item.cantidadCanje > 0 && item.cantidadSinCanje === 0 && (
                              <View style={styles.canjeBadge}>
                                <Ionicons name="checkmark-circle" size={12} color={colors.success} />
                                <Text style={styles.canjeBadgeText}>Canje total</Text>
                              </View>
                            )}
                            {item.usarCanje && item.cantidadCanje > 0 && item.cantidadSinCanje > 0 && (
                              <View style={styles.canjeBadgeParcial}>
                                <Ionicons name="alert-circle" size={12} color="#F59E0B" />
                                <Text style={styles.canjeBadgeParcialText}>Canje parcial</Text>
                              </View>
                            )}
                            {(!item.usarCanje || item.cantidadCanje === 0) && (
                              <View style={styles.canjeBadgeParcial}>
                                <Text style={styles.canjeBadgeParcialText}>Sin canje</Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.envaseCardPrecioRow}>
                            <Text style={[
                              styles.envaseCardLabel,
                              item.usarCanje && item.cantidadSinCanje === 0 && styles.envaseCardLabelCanje,
                            ]}>
                              Precio del envase:
                            </Text>
                            {item.usarCanje && item.cantidadSinCanje === 0 ? (
                              <Text style={styles.envasePrecioTachado}>
                                S/ {formatMonto(item.precioEnvase)}
                              </Text>
                            ) : (
                              <View style={[
                                styles.envaseInputWrapper,
                                item.cantidadSinCanje > 0 && item.precioEnvase === 0
                                  && styles.envaseInputWrapperError,
                              ]}>
                                <Text style={styles.envasePrefix}>S/</Text>
                                <TextInput
                                  style={[styles.envaseInput, noOutline]}
                                  value={
                                    preciosEnvaseCarritoTexto[item.productoId] !== undefined
                                      ? preciosEnvaseCarritoTexto[item.productoId]
                                      : item.precioEnvase > 0 ? String(item.precioEnvase) : ""
                                  }
                                  onChangeText={(v) => cambiarPrecioEnvaseCarrito(item.productoId, v)}
                                  keyboardType="decimal-pad"
                                  placeholder="0.00"
                                  placeholderTextColor={colors.textMuted}
                                  editable={!isBlocked}
                                />
                              </View>
                            )}
                          </View>

                          {item.cantidadSinCanje > 0 && item.precioEnvase === 0 && (
                            <Text style={styles.envaseErrorText}>
                              Debe ingresar el precio del envase
                            </Text>
                          )}

                          {/* Toggle canje (igual que NV, dentro de envaseCard) */}
                          <View style={styles.envaseCardToggleRow}>
                            <View style={styles.envaseCardToggleLabel}>
                              <Ionicons
                                name="swap-horizontal-outline"
                                size={14}
                                color={colors.textMuted}
                              />
                              <Text style={styles.envaseCardToggleText}>
                                Usar canje (entrega envase vacío)
                              </Text>
                            </View>
                            <Switch
                              value={item.usarCanje}
                              onValueChange={() => {
                                if (!isBlocked) toggleCanjeCarrito(item.productoId);
                              }}
                              disabled={isBlocked}
                              trackColor={{ false: colors.border, true: colors.success }}
                              thumbColor={item.usarCanje ? colors.success : colors.textMuted}
                              ios_backgroundColor={colors.border}
                            />
                          </View>

                          {item.usarCanje && (
                            <View style={styles.canjeSelectorRow}>
                              <Text style={styles.canjeSelectorLabel}>
                                {item.productoTipo === "BIDON_AGUA" ? "Bidones" : "Balones"} a canjear:
                              </Text>
                              <View style={{ alignItems: "flex-end", gap: 2 }}>
                                <View style={styles.cantidadRowCompact}>
                                  <TouchableOpacity
                                    style={[
                                      styles.cantidadBtnCompact,
                                      (isBlocked || item.cantidadCanje <= 1) && { opacity: 0.4 }
                                    ]}
                                    onPress={() => cambiarCantidadCanje(item.productoId, -1)}
                                    disabled={isBlocked || item.cantidadCanje <= 1}
                                  >
                                    <Ionicons name="remove" size={14} color={colors.text} />
                                  </TouchableOpacity>
                                  <Text style={styles.cantidadValorCompact}>{formatNumero(item.cantidadCanje)}</Text>
                                  <TouchableOpacity
                                    style={[
                                      styles.cantidadBtnCompact,
                                      (isBlocked || item.cantidadCanje >= item.cantidad || creditosDisponiblesPorTipo(item.productoTipo, item.productoId) <= 0) && { opacity: 0.4 }
                                    ]}
                                    onPress={() => cambiarCantidadCanje(item.productoId, 1)}
                                    disabled={
                                      isBlocked ||
                                      item.cantidadCanje >= item.cantidad ||
                                      creditosDisponiblesPorTipo(item.productoTipo, item.productoId) <= 0
                                    }
                                  >
                                    <Ionicons name="add" size={14} color={colors.text} />
                                  </TouchableOpacity>
                                </View>
                                <Text style={styles.canjeSelectorRestante}>
                                  (Disponibles: {formatNumero(creditosDisponiblesPorTipo(item.productoTipo, item.productoId))})
                                </Text>
                              </View>
                            </View>
                          )}
                        </View>

                        {/* Resumen financiero del ítem (igual que NV) */}
                        <View style={styles.priceSummary}>
                          <View style={styles.priceSummaryRow}>
                            <Text style={styles.priceSummaryLabel}>
                              Producto × {formatNumero(item.cantidad)}
                            </Text>
                            <Text style={styles.priceSummaryValue}>
                              S/ {formatMonto(item.precioUnitario * item.cantidad)}
                            </Text>
                          </View>
                          {item.cantidadCanje > 0 ? (
                            <View style={styles.priceSummaryRow}>
                              <Text style={styles.priceSummaryLabelCanje}>
                                Depósito de envase (canjeado × {formatNumero(item.cantidadCanje)})
                              </Text>
                              <Text style={styles.priceSummaryValueCanje}>S/ 0.00</Text>
                            </View>
                          ) : null}
                          {item.cantidadSinCanje > 0 && item.precioEnvase > 0 ? (
                            <View style={styles.priceSummaryRow}>
                              <Text style={styles.priceSummaryLabelAmber}>
                                + Depósito × {formatNumero(item.cantidadSinCanje)}
                              </Text>
                              <Text style={styles.priceSummaryValueAmber}>
                                S/ {formatMonto(item.precioEnvase * item.cantidadSinCanje)}
                              </Text>
                            </View>
                          ) : null}
                          <View style={styles.priceSummaryDivider} />
                          <View style={styles.priceSummaryRow}>
                            <Text style={styles.priceSummaryTotal}>Total ítem</Text>
                            <Text style={styles.priceSummaryTotalVal}>
                              S/ {formatMonto(item.precioUnitario * item.cantidad + item.precioEnvase * item.cantidadSinCanje)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))}

                    <View style={{ marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider }}>
                      <Text style={styles.priceSummarySectionTitle}>Resumen por recibir</Text>
                      {carrito.map((c) => (
                        <View key={`recibir-${c.productoId}`} style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabel}>{limpiarNombre(c.productoNombre)} × {formatNumero(c.cantidad)}</Text>
                          <Text style={styles.priceSummaryValue}>
                            S/ {formatMonto(c.precioUnitario * c.cantidad + c.precioEnvase * c.cantidadSinCanje)}
                          </Text>
                        </View>
                      ))}
                      {totalRecibido > totalEntregado && (
                        <Text style={{ fontSize: 11, color: "#F59E0B", fontWeight: "600", marginTop: 4 }}>
                          ⚠ {formatNumero(totalRecibido - totalEntregado)} unidad(es) extra sin canje — se cobrará el envase.
                        </Text>
                      )}
                    </View>
                  </>
                );
              })()}

              {errores.precios && (
                <Text style={styles.errorText}>{errores.precios}</Text>
              )}

              <View style={styles.totalCard}>
                <Text style={styles.totalLabel}>TOTAL COMPRA</Text>
                <Text style={styles.totalValor}>
                  S/ {formatMonto(totalCompra)}
                </Text>
              </View>
            </View>
          )}
          <View style={{ height: esPC ? 120 : 300 }} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: esPC ? 24 : 70 }]}>
        <View style={[styles.footerInner, esPC && styles.footerInnerPC]}>
          <TouchableOpacity
            style={[styles.btnCancelar, isBlocked && { opacity: 0.6 }]}
            onPress={() => router.replace("/(admin)/finanzas")}
            disabled={isBlocked}
          >
            <Text style={styles.btnCancelarText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.btnGuardar,
              (!puedeGuardar || isBlocked) && styles.btnGuardarDisabled,
            ]}
            onPress={guardarCompraMultimarca}
            disabled={!puedeGuardar || isBlocked}
          >
            {guardando ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Text style={styles.btnGuardarText}>
                Guardar Compra Multimarca
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ConfirmarCambioTipoModal
        visible={showCambioTipoModal}
        tipoActualLabel={tipoLabel(tipoSeleccionado)}
        tipoNuevoLabel={tipoLabel(tipoPendiente ?? tipoSeleccionado)}
        onCancel={cancelarCambioTipoCompra}
        onConfirm={confirmarCambioTipoCompra}
      />

      {showSuccessToast && (
        <Animated.View
          style={[styles.toast, { transform: [{ translateY: slideAnim }] }]}
        >
          <Ionicons name="checkmark-circle" size={22} color={colors.textOnPrimary} />
          <Text style={styles.toastText}>
            Compra registrada
          </Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingTop: 0 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: colors.text },
  scroll: { flex: 1 },
  scrollContent: {},
  formInner: { padding: 16, gap: 12 },
  formInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tipoSwitchRow: {
    flexDirection: "row",
    gap: 8,
  },
  tipoSwitchBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 38,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
  },
  tipoSwitchBtnActive: {
    borderColor: colors.primary,
    backgroundColor: isDark ? colors.surfaceAlt : "#EAF2F4",
  },
  tipoSwitchText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
  },
  tipoSwitchTextActive: {
    color: isDark ? "#FFFFFF" : colors.primary,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 44,
    backgroundColor: colors.surface,
  },
  inputRowError: { borderColor: colors.error },
  inputInline: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    paddingVertical: 0,
  },
  dropdown: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  dropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dropdownText: { fontSize: 14, fontWeight: "600", color: colors.text },
  dropdownSub: { fontSize: 12, color: colors.textSecondary },
  entregasList: { gap: 8 },
  entregaItem: {
    gap: 10,
    borderWidth: 1.2,
    borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#1F2937",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  entregaTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  entregaNombre: { fontSize: 14, fontWeight: "700", color: colors.text },
  entregaMeta: { fontSize: 12, color: colors.textSecondary },
  entregaQtyWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: 6,
    paddingHorizontal: 8,
    minHeight: 34,
    backgroundColor: colors.surface,
  },
  entregaQtyInput: {
    width: 44,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "700",
    color: colors.success,
    padding: 0,
  },
  entregaQtySuffix: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.success,
    marginLeft: 4,
  },
  emptyHintText: { fontSize: 12, color: colors.textMuted, fontWeight: "500" },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  customCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.tabInactive,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  checkLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: "600" },
  fieldGroup: { gap: 4, marginBottom: 4 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  nuevoProveedorBox: { gap: 10, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 44,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputMultiline: {
    minHeight: 72,
    height: 72,
    paddingTop: 10,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 44,
    backgroundColor: colors.surface,
  },
  dateButtonText: { fontSize: 14, color: isDark ? colors.textOnPrimary : colors.text, flex: 1 },
  carritoItem: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    gap: 12,
  },
  carritoItemHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  carritoNombre: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  carritoStock: { fontSize: 13, color: colors.textMuted, fontWeight: "500" },
  eliminarBtn: { padding: 6 },
  qtyPriceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    flexWrap: "wrap",
    gap: 10,
  },
  precioEditableCol: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 3,
    width: 168,
  },
  precioEditableLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  precioInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    height: 44,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  precioInputPrefixWrap: {
    height: 44,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
    borderRightWidth: 1,
    borderRightColor: colors.borderStrong,
  },
  precioInputPrefix: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  precioInput: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    flex: 0,
    height: 44,
    paddingVertical: 0,
    paddingHorizontal: 10,
    width: 78,
    textAlign: "left",
  },
  precioInputWrapperError: { borderColor: colors.error, borderWidth: 1.5 },
  vntaQtyCol: { flexDirection: "column", alignItems: "flex-start", gap: 3 },
  vntaQtyLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  cantidadRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    overflow: "hidden",
  },
  cantidadBtn: {
    padding: 10,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
  },
  cantidadValor: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    width: 80,
    textAlign: "center",
    paddingHorizontal: 2,
  },
  subtotalBox: { flex: 1, minWidth: 110, alignItems: "flex-end" },
  subtotalLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  subtotalValor: { fontSize: 16, fontWeight: "700", color: colors.text },
  envaseCard: {
    borderWidth: 1.5,
    borderColor: colors.warning,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
    padding: 10,
    gap: 8,
  },
  envaseCardCanje: {
    borderColor: colors.success,
    backgroundColor: colors.surface,
  },
  envaseCardCanjeParcial: {
    borderColor: "#F59E0B",
    backgroundColor: colors.surfaceAlt,
  },
  envaseCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  envaseCardTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  envaseCardTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.warning,
    letterSpacing: 0.3,
  },
  envaseCardTitleCanje: { color: colors.success },
  canjeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.roleBadgeBg,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  canjeBadgeText: { fontSize: 11, fontWeight: "700", color: colors.success },
  canjeBadgeParcial: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: isDark ? colors.surface : "#FEF3C7",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  canjeBadgeParcialText: { fontSize: 11, fontWeight: "700", color: "#F59E0B" },
  envaseCardPrecioRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  envaseCardLabel: { fontSize: 13, color: colors.warning, fontWeight: "500" },
  envaseCardLabelCanje: { color: colors.success },
  envasePrecioTachado: {
    fontSize: 14,
    color: colors.tabInactive,
    textDecorationLine: "line-through",
    fontWeight: "600",
  },
  envaseInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.surface,
    gap: 4,
    overflow: "hidden",
  },
  envasePrefix: { fontSize: 13, fontWeight: "700", color: colors.warning },
  envaseInput: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.warning,
    minWidth: 0,
    width: 70,
    padding: 0,
    textAlign: "right",
  },
  envaseInputWrapperError: { borderColor: colors.error },
  envaseErrorText: { fontSize: 12, color: colors.error, fontWeight: "500" },
  envaseCardToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  envaseCardToggleLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flex: 1,
  },
  envaseCardToggleText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: "500",
    flexShrink: 1,
  },
  canjeSelectorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    gap: 8,
  },
  canjeSelectorLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  cantidadRowCompact: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  cantidadBtnCompact: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  cantidadValorCompact: {
    minWidth: 26,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  canjeSelectorRestante: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  priceSummary: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 10,
    gap: 5,
  },
  priceSummarySectionTitle: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 4,
    marginBottom: 2,
  },
  priceSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priceSummaryLabel: { fontSize: 12, color: colors.textMuted },
  priceSummaryValue: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  priceSummaryLabelAmber: {
    fontSize: 12,
    color: colors.warning,
    fontWeight: "500",
  },
  priceSummaryValueAmber: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.warning,
  },
  priceSummaryLabelCanje: {
    fontSize: 12,
    color: colors.success,
    fontWeight: "500",
  },
  priceSummaryValueCanje: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.success,
  },
  priceSummaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  priceSummaryTotal: { fontSize: 13, fontWeight: "700", color: colors.text },
  priceSummaryTotalVal: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },

  inputsRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  inputColSmall: { minWidth: 170, flex: 1 },
  inputColMoney: { minWidth: 140, flex: 1 },
  inputLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 5,
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    backgroundColor: colors.surface,
    paddingHorizontal: 4,
    minHeight: 42,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyInput: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    minWidth: 45,
    padding: 0,
  },
  moneyWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    minHeight: 42,
    gap: 4,
    backgroundColor: colors.surface,
  },
  moneyPrefix: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  moneyInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    textAlign: "right",
    padding: 0,
  },
  canjeBox: {
    borderWidth: 1,
    borderColor: "#F59E0B",
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#FFFBEB",
    padding: 10,
    gap: 7,
  },
  canjeBoxPartial: { borderColor: "#F59E0B" },
  canjeBoxFull: { borderColor: colors.success, backgroundColor: isDark ? colors.surfaceAlt : "#F0FDF4" },
  canjeHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  canjeTitle: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  canjeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  canjeLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: "600" },
  canjeQtyWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: 6,
    paddingHorizontal: 8,
    minHeight: 34,
    backgroundColor: colors.surface,
  },
  canjeQtyInput: {
    width: 50,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "700",
    color: colors.success,
    padding: 0,
  },
  canjeQtySuffix: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.success,
    marginLeft: 4,
  },
  canjeHint: { fontSize: 11, color: colors.success, fontWeight: "600" },
  canjeBreakdown: { fontSize: 11, color: colors.textMuted, fontWeight: "500" },
  canjeSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  canjeSummaryLabel: { fontSize: 12, color: colors.textSecondary, fontWeight: "600" },
  canjeSummaryVal: { fontSize: 12, color: colors.success, fontWeight: "700" },
  canjeSummaryValAmber: { fontSize: 12, color: "#F59E0B", fontWeight: "700" },
  itemTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  itemTotalLabel: { fontSize: 13, color: colors.textMuted, fontWeight: "700" },
  itemTotalVal: { fontSize: 15, color: colors.text, fontWeight: "800" },
  totalCard: {
    marginTop: 8,
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 2,
    borderColor: colors.primary,
  },
  totalLabel: { fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  totalValor: { fontSize: 24, fontWeight: "bold", color: colors.text },
  errorText: { color: colors.error, fontSize: 12, fontWeight: "600" },
  footer: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 70,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerInner: { flexDirection: "row", gap: 12, flex: 1, minHeight: 52 },
  footerInnerPC: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  btnCancelar: {
    flex: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  btnCancelarText: { fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  btnGuardar: {
    flex: 1.8,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
  },
  btnGuardarDisabled: { opacity: 0.6, backgroundColor: colors.tabInactive },
  btnGuardarText: { fontSize: 14, fontWeight: "700", color: colors.textOnPrimary },
  toast: {
    position: "absolute",
    top: 10,
    alignSelf: "center",
    backgroundColor: colors.success,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    zIndex: 9999,
    maxWidth: "90%",
  },
  toastText: { color: colors.textOnPrimary, fontSize: 14, fontWeight: "600", flexShrink: 1 },
});

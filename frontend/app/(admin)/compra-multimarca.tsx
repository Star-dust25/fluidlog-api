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
  stockVaciosDisponiblesTipo: number;
}

interface EntregaVacioItem {
  productoId: number;
  productoNombre: string;
  productoTipo: string;
  cantidad: number;
  precioUnitario: number;
  precioEnvase: number;
  canjeActivo: boolean;
  cantidadCanje: number;
  stockDisponible: number;
}

type TipoCompra = "BIDON_AGUA" | "BALON_GAS";

const TIPO_OPTIONS: Array<{ value: TipoCompra; label: string }> = [
  { value: "BIDON_AGUA", label: "Bidones de Agua" },
  { value: "BALON_GAS", label: "Balones de Gas" },
];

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
  const [preciosEntregaTexto, setPreciosEntregaTexto] = useState<
    Record<number, string>
  >({});
  const [preciosEnvaseEntregaTexto, setPreciosEnvaseEntregaTexto] = useState<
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

  const entregasPorTipo = useMemo(() => {
    const map: Record<
      string,
      {
        totalEntregado: number;
        totalCanje: number;
        detalle: {
          productoId: number;
          nombre: string;
          cantidad: number;
          cantidadCanje: number;
        }[];
      }
    > = {};

    for (const entrega of entregasVacio) {
      if (!map[entrega.productoTipo]) {
        map[entrega.productoTipo] = {
          totalEntregado: 0,
          totalCanje: 0,
          detalle: [],
        };
      }

      map[entrega.productoTipo].totalEntregado += entrega.cantidad;
      map[entrega.productoTipo].totalCanje += entrega.cantidadCanje;
      map[entrega.productoTipo].detalle.push({
        productoId: entrega.productoId,
        nombre: entrega.productoNombre,
        cantidad: entrega.cantidad,
        cantidadCanje: entrega.cantidadCanje,
      });
    }

    return map;
  }, [entregasVacio]);

  const totalEntregadoTipoSeleccionado =
    entregasPorTipo[tipoSeleccionado]?.totalEntregado ?? 0;

  const catalogoFiltrado = useMemo(() => {
    const q = queryCatalogo.trim().toLowerCase();
    if (!q || totalEntregadoTipoSeleccionado <= 0)
      return [];

    const coincidentes = catalogo.filter(
      (p) =>
        p.estado === "CARGA" &&
        p.tipo === tipoSeleccionado &&
        p.nombre.toLowerCase().includes(q) &&
        !carrito.some((item) => item.productoId === p.id),
    );

    return coincidentes.slice(0, 10);
  }, [
    catalogo,
    queryCatalogo,
    tipoSeleccionado,
    totalEntregadoTipoSeleccionado,
    carrito.length,
  ]);

  const totalCompra = useMemo(
    () =>
      entregasVacio.reduce((acc, item) => {
        const cantidadCanjeAplicada = item.canjeActivo
          ? Math.min(item.cantidadCanje, item.cantidad)
          : 0;
        const cantidadSinCanje = Math.max(
          0,
          item.cantidad - cantidadCanjeAplicada,
        );
        return (
          acc +
          item.precioUnitario * item.cantidad +
          item.precioEnvase * cantidadSinCanje
        );
      }, 0),
    [entregasVacio],
  );

  const totalEntregado = useMemo(
    () => entregasVacio.reduce((sum, e) => sum + e.cantidad, 0),
    [entregasVacio],
  );
  const totalRecibido = useMemo(
    () => carrito.reduce((sum, c) => sum + c.cantidad, 0),
    [carrito],
  );

  const puedeGuardar = useMemo(() => {
    const carritoLigado = carrito.every(
      (i) => i.productoTipo === tipoSeleccionado,
    );
    const cantidadesCoinciden = totalEntregado === totalRecibido;

    const carritoSeleccionValido =
      carrito.length > 0 && carritoLigado && cantidadesCoinciden;
    const hayEntregas = entregasVacio.some((e) => e.cantidad > 0);
    const entregasValidas = entregasVacio
      .filter((e) => e.cantidad > 0)
      .every((e) => {
        const cantidadCanjeAplicada = e.canjeActivo
          ? Math.min(e.cantidadCanje, e.cantidad)
          : 0;
        const cantidadSinCanje = Math.max(0, e.cantidad - cantidadCanjeAplicada);

        if (e.precioUnitario <= 0) return false;
        if (cantidadSinCanje > 0 && e.precioEnvase <= 0) return false;
        return true;
      });

    return (
      hayEntregas &&
      entregasValidas &&
      carritoSeleccionValido &&
      (esProveedorNuevo
        ? provNuevoNombre.trim().length > 0
        : proveedorSel !== null)
    );
  }, [
    carrito,
    entregasVacio,
    tipoSeleccionado,
    esProveedorNuevo,
    provNuevoNombre,
    proveedorSel,
  ]);

  const ajustarCanjePorTipo = useCallback(
    (items: ItemCompra[]): ItemCompra[] => {
      const restanteCanjePorTipo: Record<string, number> = {};

      return items
        .map((item) => {
          const infoTipo = entregasPorTipo[item.productoTipo];
          const cantidadEntregadaTipo = infoTipo?.totalEntregado ?? 0;
          const cantidadCanjeTipo = infoTipo?.totalCanje ?? 0;
          const productoActual = catalogo.find((p) => p.id === item.productoId);

          const precioUnitario = productoActual?.precio ?? item.precioUnitario;
          const precioEnvase = productoActual
            ? getPrecioEnvaseDefault(productoActual)
            : item.precioEnvase;
          const stockCarga = productoActual?.stockActual ?? item.stockCarga;

          return {
            ...item,
            precioUnitario,
            precioEnvase,
            stockCarga,
            stockVaciosDisponiblesTipo: cantidadCanjeTipo,
          };
        })
        .map((item) => {
          if (restanteCanjePorTipo[item.productoTipo] === undefined) {
            restanteCanjePorTipo[item.productoTipo] =
              entregasPorTipo[item.productoTipo]?.totalCanje ?? 0;
          }

          const cantidadCanje = Math.min(
            item.cantidad,
            Math.max(0, restanteCanjePorTipo[item.productoTipo]),
          );
          const cantidadSinCanje = Math.max(0, item.cantidad - cantidadCanje);

          restanteCanjePorTipo[item.productoTipo] = Math.max(
            0,
            restanteCanjePorTipo[item.productoTipo] - cantidadCanje,
          );

          return {
            ...item,
            cantidadCanje,
            cantidadSinCanje,
          };
        });
    },
    [entregasPorTipo, catalogo],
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
    setPreciosEntregaTexto({});
    setPreciosEnvaseEntregaTexto({});

    setQueryCatalogo("");
    setMostrarCatalogo(false);
    setCarrito([]);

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
        const cantidadCanje = entrega.canjeActivo
          ? Math.min(entrega.cantidad, stockDisponible)
          : 0;
        return {
          ...entrega,
          stockDisponible,
          cantidadCanje,
        };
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
    const precioUnitario = producto.precio > 0 ? producto.precio : 1;
    const precioEnvase = getPrecioEnvaseDefault(producto);
    const canjeActivo = stockDisponible > 0;

    setEntregasVacio((prev) => [
      {
        productoId: producto.id,
        productoNombre: producto.nombre,
        productoTipo: producto.tipo,
        cantidad: 1,
        precioUnitario,
        precioEnvase,
        canjeActivo,
        cantidadCanje: canjeActivo ? 1 : 0,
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
    setPreciosEntregaTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
    setPreciosEnvaseEntregaTexto((prev) => {
      const next = { ...prev };
      delete next[productoId];
      return next;
    });
  };

  const cambiarCantidadEntrega = (productoId: number, valor: string) => {
    const soloDigitos = valor.replace(/[^0-9]/g, "");
    setCantidadesEntregaTexto((prev) => ({
      ...prev,
      [productoId]: soloDigitos,
    }));

    setEntregasVacio((prev) =>
      prev.map((e) => {
        if (e.productoId !== productoId) return e;

        if (soloDigitos === "") {
          return { ...e, cantidad: 0, cantidadCanje: 0 };
        }

        const parsed = parseInt(soloDigitos, 10);
        const cantidad = Math.max(1, isNaN(parsed) ? 1 : parsed);
        const cantidadCanje = e.canjeActivo
          ? Math.min(cantidad, e.stockDisponible)
          : 0;

        return {
          ...e,
          cantidad,
          cantidadCanje,
        };
      }),
    );
  };

  const cambiarPrecioUnitarioEntrega = (productoId: number, valor: string) => {
    const cleaned = valor.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosEntregaTexto((prev) => ({ ...prev, [productoId]: cleaned }));

    setEntregasVacio((prev) =>
      prev.map((e) =>
        e.productoId === productoId
          ? { ...e, precioUnitario: parseFloat(cleaned) || 0 }
          : e,
      ),
    );
  };

  const cambiarPrecioEnvaseEntrega = (productoId: number, valor: string) => {
    const cleaned = valor.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setPreciosEnvaseEntregaTexto((prev) => ({
      ...prev,
      [productoId]: cleaned,
    }));

    setEntregasVacio((prev) =>
      prev.map((e) =>
        e.productoId === productoId
          ? { ...e, precioEnvase: parseFloat(cleaned) || 0 }
          : e,
      ),
    );
  };

  const toggleCanjeEntrega = (productoId: number) => {
    setEntregasVacio((prev) =>
      prev.map((e) => {
        if (e.productoId !== productoId) return e;
        const activar = !e.canjeActivo;
        return {
          ...e,
          canjeActivo: activar,
          cantidadCanje: activar ? Math.min(e.cantidad, e.stockDisponible) : 0,
        };
      }),
    );
  };

  const cambiarCantidadCarrito = (productoId: number, valor: string) => {
    const soloDigitos = valor.replace(/[^0-9]/g, "");
    setCarrito((prev) => {
      const totalEntregado = entregasVacio.reduce((sum, e) => sum + e.cantidad, 0);
      const otherTotal = prev.filter(c => c.productoId !== productoId).reduce((sum, c) => sum + c.cantidad, 0);

      return ajustarCanjePorTipo(prev.map((c) => {
        if (c.productoId !== productoId) return c;
        if (soloDigitos === "") return { ...c, cantidad: 0 };

        const parsed = parseInt(soloDigitos, 10);
        let newCantidad = Math.max(1, isNaN(parsed) ? 1 : parsed);

        if (otherTotal + newCantidad > totalEntregado) {
          Alert.alert("Aviso", `No puedes superar el total de ${totalEntregado} envases entregados.`);
          newCantidad = Math.max(0, totalEntregado - otherTotal);
        }

        return { ...c, cantidad: newCantidad };
      }));
    });
  };

  const aplicarCambioTipoCompra = (tipo: TipoCompra) => {
    if (tipo === tipoSeleccionado) return;

    setTipoSeleccionado(tipo);
    setEntregasVacio([]);
    setCarrito([]);
    setCantidadesEntregaTexto({});
    setPreciosEntregaTexto({});
    setPreciosEnvaseEntregaTexto({});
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
      Alert.alert(
        "Info",
        "La marca a recibir debe corresponder al tipo seleccionado arriba.",
      );
      return;
    }

    // Ya no bloqueamos por tipo único en el carrito, permitimos multimarca

    const totalEntregado = entregasVacio.reduce((sum, e) => sum + e.cantidad, 0);
    const totalCarritoActual = carrito.reduce((sum, c) => sum + c.cantidad, 0);
    const disponible = Math.max(0, totalEntregado - totalCarritoActual);

    if (disponible <= 0) {
      Alert.alert("Info", "Ya has cubierto el total de envases entregados.");
      return;
    }

    const newItem: ItemCompra = {
      productoId: producto.id,
      productoNombre: producto.nombre,
      productoTipo: producto.tipo,
      cantidad: 1,
      precioUnitario: producto.precio,
      precioEnvase: getPrecioEnvaseDefault(producto),
      cantidadCanje: 0,
      cantidadSinCanje: 1,
      stockCarga: producto.stockActual,
      stockVaciosDisponiblesTipo: 0,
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
      if (!provNuevoNombre.trim()) {
        e.proveedor = "El nombre del proveedor es obligatorio.";
      }
    } else if (!proveedorSel) {
      e.proveedor = "Selecciona un proveedor.";
    }

    const lineasEntrega = entregasVacio.filter((x) => x.cantidad > 0);

    if (lineasEntrega.length === 0) {
      e.carrito = "Agrega al menos una marca en envases vacíos entregados.";
    }

    if (
      lineasEntrega.some((x) => {
        const cantidadCanjeAplicada = x.canjeActivo
          ? Math.min(x.cantidadCanje, x.cantidad)
          : 0;
        const cantidadSinCanje = Math.max(
          0,
          x.cantidad - cantidadCanjeAplicada,
        );

        if (x.cantidad <= 0 || x.precioUnitario <= 0) return true;
        if (cantidadSinCanje > 0 && x.precioEnvase <= 0) return true;
        return false;
      })
    ) {
      e.precios =
        "En envases entregados, cantidad y precio unitario deben ser mayores a 0; el precio envase es obligatorio solo si hay unidades sin canje.";
    }

    const totalEntregado = entregasVacio.reduce((sum, ev) => sum + ev.cantidad, 0);
    const totalRecibido = carrito.reduce((sum, c) => sum + c.cantidad, 0);

    if (carrito.length === 0) {
      e.carrito = "Selecciona al menos una marca cargada a recibir.";
    } else if (totalEntregado !== totalRecibido) {
      e.carrito = `La cantidad total a recibir (${totalRecibido}) debe ser igual a la cantidad total entregada (${totalEntregado}).`;
    }

    if (!carrito.every((i) => i.productoTipo === tipoSeleccionado)) {
      e.carrito =
        "Las marcas a recibir deben corresponder al tipo de envases vacíos entregados.";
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
      const subSources: any[] = [];
      entregasVacio.filter(ev => ev.cantidad > 0).forEach(ev => {
        const canjeQty = ev.canjeActivo ? ev.cantidadCanje : 0;
        if (canjeQty > 0) {
          subSources.push({
            id: ev.productoId,
            qty: canjeQty,
            price: ev.precioUnitario,
            envase: 0,
            canje: true
          });
        }
        const noCanjeQty = ev.cantidad - canjeQty;
        if (noCanjeQty > 0) {
          subSources.push({
            id: ev.productoId,
            qty: noCanjeQty,
            price: ev.precioUnitario,
            envase: ev.precioEnvase,
            canje: false
          });
        }
      });

      const finalDetalles: any[] = [];
      let sIdx = 0;
      carrito.forEach(target => {
        let tRem = target.cantidad;
        while (tRem > 0 && sIdx < subSources.length) {
          const s = subSources[sIdx];
          const take = Math.min(tRem, s.qty);
          if (take > 0) {
            finalDetalles.push({
              productoId: target.productoId,
              productoOrigenId: s.id,
              cantidad: take,
              precioUnitario: s.price,
              precioEnvaseAplicado: s.envase,
              entregaEnvaseVacio: s.canje,
              cantidadCanje: s.canje ? take : 0
            });
            tRem -= take;
            s.qty -= take;
          }
          if (s.qty <= 0) sIdx++;
        }
      });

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
            cantidadCanje: e.canjeActivo ? e.cantidadCanje : 0,
            precioUnitario: e.precioUnitario,
            precioEnvase: e.precioEnvase
          })),
        detalles: finalDetalles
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
            color={isBlocked ? colors.tabInactive : colors.primary}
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
              <Ionicons
                name={esProveedorNuevo ? "checkbox" : "square-outline"}
                size={20}
                color={esProveedorNuevo ? colors.primary : "#9CA3AF"}
              />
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
                      color: isDark ? colors.textOnPrimary : colors.text,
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
                          Vacíos: {p.stockActual}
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
                {entregasVacio.map((e) => {
                  const cantidadCanjeAplicada = e.canjeActivo
                    ? Math.min(
                      e.cantidadCanje,
                      Math.min(e.cantidad, e.stockDisponible),
                    )
                    : 0;
                  const cantidadSinCanje = Math.max(
                    0,
                    e.cantidad - cantidadCanjeAplicada,
                  );
                  const esCanjeTotal =
                    e.cantidad > 0 && cantidadCanjeAplicada >= e.cantidad;
                  const esCanjeParcial =
                    cantidadCanjeAplicada > 0 &&
                    cantidadCanjeAplicada < e.cantidad;
                  const subtotalProd = e.precioUnitario * e.cantidad;
                  const costoEnvase = cantidadSinCanje * e.precioEnvase;
                  const totalItem = subtotalProd + costoEnvase;
                  const cardStyle = esCanjeTotal
                    ? styles.envaseCardCanjeTotal
                    : esCanjeParcial
                      ? styles.envaseCardCanjeParcial
                      : styles.envaseCard;

                  return (
                    <View
                      key={e.productoId}
                      style={[styles.carritoItem, styles.entregaItem]}
                    >
                      <View style={styles.carritoItemHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.carritoNombre} numberOfLines={2}>
                            {e.productoNombre}
                          </Text>
                          <Text style={styles.carritoStock}>
                            {e.productoTipo === "BIDON_AGUA"
                              ? "Bidón"
                              : "Balón"}{" "}
                            · Cantidad vacía: {e.stockDisponible}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={styles.eliminarBtn}
                          onPress={() => quitarEntregaVacio(e.productoId)}
                          disabled={guardando}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={18}
                            color="#EF4444"
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.qtyPriceRow}>
                        <View style={styles.precioCol}>
                          <Text style={styles.precioLabel}>Cant.</Text>
                          <View style={styles.cantidadRow}>
                            <TouchableOpacity
                              style={[
                                styles.cantidadBtn,
                                guardando && { opacity: 0.5 },
                              ]}
                              onPress={() =>
                                cambiarCantidadEntrega(
                                  e.productoId,
                                  String(Math.max(1, e.cantidad - 1)),
                                )
                              }
                              disabled={guardando}
                            >
                              <Ionicons
                                name="remove"
                                size={18}
                                color={colors.textOnPrimary}
                              />
                            </TouchableOpacity>
                            <TextInput
                              style={[styles.cantidadValor, noOutline]}
                              value={
                                cantidadesEntregaTexto[e.productoId] !==
                                  undefined
                                  ? cantidadesEntregaTexto[e.productoId]
                                  : String(e.cantidad)
                              }
                              onChangeText={(v) =>
                                cambiarCantidadEntrega(e.productoId, v)
                              }
                              onBlur={() => {
                                if (
                                  cantidadesEntregaTexto[e.productoId] === ""
                                ) {
                                  setCantidadesEntregaTexto((prev) => {
                                    const next = { ...prev };
                                    delete next[e.productoId];
                                    return next;
                                  });
                                  setEntregasVacio((prev) =>
                                    prev.map((item) =>
                                      item.productoId === e.productoId
                                        ? {
                                          ...item,
                                          cantidad: 1,
                                          cantidadCanje: item.canjeActivo
                                            ? Math.min(
                                              1,
                                              item.stockDisponible,
                                            )
                                            : 0,
                                        }
                                        : item,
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
                                guardando && { opacity: 0.5 },
                              ]}
                              onPress={() =>
                                cambiarCantidadEntrega(
                                  e.productoId,
                                  String(e.cantidad + 1),
                                )
                              }
                              disabled={guardando}
                            >
                              <Ionicons name="add" size={18} color={colors.textOnPrimary} />
                            </TouchableOpacity>
                          </View>
                        </View>

                        <View style={styles.precioCol}>
                          <Text style={styles.precioLabel}>C. Unit.</Text>
                          <View style={styles.precioWrapper}>
                            <Text style={styles.precioPrefix}>S/</Text>
                            <TextInput
                              style={[styles.precioInput, noOutline]}
                              value={
                                preciosEntregaTexto[e.productoId] !== undefined
                                  ? preciosEntregaTexto[e.productoId]
                                  : e.precioUnitario > 0
                                    ? String(e.precioUnitario)
                                    : ""
                              }
                              onChangeText={(v) =>
                                cambiarPrecioUnitarioEntrega(e.productoId, v)
                              }
                              keyboardType="decimal-pad"
                              placeholder="0.00"
                              placeholderTextColor="#9CA3AF"
                              editable={!guardando}
                            />
                          </View>
                        </View>

                        <View style={styles.subtotalBox}>
                          <Text style={styles.subtotalLabel}>
                            Subtotal prod.
                          </Text>
                          <Text style={styles.subtotalValor}>
                            S/ {subtotalProd.toFixed(2)}
                          </Text>
                        </View>
                      </View>

                      <View style={cardStyle}>
                        <View style={styles.envaseCardHeader}>
                          <View style={styles.envaseCardTitleRow}>
                            <Text
                              style={[
                                styles.envaseCardTitle,
                                esCanjeTotal && styles.envaseCardTitleCanje,
                                esCanjeParcial && styles.envaseCardTitleParcial,
                              ]}
                            >
                              Depósito de envase
                            </Text>
                          </View>
                          {esCanjeTotal && (
                            <View style={styles.canjeBadge}>
                              <Ionicons
                                name="checkmark-circle"
                                size={12}
                                color="#166534"
                              />
                              <Text style={styles.canjeBadgeText}>
                                Canje total
                              </Text>
                            </View>
                          )}
                          {esCanjeParcial && (
                            <View style={styles.canjeBadgeParcial}>
                              <Ionicons
                                name="alert-circle"
                                size={12}
                                color="#92400E"
                              />
                              <Text style={styles.canjeBadgeParcialText}>
                                Parcial
                              </Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.envaseCardPrecioRow}>
                          <Text
                            style={[
                              styles.envaseCardLabel,
                              esCanjeTotal && styles.envaseCardLabelCanje,
                              esCanjeParcial && styles.envaseCardTitleParcial,
                            ]}
                          >
                            Precio por envase:
                          </Text>
                          {esCanjeTotal ? (
                            <Text style={styles.envasePrecioTachado}>
                              S/{" "}
                              {e.precioEnvase > 0
                                ? e.precioEnvase.toFixed(2)
                                : "0.00"}
                            </Text>
                          ) : (
                            <View style={styles.envaseInputWrapper}>
                              <Text style={styles.envasePrefix}>S/</Text>
                              <TextInput
                                style={[
                                  styles.envaseInput,
                                  noOutline,
                                  !(e.precioEnvase > 0) &&
                                  styles.envaseInputError,
                                ]}
                                value={
                                  preciosEnvaseEntregaTexto[e.productoId] !==
                                    undefined
                                    ? preciosEnvaseEntregaTexto[e.productoId]
                                    : e.precioEnvase > 0
                                      ? String(e.precioEnvase)
                                      : ""
                                }
                                onChangeText={(v) =>
                                  cambiarPrecioEnvaseEntrega(e.productoId, v)
                                }
                                keyboardType="decimal-pad"
                                placeholder="0.00"
                                placeholderTextColor="#EF4444"
                                editable={!guardando}
                              />
                            </View>
                          )}
                        </View>

                        {!(e.precioEnvase > 0) && !esCanjeTotal && (
                          <Text style={styles.envasePrecioAviso}>
                            ⚠ Ingresa el precio del envase para continuar
                          </Text>
                        )}

                        {esCanjeParcial && (
                          <>
                            <View style={styles.envaseCardPrecioRow}>
                              <Text style={styles.parcialLineLabel}>
                                Canje: {cantidadCanjeAplicada} u.
                              </Text>
                              <Text style={styles.parcialLineValCanje}>
                                S/ 0.00
                              </Text>
                            </View>
                            <View style={styles.envaseCardPrecioRow}>
                              <Text style={styles.parcialLineLabel}>
                                Sin canje: {cantidadSinCanje} u.
                              </Text>
                              <Text style={styles.parcialLineValAmber}>
                                S/ {costoEnvase.toFixed(2)}
                              </Text>
                            </View>
                            <Text style={styles.parcialAviso}>
                              Solo tienes {e.stockDisponible} envases vacíos
                              disponibles para esta marca
                            </Text>
                          </>
                        )}

                        <View style={styles.envaseCardToggleRow}>
                          <View style={styles.envaseCardToggleLabel}>
                            <Ionicons
                              name="swap-horizontal-outline"
                              size={14}
                              color={isDark ? colors.textOnPrimary : colors.primary}
                            />
                            <Text style={styles.envaseCardToggleText}>
                              Entrega envase vacío (canje)
                            </Text>
                          </View>
                          <Switch
                            value={
                              e.stockDisponible === 0 ? false : e.canjeActivo
                            }
                            onValueChange={() => {
                              if (!guardando && e.stockDisponible > 0)
                                toggleCanjeEntrega(e.productoId);
                            }}
                            trackColor={{ false: "#E5E7EB", true: "#86EFAC" }}
                            thumbColor={
                              e.canjeActivo && e.stockDisponible > 0
                                ? "#166534"
                                : "#9CA3AF"
                            }
                            ios_backgroundColor="#E5E7EB"
                            disabled={guardando || e.stockDisponible === 0}
                          />
                        </View>

                        {e.stockDisponible === 0 && (
                          <Text
                            style={{
                              fontSize: 12,
                              color: "#9CA3AF",
                              marginTop: 4,
                            }}
                          >
                            Sin vacíos disponibles para canje
                          </Text>
                        )}
                      </View>

                      <View style={styles.priceSummary}>
                        <View style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabel}>
                            Producto × {e.cantidad}
                          </Text>
                          <Text style={styles.priceSummaryValue}>
                            S/ {subtotalProd.toFixed(2)}
                          </Text>
                        </View>
                        {e.canjeActivo && cantidadCanjeAplicada > 0 && (
                          <View style={styles.priceSummaryRow}>
                            <Text style={styles.priceSummaryLabelCanje}>
                              Depósito canjeado × {cantidadCanjeAplicada}
                            </Text>
                            <Text style={styles.priceSummaryValueCanje}>
                              S/ 0.00
                            </Text>
                          </View>
                        )}
                        {cantidadSinCanje > 0 && e.precioEnvase > 0 && (
                          <View style={styles.priceSummaryRow}>
                            <Text style={styles.priceSummaryLabelAmber}>
                              + Depósito × {cantidadSinCanje}
                            </Text>
                            <Text style={styles.priceSummaryValueAmber}>
                              S/ {costoEnvase.toFixed(2)}
                            </Text>
                          </View>
                        )}
                        <View style={styles.priceSummaryDivider} />
                        <View style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryTotal}>
                            Total ítem
                          </Text>
                          <Text style={styles.priceSummaryTotalVal}>
                            S/ {totalItem.toFixed(2)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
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
              Selecciona las marcas a recibir. La cantidad total debe coincidir
              con los envases entregados.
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
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <Text style={styles.sectionTitle}>Carrito Multimarca</Text>
                <Text style={{
                  fontSize: 14,
                  fontWeight: "800",
                  color: totalRecibido === totalEntregado ? colors.success : colors.error
                }}>
                  Cant. {totalRecibido}/{totalEntregado}
                </Text>
              </View>
              {(() => {
                const resumenEntregas = entregasVacio
                  .filter((e) => e.cantidad > 0)
                  .map((e) => {
                    const cantidadCanjeAplicada = e.canjeActivo
                      ? Math.min(
                        e.cantidadCanje,
                        Math.min(e.cantidad, e.stockDisponible),
                      )
                      : 0;
                    const cantidadSinCanje = Math.max(
                      0,
                      e.cantidad - cantidadCanjeAplicada,
                    );
                    const subtotalProducto = e.precioUnitario * e.cantidad;
                    const subtotalDeposito = cantidadSinCanje * e.precioEnvase;

                    return {
                      ...e,
                      cantidadCanjeAplicada,
                      cantidadSinCanje,
                      subtotalProducto,
                      subtotalDeposito,
                    };
                  });

                const subtotalProductos = resumenEntregas.reduce(
                  (acc, r) => acc + r.subtotalProducto,
                  0,
                );
                const costoEnvaseTotal = resumenEntregas.reduce(
                  (acc, r) => acc + r.subtotalDeposito,
                  0,
                );
                const totalGeneral = subtotalProductos + costoEnvaseTotal;
                const resumenCanje = resumenEntregas.filter(
                  (r) => r.cantidadCanjeAplicada > 0,
                );
                const resumenSinCanje = resumenEntregas.filter(
                  (r) => r.cantidadSinCanje > 0,
                );

                return (
                  <>
                    {carrito.map((item, idx) => (
                      <View
                        key={item.productoId}
                        style={[
                          styles.carritoItem,
                          idx === 0 && { borderTopWidth: 0 },
                        ]}
                      >
                        <View style={styles.itemHeaderRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.carritoNombre}>
                              {item.productoNombre}
                            </Text>
                            <View style={[styles.cantidadRow, { marginTop: 8, width: 160 }]}>
                              <TouchableOpacity
                                style={[styles.cantidadBtn, isBlocked && { opacity: 0.5 }]}
                                onPress={() => cambiarCantidadCarrito(item.productoId, String(item.cantidad - 1))}
                                disabled={isBlocked}
                              >
                                <Ionicons name="remove" size={18} color={colors.textOnPrimary} />
                              </TouchableOpacity>
                              <TextInput
                                style={[styles.cantidadValor, noOutline]}
                                value={String(item.cantidad)}
                                onChangeText={(v) => cambiarCantidadCarrito(item.productoId, v)}
                                keyboardType="number-pad"
                                editable={!isBlocked}
                              />
                              <TouchableOpacity
                                style={[styles.cantidadBtn, isBlocked && { opacity: 0.5 }]}
                                onPress={() => cambiarCantidadCarrito(item.productoId, String(item.cantidad + 1))}
                                disabled={isBlocked}
                              >
                                <Ionicons name="add" size={18} color={colors.textOnPrimary} />
                              </TouchableOpacity>
                            </View>
                          </View>

                          <TouchableOpacity
                            style={styles.eliminarBtn}
                            onPress={() => quitarDelCarrito(item.productoId)}
                            disabled={isBlocked}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={20}
                              color="#EF4444"
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}

                    <View style={{ marginTop: 20, paddingTop: 15, borderTopWidth: 1, borderTopColor: colors.divider }}>
                      <Text style={styles.priceSummarySectionTitle}>Entregados</Text>
                      {resumenEntregas.map((r) => (
                        <View key={`prod-${r.productoId}`} style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabel}>
                            {`${limpiarNombre(r.productoNombre)} (S/ ${r.precioUnitario.toFixed(2)}) x ${r.cantidad}`}
                          </Text>
                          <Text style={styles.priceSummaryValue}>
                            S/ {r.subtotalProducto.toFixed(2)}
                          </Text>
                        </View>
                      ))}

                      {resumenCanje.length > 0 && (
                        <Text style={styles.priceSummarySectionTitle}>Envase (canje)</Text>
                      )}
                      {resumenCanje.map((r) => (
                        <View key={`canje-${r.productoId}`} style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabelCanje}>
                            {`${limpiarNombre(r.productoNombre)} envase canjeado x ${r.cantidadCanjeAplicada}`}
                          </Text>
                          <Text style={styles.priceSummaryValueCanje}>S/ 0.00</Text>
                        </View>
                      ))}

                      {resumenSinCanje.length > 0 && (
                        <Text style={styles.priceSummarySectionTitle}>Envase (sin canje)</Text>
                      )}
                      {resumenSinCanje.map((r) => (
                        <View key={`sin-canje-${r.productoId}`} style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabelAmber}>
                            {`${limpiarNombre(r.productoNombre)} envase (S/ ${r.precioEnvase.toFixed(2)}) x ${r.cantidadSinCanje}`}
                          </Text>
                          <Text style={styles.priceSummaryValueAmber}>
                            S/ {r.subtotalDeposito.toFixed(2)}
                          </Text>
                        </View>
                      ))}

                      <Text style={styles.priceSummarySectionTitle}>Por recibir</Text>
                      {carrito.map((c) => (
                        <View key={`recibir-${c.productoId}`} style={styles.priceSummaryRow}>
                          <Text style={styles.priceSummaryLabel}>{c.productoNombre} x {c.cantidad}</Text>
                        </View>
                      ))}

                      <View style={styles.priceSummaryDivider} />
                      <View style={styles.priceSummaryRow}>
                        <Text style={styles.priceSummaryTotal}>Total General</Text>
                        <Text style={styles.priceSummaryTotalVal}>S/ {totalGeneral.toFixed(2)}</Text>
                      </View>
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
                  S/ {totalCompra.toFixed(2)}
                </Text>
              </View>
            </View>
          )}
          <View style={{ height: 120 }} />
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
          <Ionicons name="checkmark-circle" size={24} color={colors.textOnPrimary} />
          <Text style={styles.toastText}>
            Compra multimarca registrada correctamente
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
    borderWidth: 1,
    borderColor: colors.borderStrong,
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
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: 14,
    gap: 10,
  },
  carritoItemHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  carritoStock: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: "500",
  },
  itemHeaderRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  carritoNombre: { fontSize: 15, fontWeight: "700", color: colors.text },
  carritoSubText: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  eliminarBtn: { padding: 6 },
  qtyPriceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    flexWrap: "wrap",
    gap: 10,
  },
  precioCol: { flexDirection: "column", alignItems: "flex-start", gap: 3 },
  precioLabel: {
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
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
  },
  cantidadValor: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    width: 80,
    textAlign: "center",
    paddingHorizontal: 2,
  },
  precioWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 40,
    width: 110,
    backgroundColor: colors.surface,
    gap: 4,
    overflow: "hidden",
  },
  precioPrefix: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  precioInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    padding: 0,
    textAlign: "right",
  },
  subtotalBox: { flex: 1, minWidth: 110, alignItems: "flex-end" },
  subtotalLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  subtotalValor: { fontSize: 16, fontWeight: "700", color: colors.primary },

  envaseCard: {
    borderWidth: 1.5,
    borderColor: colors.warning,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#FFFBEB",
    padding: 10,
    gap: 8,
  },
  envaseCardCanjeTotal: {
    borderWidth: 1.5,
    borderColor: colors.success,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#F0FDF4",
    padding: 10,
    gap: 8,
  },
  envaseCardCanjeParcial: {
    borderWidth: 1.5,
    borderColor: colors.warning,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#FFFBEB",
    padding: 10,
    gap: 8,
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
  envaseCardTitleParcial: { color: colors.warning },
  canjeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: isDark ? colors.surface : "#DCFCE7",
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
  canjeBadgeParcialText: { fontSize: 11, fontWeight: "700", color: colors.warning },
  envaseCardPrecioRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  envaseCardLabel: { fontSize: 13, color: colors.warning, fontWeight: "500" },
  envaseCardLabelCanje: { color: colors.success },
  envasePrecioTachado: {
    fontSize: 14,
    color: colors.textMuted,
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
  envasePrecioAviso: {
    fontSize: 11,
    color: colors.error,
    fontWeight: "600",
    marginTop: 3,
    marginLeft: 2,
  },
  envaseInputError: { borderColor: colors.error, color: colors.error },
  parcialLineLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: "500" },
  parcialLineValCanje: { fontSize: 13, fontWeight: "700", color: colors.success },
  parcialLineValAmber: { fontSize: 13, fontWeight: "700", color: colors.warning },
  parcialAviso: {
    fontSize: 11,
    color: colors.warning,
    fontWeight: "600",
    marginTop: 2,
  },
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
  priceSummary: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    padding: 10,
    gap: 5,
  },
  priceSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
  priceSummaryLabel: { fontSize: 12, color: colors.textMuted },
  priceSummaryValue: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  priceSummaryLabelAmber: { fontSize: 12, color: colors.warning, fontWeight: "500" },
  priceSummaryValueAmber: { fontSize: 12, fontWeight: "700", color: colors.warning },
  priceSummaryLabelCanje: { fontSize: 12, color: colors.success, fontWeight: "500" },
  priceSummaryValueCanje: { fontSize: 12, fontWeight: "700", color: colors.success },
  priceSummaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  priceSummaryTotal: { fontSize: 13, fontWeight: "700", color: colors.text },
  priceSummaryTotalVal: { fontSize: 15, fontWeight: "800", color: colors.text },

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
    borderColor: colors.warning,
    borderRadius: 10,
    backgroundColor: isDark ? colors.surfaceAlt : "#FFFBEB",
    padding: 10,
    gap: 7,
  },
  canjeBoxPartial: { borderColor: colors.warning },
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
  canjeSummaryValAmber: { fontSize: 12, color: colors.warning, fontWeight: "700" },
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
    top: 0,
    alignSelf: "center",
    backgroundColor: colors.success,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    zIndex: 9999,
  },
  toastText: { color: colors.textOnPrimary, fontSize: 15, fontWeight: "600" },
});

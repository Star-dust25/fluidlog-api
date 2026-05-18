package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.egreso.DetalleEgresoRequest;
import com.gaswater.gaswater.dto.egreso.DetalleEgresoResponse;
import com.gaswater.gaswater.dto.egreso.EgresoRequest;
import com.gaswater.gaswater.dto.egreso.EgresoResponse;
import com.gaswater.gaswater.dto.egreso.EntregaVacioRequest;
import com.gaswater.gaswater.entity.*;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoEgreso;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.EmpleadoRepository;
import com.gaswater.gaswater.repository.EgresoRepository;
import com.gaswater.gaswater.repository.ProductoRepository;
import com.gaswater.gaswater.repository.ProveedorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class EgresoService {

        private final EgresoRepository egresoRepository;
        private final ProductoRepository productoRepository;
        private final ProductoService productoService;
        private final ProveedorRepository proveedorRepository;
        private final EmpleadoRepository empleadoRepository;

        @Transactional
        public EgresoResponse crear(EgresoRequest request) {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) authentication.getPrincipal();

                LocalDateTime fecha = request.getFechaEgreso() != null
                                ? request.getFechaEgreso()
                                : LocalDateTime.now(ZoneId.of("America/Lima"));

                Egreso egreso = switch (request.getTipo()) {
                        case COMPRA_PRODUCTOS -> construirCompraProductos(request, usuario, fecha);
                        case SUELDO_EMPLEADO -> construirSueldoEmpleado(request, usuario, fecha);
                };

                return mapToResponse(egresoRepository.save(egreso));
        }

        private Egreso construirCompraProductos(EgresoRequest request, Usuario usuario, LocalDateTime fecha) {
                if (request.getProveedorId() == null) {
                        throw new IllegalArgumentException(
                                        "Debe indicar el proveedor para una compra de productos (proveedorId requerido)");
                }

                if (request.getDetalles() == null || request.getDetalles().isEmpty()) {
                        throw new IllegalArgumentException(
                                        "Debe indicar los productos comprados al proveedor (detalles requeridos)");
                }

                Proveedor proveedor = proveedorRepository
                                .findByIdAndEmpresaId(request.getProveedorId(), usuario.getEmpresa().getId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Proveedor no encontrado con id: " + request.getProveedorId()));

                Egreso egreso = Egreso.builder()
                                .empresa(usuario.getEmpresa())
                                .tipo(request.getTipo())
                                .fechaEgreso(fecha)
                                .usuarioRegistro(usuario)
                                .proveedor(proveedor)
                                .descripcion(request.getDescripcion() != null ? request.getDescripcion().trim() : "")
                                .monto(BigDecimal.ZERO)
                                .detalles(new ArrayList<>())
                                .build();

                BigDecimal montoTotal = BigDecimal.ZERO;
                boolean usaEntregasSeleccionadas = request.getEntregasVacio() != null
                                && !request.getEntregasVacio().isEmpty();

                Map<TipoProducto, Integer> creditosCanje = new HashMap<>();
                List<Producto> vaciosEntregados = new ArrayList<>();

                // 1. Procesar Entregas (Vacios que salen fisicamente de nuestro almacen hacia
                // el camion)
                if (usaEntregasSeleccionadas) {
                        for (EntregaVacioRequest entrega : request.getEntregasVacio()) {
                                int cantidadEntregada = entrega.getCantidad() != null ? entrega.getCantidad() : 0;
                                if (cantidadEntregada <= 0)
                                        continue;

                                Producto productoVacio = productoRepository
                                                .findByIdAndEmpresaId(entrega.getProductoId(),
                                                                usuario.getEmpresa().getId())
                                                .orElseThrow(() -> new IllegalArgumentException(
                                                                "Producto vacio no encontrado con id: "
                                                                                + entrega.getProductoId()));

                                if (productoVacio.getEstado() != EstadoProducto.VACIO) {
                                        throw new IllegalArgumentException(
                                                        "El producto seleccionado para entrega no es VACIO: "
                                                                        + productoVacio.getNombre());
                                }

                                // Descontar el stock fisico del almacen directamente
                                productoService.actualizarStock(productoVacio.getId(), -cantidadEntregada);

                                // Acumulamos estos "vacios" como una bolsa de creditos globales (moneda de
                                // cambio) para este tipo de producto
                                creditosCanje.merge(productoVacio.getTipo(), cantidadEntregada, Integer::sum);
                                log.info("Entrega fisica de vacios: -{} de '{}'. Creditos acumulados para tipo {}: {}",
                                                cantidadEntregada, productoVacio.getNombre(), productoVacio.getTipo(),
                                                creditosCanje.get(productoVacio.getTipo()));

                                for (int i = 0; i < cantidadEntregada; i++) {
                                        vaciosEntregados.add(productoVacio);
                                }
                        }
                }

                List<Producto> vaciosDisponibles = new ArrayList<>(vaciosEntregados);

                // 2. Procesar Recepciones (Llenos que entran a nuestro almacen desde el camion)
                for (DetalleEgresoRequest detalleReq : request.getDetalles()) {
                        Producto productoCarga = productoRepository
                                        .findByIdAndEmpresaId(detalleReq.getProductoId(), usuario.getEmpresa().getId())
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleReq.getProductoId()));

                        if (productoCarga.getEstado() != EstadoProducto.CARGA) {
                                throw new IllegalArgumentException(
                                                "Solo se pueden registrar productos CARGA en compra. Producto inválido: "
                                                                + productoCarga.getNombre());
                        }

                        TipoProducto tipoProducto = productoCarga.getTipo();
                        int cantidadSolicitada = detalleReq.getCantidad() != null ? detalleReq.getCantidad() : 0;
                        if (cantidadSolicitada <= 0)
                                continue;

                        // Aumento del stock de llenos que ingresan fisicamente
                        productoService.actualizarStock(productoCarga.getId(), cantidadSolicitada);

                        // Lógica Financiera y de Canje
                        boolean canjeActivo = Boolean.TRUE.equals(detalleReq.getEntregaEnvaseVacio());
                        int cantidadCanjeRequerida = canjeActivo && detalleReq.getCantidadCanje() != null
                                        ? detalleReq.getCantidadCanje()
                                        : (canjeActivo ? cantidadSolicitada : 0);

                        int creditosDisponibles = creditosCanje.getOrDefault(tipoProducto, 0);
                        int canjeAplicado = 0;

                        if (canjeActivo) {
                                // Aplicar canje limitandolo a los creditos disponibles reales (vacios
                                // entregados previamente)
                                canjeAplicado = Math.min(cantidadCanjeRequerida,
                                                Math.min(cantidadSolicitada, creditosDisponibles));
                                creditosCanje.put(tipoProducto, creditosDisponibles - canjeAplicado);

                                if (cantidadCanjeRequerida > canjeAplicado) {
                                        log.warn("No hay suficientes vacios entregados para cubrir todo el canje solicitado en {}. Se aplico: {}",
                                                        productoCarga.getNombre(), canjeAplicado);
                                }
                        }

                        int cantSinCanje = Math.max(0, cantidadSolicitada - canjeAplicado);

                        BigDecimal precioGas = detalleReq.getPrecioUnitario() != null ? detalleReq.getPrecioUnitario()
                                        : BigDecimal.ZERO;
                        BigDecimal precioEnvase = detalleReq.getPrecioEnvaseAplicado() != null
                                        ? detalleReq.getPrecioEnvaseAplicado()
                                        : BigDecimal.ZERO;

                        // Distribuimos los canjes en detalles reales usando los vacios entregados de
                        // este tipo
                        int canjesPorAsignar = canjeAplicado;

                        while (canjesPorAsignar > 0) {
                                Producto vacioElegido = null;
                                for (int i = 0; i < vaciosDisponibles.size(); i++) {
                                        Producto v = vaciosDisponibles.get(i);
                                        if (v.getTipo() == tipoProducto) {
                                                vacioElegido = vaciosDisponibles.remove(i);
                                                break;
                                        }
                                }

                                if (vacioElegido == null) {
                                        break;
                                }

                                int qtyAsignada = 1;
                                for (int i = 0; i < vaciosDisponibles.size() && qtyAsignada < canjesPorAsignar;) {
                                        Producto v = vaciosDisponibles.get(i);
                                        if (v.getId().equals(vacioElegido.getId())) {
                                                vaciosDisponibles.remove(i);
                                                qtyAsignada++;
                                        } else {
                                                i++;
                                        }
                                }

                                BigDecimal subtotalCanje = precioGas.multiply(BigDecimal.valueOf(qtyAsignada));
                                montoTotal = montoTotal.add(subtotalCanje);

                                DetalleEgreso detalle = DetalleEgreso.builder()
                                                .empresa(usuario.getEmpresa())
                                                .producto(productoCarga)
                                                .productoOrigen(vacioElegido)
                                                .cantidad(qtyAsignada)
                                                .precioUnitario(precioGas)
                                                .precioEnvaseAplicado(precioEnvase)
                                                .entregaEnvaseVacio(true)
                                                .cantidadCanje(qtyAsignada)
                                                .subtotal(subtotalCanje)
                                                .build();
                                egreso.addDetalle(detalle);

                                canjesPorAsignar -= qtyAsignada;
                        }

                        // Si quedan canjes por asignar que no tenían vacío físico correspondiente en
                        // vaciosDisponibles
                        if (canjesPorAsignar > 0) {
                                BigDecimal subtotalCanje = precioGas.multiply(BigDecimal.valueOf(canjesPorAsignar));
                                montoTotal = montoTotal.add(subtotalCanje);
                                DetalleEgreso detalle = DetalleEgreso.builder()
                                                .empresa(usuario.getEmpresa())
                                                .producto(productoCarga)
                                                .productoOrigen(null)
                                                .cantidad(canjesPorAsignar)
                                                .precioUnitario(precioGas)
                                                .precioEnvaseAplicado(precioEnvase)
                                                .entregaEnvaseVacio(true)
                                                .cantidadCanje(canjesPorAsignar)
                                                .subtotal(subtotalCanje)
                                                .build();
                                egreso.addDetalle(detalle);
                        }

                        // Y finalmente creamos el detalle sin canje si existe
                        if (cantSinCanje > 0) {
                                BigDecimal subtotalSinCanje = (precioGas.add(precioEnvase))
                                                .multiply(BigDecimal.valueOf(cantSinCanje));
                                montoTotal = montoTotal.add(subtotalSinCanje);

                                DetalleEgreso detalle = DetalleEgreso.builder()
                                                .empresa(usuario.getEmpresa())
                                                .producto(productoCarga)
                                                .productoOrigen(null)
                                                .cantidad(cantSinCanje)
                                                .precioUnitario(precioGas)
                                                .precioEnvaseAplicado(precioEnvase)
                                                .entregaEnvaseVacio(false)
                                                .cantidadCanje(0)
                                                .subtotal(subtotalSinCanje)
                                                .build();
                                egreso.addDetalle(detalle);
                        }
                }

                egreso.setMonto(montoTotal);
                return egreso;
        }

        private Egreso construirSueldoEmpleado(EgresoRequest request, Usuario usuario, LocalDateTime fecha) {
                validarMontoManual(request.getMonto());

                if (request.getEmpleadoId() == null) {
                        throw new IllegalArgumentException(
                                        "Debe indicar el empleado para un pago de sueldo (empleadoId requerido)");
                }

                Empleado empleado = empleadoRepository
                                .findByIdAndEmpresaId(request.getEmpleadoId(), usuario.getEmpresa().getId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Empleado no encontrado con id: " + request.getEmpleadoId()));

                String descripcion = (request.getDescripcion() != null && !request.getDescripcion().isBlank())
                                ? request.getDescripcion().trim()
                                : "Pago de sueldo a " + empleado.getNombreCompleto()
                                                .replaceAll("(?i)\\b(na|null|-)\\b", "").replaceAll("\\s+", " ").trim();

                return Egreso.builder()
                                .empresa(usuario.getEmpresa())
                                .tipo(request.getTipo())
                                .fechaEgreso(fecha)
                                .usuarioRegistro(usuario)
                                .empleado(empleado)
                                .monto(request.getMonto())
                                .descripcion(descripcion)
                                .detalles(new ArrayList<>())
                                .build();
        }

        private void validarMontoManual(BigDecimal monto) {
                if (monto == null || monto.compareTo(BigDecimal.ZERO) <= 0) {
                        throw new IllegalArgumentException("El monto debe ser mayor que 0");
                }
        }

        @Transactional(readOnly = true)
        public EgresoResponse obtenerPorId(Long id) {
                Egreso egreso = egresoRepository.findByIdWithDetails(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException("Egreso no encontrado con id: " + id));
                return mapToResponse(egreso);
        }

        @Transactional(readOnly = true)
        public List<EgresoResponse> obtenerTodos() {
                return egresoRepository.findAllWithDetails(getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<EgresoResponse> obtenerPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                return egresoRepository.findByFechaEgresoBetween(inicio, fin, getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<EgresoResponse> obtenerPorTipo(TipoEgreso tipo) {
                return egresoRepository.findByTipo(tipo, getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = egresoRepository.getTotalEgresosPorPeriodo(inicio, fin, getEmpresaId());
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorTipoYPeriodo(TipoEgreso tipo, LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = egresoRepository.getTotalEgresosByTipoYPeriodo(tipo, inicio, fin, getEmpresaId());
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional
        public void eliminar(Long id) {
                if (!egresoRepository.findByIdWithDetails(id, getEmpresaId()).isPresent()) {
                        throw new IllegalArgumentException("Egreso no encontrado con id: " + id);
                }
                egresoRepository.deleteById(id);
        }

        private Long getEmpresaId() {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                return ((Usuario) authentication.getPrincipal()).getEmpresa().getId();
        }

        private EgresoResponse mapToResponse(Egreso egreso) {
                List<DetalleEgresoResponse> detallesResponse = egreso.getDetalles().stream()
                                .map(d -> DetalleEgresoResponse.builder()
                                                .id(d.getId())
                                                .productoId(d.getProducto().getId())
                                                .productoNombre(d.getProducto().getNombre())
                                                .productoOrigenId(d.getProductoOrigen() != null
                                                                ? d.getProductoOrigen().getId()
                                                                : null)
                                                .productoOrigenNombre(d.getProductoOrigen() != null
                                                                ? d.getProductoOrigen().getNombre()
                                                                : null)
                                                .productoOrigenTipo(d.getProductoOrigen() != null
                                                                ? d.getProductoOrigen().getTipo().name()
                                                                : null)
                                                .productoOrigenEstado(d.getProductoOrigen() != null
                                                                ? d.getProductoOrigen().getEstado().name()
                                                                : null)
                                                .productoTipo(d.getProducto().getTipo().name())
                                                .productoEstado(d.getProducto().getEstado().name())
                                                .cantidad(d.getCantidad())
                                                .precioUnitario(d.getPrecioUnitario())
                                                .precioEnvaseAplicado(d.getPrecioEnvaseAplicado())
                                                .entregaEnvaseVacio(d.getEntregaEnvaseVacio())
                                                .cantidadCanje(d.getCantidadCanje())
                                                .subtotal(d.getSubtotal())
                                                .build())
                                .toList();

                EgresoResponse.EgresoResponseBuilder rb = EgresoResponse.builder()
                                .id(egreso.getId())
                                .fechaEgreso(egreso.getFechaEgreso())
                                .descripcion(egreso.getDescripcion())
                                .monto(egreso.getMonto())
                                .tipo(egreso.getTipo())
                                .usuarioRegistroId(egreso.getUsuarioRegistro().getId())
                                .usuarioRegistroNombre(egreso.getUsuarioRegistro().getPersona().getNombreCompleto())
                                .detalles(detallesResponse);

                if (egreso.getProveedor() != null) {
                        rb.proveedorId(egreso.getProveedor().getId())
                                        .proveedorNombre(egreso.getProveedor().getNombre());
                }

                if (egreso.getEmpleado() != null) {
                        rb.empleadoId(egreso.getEmpleado().getId())
                                        .empleadoNombre(egreso.getEmpleado().getNombreCompleto());
                }

                return rb.build();
        }
}
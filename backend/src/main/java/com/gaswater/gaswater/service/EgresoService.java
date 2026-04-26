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

        private static class EntregaVacioDisponible {
                private final Long productoId;
                private final String nombre;
                private int restante;

                private EntregaVacioDisponible(Long productoId, String nombre, int restante) {
                        this.productoId = productoId;
                        this.nombre = nombre;
                        this.restante = restante;
                }
        }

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

                Proveedor proveedor = proveedorRepository.findById(request.getProveedorId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Proveedor no encontrado con id: " + request.getProveedorId()));

                Egreso egreso = Egreso.builder()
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
                TipoProducto tipoUnicoEntregasSeleccionadas = usaEntregasSeleccionadas
                                ? obtenerTipoUnicoEntregas(request.getEntregasVacio())
                                : null;
                Map<TipoProducto, Integer> stockVacioDisponiblePorTipo = usaEntregasSeleccionadas
                                ? construirDisponibilidadCanjeDesdeEntregas(request.getEntregasVacio())
                                : new HashMap<>();
                Map<TipoProducto, List<EntregaVacioDisponible>> entregasDisponiblesPorTipo = usaEntregasSeleccionadas
                                ? construirEntregasDisponiblesPorTipo(request.getEntregasVacio())
                                : new HashMap<>();

                for (DetalleEgresoRequest detalleReq : request.getDetalles()) {
                        Producto productoCarga = productoRepository.findById(detalleReq.getProductoId())
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleReq.getProductoId()));

                        Producto productoOrigen = null;
                        if (detalleReq.getProductoOrigenId() != null) {
                                productoOrigen = productoRepository.findById(detalleReq.getProductoOrigenId())
                                                .orElseThrow(() -> new IllegalArgumentException(
                                                                "Producto origen no encontrado con id: "
                                                                                + detalleReq.getProductoOrigenId()));

                                if (productoOrigen.getEstado() != EstadoProducto.VACIO) {
                                        throw new IllegalArgumentException(
                                                        "El producto origen debe ser VACIO. Producto inválido: "
                                                                        + productoOrigen.getNombre());
                                }
                        }

                        if (productoCarga.getEstado() != EstadoProducto.CARGA) {
                                throw new IllegalArgumentException(
                                                "Solo se pueden registrar productos CARGA en compra. Producto inválido: "
                                                                + productoCarga.getNombre());
                        }

                        TipoProducto tipoProducto = productoCarga.getTipo();
                        if (tipoUnicoEntregasSeleccionadas != null && tipoProducto != tipoUnicoEntregasSeleccionadas) {
                                throw new IllegalArgumentException(
                                                "Compra multimarca inválida: solo se permite un tipo por operación. "
                                                                + "Tipo esperado: " + tipoUnicoEntregasSeleccionadas
                                                                + ", producto recibido: " + tipoProducto);
                        }

                        if (productoOrigen != null && productoOrigen.getTipo() != tipoProducto) {
                                throw new IllegalArgumentException(
                                                "El producto origen no corresponde al tipo del producto recibido.");
                        }

                        if (usaEntregasSeleccionadas && productoOrigen != null) {
                                boolean origenDeclarado = request.getEntregasVacio().stream()
                                                .anyMatch(entrega -> entrega.getProductoId() != null
                                                                && entrega.getProductoId()
                                                                                .equals(detalleReq
                                                                                                .getProductoOrigenId()));
                                if (!origenDeclarado) {
                                        throw new IllegalArgumentException(
                                                        "El producto origen debe formar parte de envases vacíos entregados.");
                                }
                        }

                        int cantidadSolicitada = detalleReq.getCantidad();
                        boolean canjeActivo = Boolean.TRUE.equals(detalleReq.getEntregaEnvaseVacio());
                        int cantidadCanjeSolicitada = canjeActivo && detalleReq.getCantidadCanje() != null
                                        ? Math.max(0, detalleReq.getCantidadCanje())
                                        : 0;
                        int stockVacioDisponibleTipo = usaEntregasSeleccionadas
                                        ? stockVacioDisponiblePorTipo.getOrDefault(tipoProducto, 0)
                                        : stockVacioDisponiblePorTipo.computeIfAbsent(
                                                        tipoProducto,
                                                        tipo -> productoRepository.getStockTotalByTipoAndEstado(tipo,
                                                                        EstadoProducto.VACIO));
                        int cantidadCanje = canjeActivo
                                        ? Math.min(cantidadCanjeSolicitada,
                                                        Math.min(cantidadSolicitada, stockVacioDisponibleTipo))
                                        : 0;
                        int cantidadSinCanje = cantidadSolicitada - cantidadCanje;

                        if (canjeActivo && cantidadCanjeSolicitada > cantidadCanje) {
                                log.warn(
                                                "Canje ajustado en egreso para tipo {}: solicitado={}, aplicado={}, disponibleActual={}",
                                                tipoProducto, cantidadCanjeSolicitada, cantidadCanje,
                                                stockVacioDisponibleTipo);
                        }

                        BigDecimal precioEnvase = detalleReq.getPrecioEnvaseAplicado() != null
                                        ? detalleReq.getPrecioEnvaseAplicado()
                                        : BigDecimal.ZERO;
                        BigDecimal costoEnvase = cantidadSinCanje > 0
                                        ? precioEnvase.multiply(BigDecimal.valueOf(cantidadSinCanje))
                                        : BigDecimal.ZERO;
                        BigDecimal subtotal = detalleReq.getPrecioUnitario()
                                        .multiply(BigDecimal.valueOf(cantidadSolicitada))
                                        .add(costoEnvase);
                        montoTotal = montoTotal.add(subtotal);

                        DetalleEgreso detalle = DetalleEgreso.builder()
                                        .producto(productoCarga)
                                        .productoOrigen(productoOrigen)
                                        .cantidad(cantidadSolicitada)
                                        .precioUnitario(detalleReq.getPrecioUnitario())
                                        .precioEnvaseAplicado(precioEnvase)
                                        .entregaEnvaseVacio(canjeActivo)
                                        .cantidadCanje(cantidadCanje)
                                        .subtotal(subtotal)
                                        .build();

                        egreso.addDetalle(detalle);

                        productoService.actualizarStock(productoCarga.getId(), cantidadSolicitada);

                        if (cantidadCanje > 0) {
                                if (usaEntregasSeleccionadas) {
                                        descontarVaciosSeleccionadosPorTipo(
                                                        tipoProducto,
                                                        cantidadCanje,
                                                        entregasDisponiblesPorTipo);
                                } else {
                                        descontarVaciosPorTipo(tipoProducto, cantidadCanje);
                                }
                                stockVacioDisponiblePorTipo.put(tipoProducto, stockVacioDisponibleTipo - cantidadCanje);
                        }
                }

                egreso.setMonto(montoTotal);
                return egreso;
        }

        private Map<TipoProducto, Integer> construirDisponibilidadCanjeDesdeEntregas(
                        List<EntregaVacioRequest> entregasVacio) {
                Map<TipoProducto, Integer> disponibilidadPorTipo = new HashMap<>();

                for (EntregaVacioRequest entrega : entregasVacio) {
                        Producto productoVacio = productoRepository.findById(entrega.getProductoId())
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto vacio no encontrado con id: "
                                                                        + entrega.getProductoId()));

                        if (productoVacio.getEstado() != EstadoProducto.VACIO) {
                                throw new IllegalArgumentException(
                                                "El producto seleccionado para entrega no es VACIO: "
                                                                + productoVacio.getNombre());
                        }

                        int cantidadSolicitada = entrega.getCantidad() != null ? entrega.getCantidad() : 0;
                        int cantidadCanjeSolicitada = obtenerCantidadCanjeSolicitada(entrega);
                        int stockDisponible = productoVacio.getStockActual() != null ? productoVacio.getStockActual()
                                        : 0;
                        int aporteCanje = Math.min(cantidadCanjeSolicitada, stockDisponible);

                        if (cantidadSolicitada > stockDisponible) {
                                log.warn("Entrega de vacios ajustada para '{}' (id={}): solicitado={}, stock={}",
                                                productoVacio.getNombre(),
                                                productoVacio.getId(), cantidadSolicitada, stockDisponible);
                        }

                        if (aporteCanje > 0) {
                                disponibilidadPorTipo.merge(productoVacio.getTipo(), aporteCanje, Integer::sum);
                        }
                }

                return disponibilidadPorTipo;
        }

        private TipoProducto obtenerTipoUnicoEntregas(List<EntregaVacioRequest> entregasVacio) {
                TipoProducto tipoUnico = null;

                for (EntregaVacioRequest entrega : entregasVacio) {
                        Producto productoVacio = productoRepository.findById(entrega.getProductoId())
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto vacio no encontrado con id: "
                                                                        + entrega.getProductoId()));

                        if (productoVacio.getEstado() != EstadoProducto.VACIO) {
                                throw new IllegalArgumentException(
                                                "El producto seleccionado para entrega no es VACIO: "
                                                                + productoVacio.getNombre());
                        }

                        if (tipoUnico == null) {
                                tipoUnico = productoVacio.getTipo();
                                continue;
                        }

                        if (tipoUnico != productoVacio.getTipo()) {
                                throw new IllegalArgumentException(
                                                "Compra multimarca inválida: no se permite mezclar bidones y balones en una misma operación.");
                        }
                }

                return tipoUnico;
        }

        private Map<TipoProducto, List<EntregaVacioDisponible>> construirEntregasDisponiblesPorTipo(
                        List<EntregaVacioRequest> entregasVacio) {
                Map<TipoProducto, List<EntregaVacioDisponible>> entregasPorTipo = new HashMap<>();

                for (EntregaVacioRequest entrega : entregasVacio) {
                        Producto productoVacio = productoRepository.findById(entrega.getProductoId())
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto vacio no encontrado con id: "
                                                                        + entrega.getProductoId()));

                        if (productoVacio.getEstado() != EstadoProducto.VACIO) {
                                continue;
                        }

                        int cantidadCanjeSolicitada = obtenerCantidadCanjeSolicitada(entrega);
                        int stockDisponible = productoVacio.getStockActual() != null ? productoVacio.getStockActual()
                                        : 0;
                        int restante = Math.min(cantidadCanjeSolicitada, stockDisponible);

                        if (restante <= 0) {
                                continue;
                        }

                        entregasPorTipo.computeIfAbsent(productoVacio.getTipo(), k -> new ArrayList<>())
                                        .add(new EntregaVacioDisponible(
                                                        productoVacio.getId(),
                                                        productoVacio.getNombre(),
                                                        restante));
                }

                return entregasPorTipo;
        }

        private int obtenerCantidadCanjeSolicitada(EntregaVacioRequest entrega) {
                int cantidadEntregada = entrega.getCantidad() != null ? Math.max(0, entrega.getCantidad()) : 0;
                int cantidadCanjeSolicitada = entrega.getCantidadCanje() != null
                                ? Math.max(0, entrega.getCantidadCanje())
                                : cantidadEntregada;

                return Math.min(cantidadCanjeSolicitada, cantidadEntregada);
        }

        private void descontarVaciosSeleccionadosPorTipo(
                        TipoProducto tipoProducto,
                        int cantidadCanje,
                        Map<TipoProducto, List<EntregaVacioDisponible>> entregasDisponiblesPorTipo) {
                int restante = cantidadCanje;
                List<EntregaVacioDisponible> entregas = entregasDisponiblesPorTipo.getOrDefault(tipoProducto,
                                new ArrayList<>());

                for (EntregaVacioDisponible entrega : entregas) {
                        if (restante <= 0) {
                                break;
                        }

                        if (entrega.restante <= 0) {
                                continue;
                        }

                        int aDescontar = Math.min(restante, entrega.restante);
                        productoService.actualizarStock(entrega.productoId, -aDescontar);
                        entrega.restante -= aDescontar;
                        restante -= aDescontar;

                        log.info("Canje egreso multimarca por tipo {}: -{} vacios de '{}' (id={}).",
                                        tipoProducto,
                                        aDescontar,
                                        entrega.nombre,
                                        entrega.productoId);
                }

                if (restante > 0) {
                        log.warn("No se pudo descontar todo el canje multimarca para tipo {}. Restante: {}",
                                        tipoProducto,
                                        restante);
                }
        }

        private void descontarVaciosPorTipo(TipoProducto tipoProducto, int cantidadCanje) {
                int restante = cantidadCanje;
                List<Producto> productosVacios = productoRepository
                                .findByTipoAndEstadoAndActivoTrue(tipoProducto, EstadoProducto.VACIO);

                for (Producto vacio : productosVacios) {
                        if (restante <= 0) {
                                break;
                        }

                        int disponible = vacio.getStockActual() != null ? vacio.getStockActual() : 0;
                        if (disponible <= 0) {
                                continue;
                        }

                        int aDescontar = Math.min(restante, disponible);
                        productoService.actualizarStock(vacio.getId(), -aDescontar);
                        restante -= aDescontar;

                        log.info("Canje egreso por tipo {}: -{} vacios de '{}' (id={}).", tipoProducto,
                                        aDescontar,
                                        vacio.getNombre(), vacio.getId());
                }

                if (restante > 0) {
                        log.warn("No se pudo descontar todo el canje de egreso para tipo {}. Restante: {}",
                                        tipoProducto,
                                        restante);
                }
        }

        private Egreso construirSueldoEmpleado(EgresoRequest request, Usuario usuario, LocalDateTime fecha) {
                validarMontoManual(request.getMonto());

                if (request.getEmpleadoId() == null) {
                        throw new IllegalArgumentException(
                                        "Debe indicar el empleado para un pago de sueldo (empleadoId requerido)");
                }

                Empleado empleado = empleadoRepository.findById(request.getEmpleadoId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Empleado no encontrado con id: " + request.getEmpleadoId()));

                String descripcion = (request.getDescripcion() != null && !request.getDescripcion().isBlank())
                                ? request.getDescripcion().trim()
                                : "Pago de sueldo a " + empleado.getNombreCompleto()
                                                .replaceAll("(?i)\\b(na|null|-)\\b", "").replaceAll("\\s+", " ").trim();

                return Egreso.builder()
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
                Egreso egreso = egresoRepository.findByIdWithDetails(id)
                                .orElseThrow(() -> new IllegalArgumentException("Egreso no encontrado con id: " + id));
                return mapToResponse(egreso);
        }

        @Transactional(readOnly = true)
        public List<EgresoResponse> obtenerTodos() {
                return egresoRepository.findAllWithDetails().stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<EgresoResponse> obtenerPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                return egresoRepository.findByFechaEgresoBetween(inicio, fin).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<EgresoResponse> obtenerPorTipo(TipoEgreso tipo) {
                return egresoRepository.findByTipo(tipo).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = egresoRepository.getTotalEgresosPorPeriodo(inicio, fin);
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorTipoYPeriodo(TipoEgreso tipo, LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = egresoRepository.getTotalEgresosByTipoYPeriodo(tipo, inicio, fin);
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional
        public void eliminar(Long id) {
                if (!egresoRepository.existsById(id)) {
                        throw new IllegalArgumentException("Egreso no encontrado con id: " + id);
                }
                egresoRepository.deleteById(id);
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

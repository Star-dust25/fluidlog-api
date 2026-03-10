package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.egreso.DetalleEgresoRequest;
import com.gaswater.gaswater.dto.egreso.DetalleEgresoResponse;
import com.gaswater.gaswater.dto.egreso.EgresoRequest;
import com.gaswater.gaswater.dto.egreso.EgresoResponse;
import com.gaswater.gaswater.entity.*;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoEgreso;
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
import java.util.List;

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

                for (DetalleEgresoRequest detalleReq : request.getDetalles()) {
                        Producto productoCarga = productoRepository.findById(detalleReq.getProductoId())
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleReq.getProductoId()));

                        boolean canjeActivo = Boolean.TRUE.equals(detalleReq.getEntregaEnvaseVacio());
                        int cantidadCanje = canjeActivo && detalleReq.getCantidadCanje() != null
                                        ? Math.max(0, detalleReq.getCantidadCanje())
                                        : 0;
                        int cantidadSinCanje = detalleReq.getCantidad() - cantidadCanje;
                        BigDecimal precioEnvase = detalleReq.getPrecioEnvaseAplicado() != null
                                        ? detalleReq.getPrecioEnvaseAplicado()
                                        : BigDecimal.ZERO;
                        BigDecimal costoEnvase = cantidadSinCanje > 0
                                        ? precioEnvase.multiply(BigDecimal.valueOf(cantidadSinCanje))
                                        : BigDecimal.ZERO;
                        BigDecimal subtotal = detalleReq.getPrecioUnitario()
                                        .multiply(BigDecimal.valueOf(detalleReq.getCantidad()))
                                        .add(costoEnvase);
                        montoTotal = montoTotal.add(subtotal);

                        DetalleEgreso detalle = DetalleEgreso.builder()
                                        .producto(productoCarga)
                                        .cantidad(detalleReq.getCantidad())
                                        .precioUnitario(detalleReq.getPrecioUnitario())
                                        .precioEnvaseAplicado(precioEnvase)
                                        .entregaEnvaseVacio(canjeActivo)
                                        .cantidadCanje(cantidadCanje)
                                        .subtotal(subtotal)
                                        .build();

                        egreso.addDetalle(detalle);

                        productoService.actualizarStock(productoCarga.getId(), detalleReq.getCantidad());

                        if (cantidadCanje > 0) {
                                productoRepository.findEquivalentePorTipoNombreYEstado(
                                                productoCarga.getTipo(), productoCarga.getNombre(),
                                                EstadoProducto.VACIO)
                                                .ifPresent(vacio -> {
                                                        int safeQty = Math.min(cantidadCanje, vacio.getStockActual());
                                                        if (safeQty > 0) {
                                                                productoService.actualizarStock(vacio.getId(),
                                                                                -safeQty);
                                                                log.info("Canje parcial egreso: -{}/{} vacios de '{}' (id={}). Stock anterior: {}.",
                                                                                safeQty, cantidadCanje,
                                                                                vacio.getNombre(), vacio.getId(),
                                                                                vacio.getStockActual());
                                                        }
                                                });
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

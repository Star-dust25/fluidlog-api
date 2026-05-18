package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.ventacredito.*;
import com.gaswater.gaswater.entity.*;
import com.gaswater.gaswater.entity.enums.EstadoCredito;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.Rol;
import com.gaswater.gaswater.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class VentaCreditoService {

        private final VentaCreditoRepository ventaCreditoRepository;
        private final ClienteCreditoRepository clienteCreditoRepository;
        private final ProductoRepository productoRepository;
        private final ProductoService productoService;

        @Transactional
        public VentaCreditoResponse crear(VentaCreditoRequest request) {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) authentication.getPrincipal();
                Long empresaId = usuario.getEmpresa().getId();

                ClienteCredito clienteCredito = clienteCreditoRepository
                                .findByIdAndEmpresaId(request.getClienteCreditoId(), empresaId)
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Cliente a crédito no encontrado con id: "
                                                                + request.getClienteCreditoId()));

                if (request.getDetalles() == null || request.getDetalles().isEmpty()) {
                        throw new IllegalArgumentException("La venta debe tener al menos un producto");
                }

                // Validar stock antes de procesar
                for (DetalleVentaCreditoRequest detalleRequest : request.getDetalles()) {
                        Producto producto = productoRepository
                                        .findByIdAndEmpresaId(detalleRequest.getProductoId(), empresaId)
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleRequest.getProductoId()));

                        if (producto.getStockActual() < detalleRequest.getCantidad()) {
                                throw new IllegalArgumentException(
                                                "Stock insuficiente para el producto: " + producto.getNombre() +
                                                                ". Stock disponible: " + producto.getStockActual());
                        }
                }

                VentaCredito ventaCredito = VentaCredito.builder()
                                .empresa(usuario.getEmpresa())
                                .clienteCredito(clienteCredito)
                                .fechaVenta(LocalDateTime.now(ZoneId.of("America/Lima")))
                                .fechaVencimiento(request.getFechaVencimiento())
                                .observaciones(request.getObservaciones())
                                .estado(EstadoCredito.PENDIENTE)
                                .montoPagado(BigDecimal.ZERO)
                                .usuarioRegistro(usuario)
                                .detalles(new ArrayList<>())
                                .build();

                BigDecimal total = BigDecimal.ZERO;

                for (DetalleVentaCreditoRequest detalleRequest : request.getDetalles()) {
                        Producto producto = productoRepository
                                        .findByIdAndEmpresaId(detalleRequest.getProductoId(), empresaId)
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleRequest.getProductoId()));

                        boolean esCanje = Boolean.TRUE.equals(detalleRequest.getCanje());

                        BigDecimal precioEnvaseAplicado = detalleRequest.getPrecioEnvaseAplicado() != null
                                        ? detalleRequest.getPrecioEnvaseAplicado()
                                        : producto.getPrecioEnvase();

                        BigDecimal precioEfectivo = esCanje
                                        ? detalleRequest.getPrecioUnitario()
                                        : detalleRequest.getPrecioUnitario().add(precioEnvaseAplicado);

                        BigDecimal subtotal = precioEfectivo.multiply(BigDecimal.valueOf(detalleRequest.getCantidad()));

                        DetalleVentaCredito detalle = DetalleVentaCredito.builder()
                                        .empresa(usuario.getEmpresa())
                                        .ventaCredito(ventaCredito)
                                        .producto(producto)
                                        .cantidad(detalleRequest.getCantidad())
                                        .precioUnitario(detalleRequest.getPrecioUnitario())
                                        .precioEnvaseAplicado(esCanje ? BigDecimal.ZERO : precioEnvaseAplicado)
                                        .subtotal(subtotal)
                                        .entregaEnvaseVacio(esCanje)
                                        .build();

                        ventaCredito.getDetalles().add(detalle);
                        total = total.add(subtotal);

                        productoService.actualizarStock(producto.getId(), -detalleRequest.getCantidad());

                        if (esCanje) {
                                procesarCanjeEnvase(producto, detalleRequest.getCantidad(), empresaId);
                        } else {
                                log.info("Canje omitido en venta crédito para producto '{}' (id={}): sin envase vacío.",
                                                producto.getNombre(), producto.getId());
                        }
                }

                ventaCredito.setMontoTotal(total);
                return convertirAResponse(ventaCreditoRepository.save(ventaCredito));
        }

        private void procesarCanjeEnvase(Producto productoCarga, int cantidad, Long empresaId) {
                Optional<Producto> productoVacioOpt = productoRepository
                                .findEquivalentePorTipoNombreYEstado(
                                                productoCarga.getTipo(),
                                                productoCarga.getNombre(),
                                                EstadoProducto.VACIO,
                                                empresaId);

                if (productoVacioOpt.isPresent()) {
                        Producto productoVacio = productoVacioOpt.get();
                        productoService.actualizarStock(productoVacio.getId(), cantidad);
                        log.info("Canje crédito: +{} al VACIO '{}' (id={}).",
                                        cantidad, productoVacio.getNombre(), productoVacio.getId());
                } else {
                        log.warn("Sin producto VACIO equivalente para '{}' (tipo={}). Canje no registrado.",
                                        productoCarga.getNombre(), productoCarga.getTipo());
                }
        }

        @Transactional(readOnly = true)
        public List<VentaCreditoResponse> listarTodas() {
                return ventaCreditoRepository.findAllWithDetails(getEmpresaId()).stream()
                                .map(this::convertirAResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<VentaCreditoResponse> listarPorVendedor(Long usuarioId) {
                return ventaCreditoRepository.findByUsuarioRegistroId(usuarioId, getEmpresaId()).stream()
                                .map(this::convertirAResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<VentaCreditoResponse> listarPorEstado(String estado) {
                try {
                        EstadoCredito estadoCredito = EstadoCredito.valueOf(estado.toUpperCase());
                        return ventaCreditoRepository.findByEstado(estadoCredito, getEmpresaId()).stream()
                                        .map(this::convertirAResponse)
                                        .toList();
                } catch (IllegalArgumentException e) {
                        throw new IllegalArgumentException("Estado inválido: " + estado +
                                        ". Valores permitidos: PENDIENTE, PAGADO, VENCIDO");
                }
        }

        @Transactional(readOnly = true)
        public List<VentaCreditoResponse> listarPorCliente(Long clienteCreditoId) {
                return ventaCreditoRepository
                                .findByClienteCreditoIdOrderByFechaVentaDesc(clienteCreditoId, getEmpresaId()).stream()
                                .map(this::convertirAResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public VentaCreditoResponse obtenerPorId(Long id) {
                return convertirAResponse(ventaCreditoRepository.findByIdWithDetails(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Venta a crédito no encontrada con id: " + id)));
        }

        @Transactional
        public VentaCreditoResponse marcarComoPagado(Long id) {
                VentaCredito ventaCredito = ventaCreditoRepository.findByIdWithDetails(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Venta a crédito no encontrada con id: " + id));

                ventaCredito.setEstado(EstadoCredito.PAGADO);
                ventaCredito.setMontoPagado(ventaCredito.getMontoTotal());
                ventaCredito.setFechaPago(LocalDateTime.now(ZoneId.of("America/Lima")));

                return convertirAResponse(ventaCreditoRepository.save(ventaCredito));
        }

        @Transactional
        public void actualizarVencidos() {
                List<VentaCredito> pendientes = ventaCreditoRepository.findByEstado(EstadoCredito.PENDIENTE,
                                getEmpresaId());
                LocalDate hoy = LocalDate.now();

                List<VentaCredito> vencidas = pendientes.stream()
                                .filter(v -> v.getFechaVencimiento().isBefore(hoy))
                                .peek(v -> v.setEstado(EstadoCredito.VENCIDO))
                                .toList();

                if (!vencidas.isEmpty()) {
                        ventaCreditoRepository.saveAll(vencidas);
                }
        }

        @Transactional(readOnly = true)
        public List<VentaCreditoResponse> obtenerProximasAVencer() {
                LocalDate hoy = LocalDate.now();
                return ventaCreditoRepository.findProximasAVencer(hoy, hoy.plusDays(3), getEmpresaId()).stream()
                                .map(this::convertirAResponse)
                                .toList();
        }

        @Transactional
        public void registrarRecordatorio(Long id) {
                VentaCredito ventaCredito = ventaCreditoRepository.findByIdWithDetails(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Venta a crédito no encontrada con id: " + id));
                ventaCredito.setUltimoRecordatorio(LocalDateTime.now(ZoneId.of("America/Lima")));
                ventaCreditoRepository.save(ventaCredito);
        }

        @Transactional(readOnly = true)
        public List<VentaCreditoResponse> obtenerSegunRol() {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) auth.getPrincipal();

                if (usuario.getRol() == Rol.ADMIN) {
                        return ventaCreditoRepository.findAllWithDetails(usuario.getEmpresa().getId()).stream()
                                        .map(this::convertirAResponse)
                                        .toList();
                }
                return ventaCreditoRepository.findByUsuarioRegistroId(usuario.getId(), usuario.getEmpresa().getId())
                                .stream()
                                .map(this::convertirAResponse)
                                .toList();
        }

        @Transactional
        public void eliminar(Long id) {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) auth.getPrincipal();

                VentaCredito ventaCredito = ventaCreditoRepository.findByIdWithDetails(id, usuario.getEmpresa().getId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Venta a crédito no encontrada con id: " + id));

                if (usuario.getRol() != Rol.ADMIN
                                && !ventaCredito.getUsuarioRegistro().getId().equals(usuario.getId())) {
                        throw new AccessDeniedException("No tienes permisos para eliminar esta venta a crédito");
                }

                ventaCreditoRepository.delete(ventaCredito);
        }

        private Long getEmpresaId() {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                return ((Usuario) auth.getPrincipal()).getEmpresa().getId();
        }

        private VentaCreditoResponse convertirAResponse(VentaCredito ventaCredito) {
                List<DetalleVentaCreditoResponse> detallesResponse = ventaCredito.getDetalles().stream()
                                .map(detalle -> DetalleVentaCreditoResponse.builder()
                                                .id(detalle.getId())
                                                .productoId(detalle.getProducto().getId())
                                                .productoNombre(detalle.getProducto().getNombre())
                                                .cantidad(detalle.getCantidad())
                                                .precioUnitario(detalle.getPrecioUnitario())
                                                .precioEnvaseAplicado(detalle.getPrecioEnvaseAplicado())
                                                .subtotal(detalle.getSubtotal())
                                                .canje(detalle.getEntregaEnvaseVacio())
                                                .build())
                                .toList();

                BigDecimal saldoPendiente = ventaCredito.getMontoTotal().subtract(ventaCredito.getMontoPagado());

                return VentaCreditoResponse.builder()
                                .id(ventaCredito.getId())
                                .clienteCreditoId(ventaCredito.getClienteCredito().getId())
                                .clienteCreditoNombre(ventaCredito.getClienteCredito().getNombre())
                                .clienteCreditoTelefono(ventaCredito.getClienteCredito().getTelefono())
                                .montoTotal(ventaCredito.getMontoTotal())
                                .montoPagado(ventaCredito.getMontoPagado())
                                .saldoPendiente(saldoPendiente)
                                .fechaVenta(ventaCredito.getFechaVenta())
                                .fechaVencimiento(ventaCredito.getFechaVencimiento())
                                .estado(ventaCredito.getEstado().name())
                                .ultimoRecordatorio(ventaCredito.getUltimoRecordatorio())
                                .observaciones(ventaCredito.getObservaciones())
                                .usuarioRegistroId(ventaCredito.getUsuarioRegistro().getId())
                                .usuarioRegistroNombre(
                                                ventaCredito.getUsuarioRegistro().getPersona().getNombreCompleto())
                                .detalles(detallesResponse)
                                .build();
        }
}
package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.venta.*;
import com.gaswater.gaswater.entity.*;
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
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class VentaService {

        private final VentaRepository ventaRepository;
        private final ClienteRepository clienteRepository;
        private final ProductoRepository productoRepository;
        private final ProductoService productoService;

        @Transactional
        public VentaResponse crear(VentaRequest request) {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) authentication.getPrincipal();
                Long empresaId = usuario.getEmpresa().getId();

                Cliente cliente = clienteRepository.findByIdAndEmpresaId(request.getClienteId(), empresaId)
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Cliente no encontrado con id: " + request.getClienteId()));

                if (request.getDetalles() == null || request.getDetalles().isEmpty()) {
                        throw new IllegalArgumentException("La venta debe tener al menos un producto");
                }

                // Validar stock antes de procesar
                for (DetalleVentaRequest detalleRequest : request.getDetalles()) {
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

                Venta venta = Venta.builder()
                                .empresa(usuario.getEmpresa())
                                .fechaVenta(LocalDateTime.now(ZoneId.of("America/Lima")))
                                .usuario(usuario)
                                .cliente(cliente)
                                .tipoVenta(request.getTipoVenta())
                                .detalles(new ArrayList<>())
                                .build();

                BigDecimal total = BigDecimal.ZERO;

                for (DetalleVentaRequest detalleRequest : request.getDetalles()) {
                        Producto producto = productoRepository
                                        .findByIdAndEmpresaId(detalleRequest.getProductoId(), empresaId)
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleRequest.getProductoId()));

                        boolean esCanje = Boolean.TRUE.equals(detalleRequest.getCanje());

                        BigDecimal precioUnitario = detalleRequest.getPrecioUnitario() != null
                                        ? detalleRequest.getPrecioUnitario()
                                        : producto.getPrecio();

                        BigDecimal precioEnvaseAplicado = detalleRequest.getPrecioEnvaseAplicado() != null
                                        ? detalleRequest.getPrecioEnvaseAplicado()
                                        : producto.getPrecioEnvase();

                        BigDecimal precioEfectivo = esCanje
                                        ? precioUnitario
                                        : precioUnitario.add(precioEnvaseAplicado);

                        BigDecimal subtotal = precioEfectivo.multiply(BigDecimal.valueOf(detalleRequest.getCantidad()));

                        DetalleVenta detalle = DetalleVenta.builder()
                                        .empresa(usuario.getEmpresa())
                                        .producto(producto)
                                        .cantidad(detalleRequest.getCantidad())
                                        .precioUnitario(precioUnitario)
                                        .precioEnvaseAplicado(esCanje ? BigDecimal.ZERO : precioEnvaseAplicado)
                                        .subtotal(subtotal)
                                        .entregaEnvaseVacio(esCanje)
                                        .build();

                        venta.addDetalle(detalle);
                        total = total.add(subtotal);

                        productoService.actualizarStock(producto.getId(), -detalleRequest.getCantidad());

                        if (esCanje) {
                                procesarCanjeEnvase(producto, detalleRequest.getCantidad(), empresaId);
                        } else {
                                log.info("Canje omitido para producto '{}' (id={}): el cliente no entregó envase vacío.",
                                                producto.getNombre(), producto.getId());
                        }
                }

                venta.setTotal(total);
                venta = ventaRepository.save(venta);

                cliente.setTotalCompras(cliente.getTotalCompras().add(total));
                clienteRepository.save(cliente);

                return mapToResponse(venta);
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
                        log.info("Canje registrado: +{} al producto VACIO '{}' (id={}).",
                                        cantidad, productoVacio.getNombre(), productoVacio.getId());
                } else {
                        log.warn("No se encontró producto VACIO equivalente para '{}' (tipo={}). " +
                                        "El canje de envases no fue registrado en inventario.",
                                        productoCarga.getNombre(), productoCarga.getTipo());
                }
        }

        @Transactional(readOnly = true)
        public VentaResponse obtenerPorId(Long id) {
                Venta venta = ventaRepository.findByIdWithDetails(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException("Venta no encontrada con id: " + id));
                return mapToResponse(venta);
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerTodas() {
                return ventaRepository.findAllWithDetails(getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerPorCliente(Long clienteId) {
                return ventaRepository.findByClienteId(clienteId, getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerPorVendedor(Long usuarioId) {
                return ventaRepository.findByUsuarioId(usuarioId, getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> buscarConFiltros(Long usuarioId, Long clienteId, Long productoId,
                        LocalDateTime inicio, LocalDateTime fin) {
                return ventaRepository.buscarConFiltros(getEmpresaId(), usuarioId, clienteId, productoId, inicio, fin)
                                .stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                return ventaRepository.findByFechaVentaBetween(inicio, fin, getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = ventaRepository.getTotalVentasPorPeriodo(inicio, fin, getEmpresaId());
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional(readOnly = true)
        public Long obtenerCantidadPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                Long count = ventaRepository.getCountVentasPorPeriodo(inicio, fin, getEmpresaId());
                return count != null ? count : 0L;
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorPeriodoYUsuario(Long usuarioId, LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = ventaRepository.getTotalVentasPorPeriodoYUsuario(usuarioId, inicio, fin,
                                getEmpresaId());
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional(readOnly = true)
        public Long obtenerCantidadPorPeriodoYUsuario(Long usuarioId, LocalDateTime inicio, LocalDateTime fin) {
                Long count = ventaRepository.getCountVentasPorPeriodoYUsuario(usuarioId, inicio, fin, getEmpresaId());
                return count != null ? count : 0L;
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerSegunRol() {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) auth.getPrincipal();

                if (usuario.getRol() == Rol.ADMIN) {
                        return ventaRepository.findAllWithDetails(usuario.getEmpresa().getId()).stream()
                                        .map(this::mapToResponse)
                                        .toList();
                }
                return ventaRepository.findByUsuarioId(usuario.getId(), usuario.getEmpresa().getId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional
        public void eliminar(Long id) {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) auth.getPrincipal();

                Venta venta = ventaRepository.findByIdWithDetails(id, usuario.getEmpresa().getId())
                                .orElseThrow(() -> new IllegalArgumentException("Venta no encontrada con id: " + id));

                if (usuario.getRol() != Rol.ADMIN && !venta.getUsuario().getId().equals(usuario.getId())) {
                        throw new AccessDeniedException("No tienes permisos para eliminar esta venta");
                }

                Cliente cliente = venta.getCliente();
                BigDecimal nuevoTotalCompras = cliente.getTotalCompras().subtract(venta.getTotal());
                if (nuevoTotalCompras.compareTo(BigDecimal.ZERO) < 0) {
                        nuevoTotalCompras = BigDecimal.ZERO;
                }
                cliente.setTotalCompras(nuevoTotalCompras);
                clienteRepository.save(cliente);

                ventaRepository.delete(venta);
        }

        private Long getEmpresaId() {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                return ((Usuario) auth.getPrincipal()).getEmpresa().getId();
        }

        private VentaResponse mapToResponse(Venta venta) {
                List<DetalleVentaResponse> detalles = venta.getDetalles().stream()
                                .map(detalle -> DetalleVentaResponse.builder()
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

                return VentaResponse.builder()
                                .id(venta.getId())
                                .fechaVenta(venta.getFechaVenta())
                                .total(venta.getTotal())
                                .tipoVenta(venta.getTipoVenta())
                                .usuarioId(venta.getUsuario().getId())
                                .usuarioNombre(venta.getUsuario().getPersona().getNombreCompleto())
                                .clienteId(venta.getCliente().getId())
                                .clienteNombre(venta.getCliente().getNombreCompleto())
                                .detalles(detalles)
                                .build();
        }
}

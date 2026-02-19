package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.venta.*;
import com.gaswater.gaswater.entity.*;
import com.gaswater.gaswater.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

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

                Cliente cliente = clienteRepository.findById(request.getClienteId())
                                .orElseThrow(() -> new RuntimeException(
                                                "Cliente no encontrado con id: " + request.getClienteId()));

                for (DetalleVentaRequest detalleRequest : request.getDetalles()) {
                        Producto producto = productoRepository.findById(detalleRequest.getProductoId())
                                        .orElseThrow(() -> new RuntimeException(
                                                        "Producto no encontrado con id: "
                                                                        + detalleRequest.getProductoId()));

                        if (producto.getStockActual() < detalleRequest.getCantidad()) {
                                throw new RuntimeException(
                                                "Stock insuficiente para el producto: " + producto.getNombre() +
                                                                ". Stock disponible: " + producto.getStockActual());
                        }
                }

                Venta venta = Venta.builder()
                                .fechaVenta(LocalDateTime.now())
                                .usuario(usuario)
                                .cliente(cliente)
                                .detalles(new ArrayList<>())
                                .build();

                BigDecimal total = BigDecimal.ZERO;

                for (DetalleVentaRequest detalleRequest : request.getDetalles()) {
                        Producto producto = productoRepository.findById(detalleRequest.getProductoId())
                                        .orElseThrow(() -> new RuntimeException("Producto no encontrado"));

                        BigDecimal subtotal = producto.getPrecio()
                                        .multiply(BigDecimal.valueOf(detalleRequest.getCantidad()));

                        DetalleVenta detalle = DetalleVenta.builder()
                                        .producto(producto)
                                        .cantidad(detalleRequest.getCantidad())
                                        .precioUnitario(producto.getPrecio())
                                        .subtotal(subtotal)
                                        .build();

                        venta.addDetalle(detalle);
                        total = total.add(subtotal);

                        productoService.actualizarStock(producto.getId(), -detalleRequest.getCantidad());
                }

                venta.setTotal(total);
                venta = ventaRepository.save(venta);

                cliente.setTotalCompras(cliente.getTotalCompras().add(total));
                clienteRepository.save(cliente);

                return mapToResponse(venta);
        }

        @Transactional(readOnly = true)
        public VentaResponse obtenerPorId(Long id) {
                Venta venta = ventaRepository.findById(id)
                                .orElseThrow(() -> new RuntimeException("Venta no encontrada con id: " + id));
                return mapToResponse(venta);
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerTodas() {
                return ventaRepository.findAll().stream()
                                .map(this::mapToResponse)
                                .collect(Collectors.toList());
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerPorCliente(Long clienteId) {
                return ventaRepository.findByClienteId(clienteId).stream()
                                .map(this::mapToResponse)
                                .collect(Collectors.toList());
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerPorVendedor(Long usuarioId) {
                return ventaRepository.findByUsuarioId(usuarioId).stream()
                                .map(this::mapToResponse)
                                .collect(Collectors.toList());
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> buscarConFiltros(Long usuarioId, Long clienteId, Long productoId,
                        LocalDateTime inicio, LocalDateTime fin) {
                return ventaRepository.buscarConFiltros(usuarioId, clienteId, productoId, inicio, fin).stream()
                                .map(this::mapToResponse)
                                .collect(Collectors.toList());
        }

        @Transactional(readOnly = true)
        public List<VentaResponse> obtenerPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                return ventaRepository.findVentasPorPeriodo(inicio, fin).stream()
                                .map(this::mapToResponse)
                                .collect(Collectors.toList());
        }

        @Transactional(readOnly = true)
        public BigDecimal obtenerTotalPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                BigDecimal total = ventaRepository.getTotalVentasPorPeriodo(inicio, fin);
                return total != null ? total : BigDecimal.ZERO;
        }

        @Transactional(readOnly = true)
        public Long obtenerCantidadPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
                Long count = ventaRepository.getCountVentasPorPeriodo(inicio, fin);
                return count != null ? count : 0L;
        }

        private VentaResponse mapToResponse(Venta venta) {
                List<DetalleVentaResponse> detalles = venta.getDetalles().stream()
                                .map(detalle -> DetalleVentaResponse.builder()
                                                .id(detalle.getId())
                                                .productoId(detalle.getProducto().getId())
                                                .productoNombre(detalle.getProducto().getNombre())
                                                .cantidad(detalle.getCantidad())
                                                .precioUnitario(detalle.getPrecioUnitario())
                                                .subtotal(detalle.getSubtotal())
                                                .build())
                                .collect(Collectors.toList());

                return VentaResponse.builder()
                                .id(venta.getId())
                                .fechaVenta(venta.getFechaVenta())
                                .total(venta.getTotal())
                                .usuarioId(venta.getUsuario().getId())
                                .usuarioNombre(venta.getUsuario().getPersona().getNombreCompleto())
                                .clienteId(venta.getCliente().getId())
                                .clienteNombre(venta.getCliente().getNombreCompleto())
                                .detalles(detalles)
                                .build();
        }
}

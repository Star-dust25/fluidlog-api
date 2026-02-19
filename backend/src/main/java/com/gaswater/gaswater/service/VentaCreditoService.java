package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.ventacredito.*;
import com.gaswater.gaswater.entity.*;
import com.gaswater.gaswater.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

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

                ClienteCredito clienteCredito = clienteCreditoRepository.findById(request.getClienteCreditoId())
                                .orElseThrow(() -> new RuntimeException(
                                                "Cliente a crédito no encontrado con id: "
                                                                + request.getClienteCreditoId()));

                for (DetalleVentaCreditoRequest detalleRequest : request.getDetalles()) {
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

                VentaCredito ventaCredito = VentaCredito.builder()
                                .clienteCredito(clienteCredito)
                                .fechaVenta(LocalDateTime.now())
                                .fechaVencimiento(request.getFechaVencimiento())
                                .observaciones(request.getObservaciones())
                                .estado(VentaCredito.EstadoCredito.PENDIENTE)
                                .montoPagado(BigDecimal.ZERO)
                                .usuarioRegistro(usuario)
                                .detalles(new ArrayList<>())
                                .build();

                BigDecimal total = BigDecimal.ZERO;

                for (DetalleVentaCreditoRequest detalleRequest : request.getDetalles()) {
                        Producto producto = productoRepository.findById(detalleRequest.getProductoId())
                                        .orElseThrow(() -> new RuntimeException("Producto no encontrado"));

                        BigDecimal subtotal = detalleRequest.getPrecioUnitario()
                                        .multiply(BigDecimal.valueOf(detalleRequest.getCantidad()));

                        DetalleVentaCredito detalle = DetalleVentaCredito.builder()
                                        .ventaCredito(ventaCredito)
                                        .producto(producto)
                                        .cantidad(detalleRequest.getCantidad())
                                        .precioUnitario(detalleRequest.getPrecioUnitario())
                                        .subtotal(subtotal)
                                        .build();

                        ventaCredito.getDetalles().add(detalle);
                        total = total.add(subtotal);

                        productoService.actualizarStock(producto.getId(), -detalleRequest.getCantidad());
                }

                ventaCredito.setMontoTotal(total);
                VentaCredito guardada = ventaCreditoRepository.save(ventaCredito);

                return convertirAResponse(guardada);
        }

        public List<VentaCreditoResponse> listarTodas() {
                return ventaCreditoRepository.findAll().stream()
                                .map(this::convertirAResponse)
                                .collect(Collectors.toList());
        }

        public List<VentaCreditoResponse> listarPorEstado(String estado) {
                VentaCredito.EstadoCredito estadoCredito = VentaCredito.EstadoCredito.valueOf(estado.toUpperCase());
                return ventaCreditoRepository.findByEstado(estadoCredito).stream()
                                .map(this::convertirAResponse)
                                .collect(Collectors.toList());
        }

        public List<VentaCreditoResponse> listarPorCliente(Long clienteCreditoId) {
                return ventaCreditoRepository.findByClienteCreditoIdOrderByFechaVentaDesc(clienteCreditoId).stream()
                                .map(this::convertirAResponse)
                                .collect(Collectors.toList());
        }

        public VentaCreditoResponse obtenerPorId(Long id) {
                VentaCredito ventaCredito = ventaCreditoRepository.findById(id)
                                .orElseThrow(() -> new RuntimeException("Venta a crédito no encontrada con id: " + id));
                return convertirAResponse(ventaCredito);
        }

        @Transactional
        public VentaCreditoResponse marcarComoPagado(Long id) {
                VentaCredito ventaCredito = ventaCreditoRepository.findById(id)
                                .orElseThrow(() -> new RuntimeException("Venta a crédito no encontrada con id: " + id));

                ventaCredito.setEstado(VentaCredito.EstadoCredito.PAGADO);
                ventaCredito.setMontoPagado(ventaCredito.getMontoTotal());

                VentaCredito actualizada = ventaCreditoRepository.save(ventaCredito);
                return convertirAResponse(actualizada);
        }

        @Transactional
        public void actualizarVencidos() {
                List<VentaCredito> pendientes = ventaCreditoRepository
                                .findByEstado(VentaCredito.EstadoCredito.PENDIENTE);
                LocalDate hoy = LocalDate.now();

                for (VentaCredito venta : pendientes) {
                        if (venta.getFechaVencimiento().isBefore(hoy)) {
                                venta.setEstado(VentaCredito.EstadoCredito.VENCIDO);
                                ventaCreditoRepository.save(venta);
                        }
                }
        }

        public List<VentaCreditoResponse> obtenerProximasAVencer() {
                LocalDate hoy = LocalDate.now();
                LocalDate tresDias = hoy.plusDays(3);

                return ventaCreditoRepository.findProximasAVencer(hoy, tresDias).stream()
                                .map(this::convertirAResponse)
                                .collect(Collectors.toList());
        }

        @Transactional
        public void registrarRecordatorio(Long id) {
                VentaCredito ventaCredito = ventaCreditoRepository.findById(id)
                                .orElseThrow(() -> new RuntimeException("Venta a crédito no encontrada con id: " + id));

                ventaCredito.setUltimoRecordatorio(LocalDateTime.now());
                ventaCreditoRepository.save(ventaCredito);
        }

        private VentaCreditoResponse convertirAResponse(VentaCredito ventaCredito) {
                List<DetalleVentaCreditoResponse> detallesResponse = ventaCredito.getDetalles().stream()
                                .map(detalle -> DetalleVentaCreditoResponse.builder()
                                                .id(detalle.getId())
                                                .productoId(detalle.getProducto().getId())
                                                .productoNombre(detalle.getProducto().getNombre())
                                                .cantidad(detalle.getCantidad())
                                                .precioUnitario(detalle.getPrecioUnitario())
                                                .subtotal(detalle.getSubtotal())
                                                .build())
                                .collect(Collectors.toList());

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

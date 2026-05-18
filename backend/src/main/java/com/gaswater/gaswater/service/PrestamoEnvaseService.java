package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.prestamo.PrestamoEnvaseRequest;
import com.gaswater.gaswater.dto.prestamo.PrestamoEnvaseResponse;
import com.gaswater.gaswater.entity.PrestamoEnvase;
import com.gaswater.gaswater.entity.Producto;
import com.gaswater.gaswater.entity.Usuario;
import com.gaswater.gaswater.entity.enums.EstadoPrestamo;
import com.gaswater.gaswater.entity.enums.TipoMovimientoPrestamo;
import com.gaswater.gaswater.repository.PrestamoEnvaseRepository;
import com.gaswater.gaswater.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class PrestamoEnvaseService {

        private final PrestamoEnvaseRepository prestamoEnvaseRepository;
        private final ProductoRepository productoRepository;
        private final ProductoService productoService;

        @Transactional
        public PrestamoEnvaseResponse crear(PrestamoEnvaseRequest request) {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) authentication.getPrincipal();

                Producto producto = productoRepository.findByIdAndEmpresaId(request.getProductoId(), getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Producto no encontrado con id: " + request.getProductoId()));

                PrestamoEnvase prestamo = PrestamoEnvase.builder()
                                .empresa(usuario.getEmpresa())
                                .tipoEntidad(request.getTipoEntidad())
                                .nombreEntidad(request.getNombreEntidad())
                                .producto(producto)
                                .cantidad(request.getCantidad())
                                .tipoMovimiento(request.getTipoMovimiento())
                                .estado(EstadoPrestamo.PENDIENTE)
                                .observaciones(request.getObservaciones())
                                .usuarioRegistro(usuario)
                                .build();

                ajustarStockPorPrestamo(producto, request.getCantidad(), request.getTipoMovimiento(), true);

                return mapToResponse(prestamoEnvaseRepository.save(prestamo));
        }

        @Transactional
        public PrestamoEnvaseResponse marcarDevuelto(Long id) {
                PrestamoEnvase prestamo = findPrestamoById(id);

                if (prestamo.getEstado() == EstadoPrestamo.DEVUELTO) {
                        throw new IllegalArgumentException(
                                        "El préstamo con id " + id + " ya fue marcado como devuelto");
                }

                ajustarStockPorPrestamo(
                                prestamo.getProducto(),
                                prestamo.getCantidad(),
                                prestamo.getTipoMovimiento(),
                                false);

                prestamo.setEstado(EstadoPrestamo.DEVUELTO);
                prestamo.setFechaDevolucion(LocalDateTime.now(ZoneId.of("America/Lima")));

                return mapToResponse(prestamoEnvaseRepository.save(prestamo));

        }

        private void ajustarStockPorPrestamo(Producto producto, int cantidad,
                        TipoMovimientoPrestamo tipoMovimiento, boolean esCreacion) {
                int delta = tipoMovimiento == TipoMovimientoPrestamo.DAMOS_PRESTADO
                                ? (esCreacion ? -cantidad : cantidad)
                                : (esCreacion ? cantidad : -cantidad);

                productoService.actualizarStock(producto.getId(), delta);
                log.info("Préstamo stock: {} {} (id={}) por {} ({}).",
                                delta > 0 ? "+" + delta : delta,
                                producto.getNombre(), producto.getId(),
                                tipoMovimiento, esCreacion ? "prestamo" : "devolucion");
        }

        @Transactional(readOnly = true)
        public List<PrestamoEnvaseResponse> obtenerTodos() {
                return prestamoEnvaseRepository.findAllWithDetails(getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<PrestamoEnvaseResponse> obtenerPendientes() {
                return prestamoEnvaseRepository.findPendientes(getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public PrestamoEnvaseResponse obtenerPorId(Long id) {
                return mapToResponse(prestamoEnvaseRepository.findByIdWithDetails(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Préstamo no encontrado con id: " + id)));
        }

        @Transactional(readOnly = true)
        public List<PrestamoEnvaseResponse> buscarPorNombre(String nombre) {
                return prestamoEnvaseRepository.findByNombreEntidadContainingIgnoreCase(nombre, getEmpresaId()).stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        private PrestamoEnvase findPrestamoById(Long id) {
                return prestamoEnvaseRepository.findByIdAndEmpresaId(id, getEmpresaId())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Préstamo no encontrado con id: " + id));
        }

        private Long getEmpresaId() {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                return ((Usuario) authentication.getPrincipal()).getEmpresa().getId();
        }

        private PrestamoEnvaseResponse mapToResponse(PrestamoEnvase prestamo) {
                return PrestamoEnvaseResponse.builder()
                                .id(prestamo.getId())
                                .tipoEntidad(prestamo.getTipoEntidad())
                                .nombreEntidad(prestamo.getNombreEntidad())
                                .productoId(prestamo.getProducto().getId())
                                .productoNombre(prestamo.getProducto().getNombre())
                                .productoTipo(prestamo.getProducto().getTipo().name())
                                .cantidad(prestamo.getCantidad())
                                .tipoMovimiento(prestamo.getTipoMovimiento())
                                .estado(prestamo.getEstado())
                                .fechaPrestamo(prestamo.getFechaPrestamo())
                                .fechaDevolucion(prestamo.getFechaDevolucion())
                                .observaciones(prestamo.getObservaciones())
                                .usuarioRegistroId(prestamo.getUsuarioRegistro().getId())
                                .usuarioRegistroNombre(prestamo.getUsuarioRegistro().getPersona().getNombreCompleto())
                                .build();
        }
}
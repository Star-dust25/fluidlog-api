package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.producto.ProductoRequest;
import com.gaswater.gaswater.dto.producto.ProductoUpdateRequest;
import com.gaswater.gaswater.dto.producto.ProductoResponse;
import com.gaswater.gaswater.entity.Producto;
import com.gaswater.gaswater.entity.Usuario;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ProductoService {

    private final ProductoRepository productoRepository;

    @Transactional
    public List<ProductoResponse> crear(ProductoRequest request) {
        Long empresaId = getEmpresaId();
        String nombre = request.getNombre().trim();

        if (productoRepository.existsByNombreIgnoreCaseAndTipoAndActivoTrueAndEmpresaId(
                nombre, request.getTipo(), empresaId)) {
            throw new IllegalArgumentException("Ya existe un producto registrado con esta marca y tipo");
        }

        Usuario usuario = getUsuarioActual();
        Producto productoCarga = Producto.builder()
                .empresa(usuario.getEmpresa())
                .nombre(nombre)
                .descripcion(request.getDescripcion())
                .precio(request.getPrecio())
                .tipo(request.getTipo())
                .estado(EstadoProducto.CARGA)
                .stockActual(request.getStockActual())
                .activo(true)
                .build();
        productoCarga = productoRepository.save(productoCarga);

        int stockInicialVacio = request.getCantidadInicialVacio() != null
                ? request.getCantidadInicialVacio()
                : 0;

        Producto productoVacio = Producto.builder()
                .empresa(usuario.getEmpresa())
                .nombre(nombre)
                .descripcion(request.getDescripcion())
                .precio(request.getPrecio())
                .tipo(request.getTipo())
                .estado(EstadoProducto.VACIO)
                .stockActual(stockInicialVacio)
                .activo(true)
                .build();
        productoVacio = productoRepository.save(productoVacio);

        return List.of(mapToResponse(productoCarga), mapToResponse(productoVacio));
    }

    @Transactional(readOnly = true)
    public ProductoResponse obtenerPorId(Long id) {
        return mapToResponse(findProductoById(id));
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerTodos() {
        Long empresaId = getEmpresaId();
        return productoRepository.findByEmpresaId(empresaId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerActivos() {
        Long empresaId = getEmpresaId();
        return productoRepository.findByActivoTrueAndEmpresaId(empresaId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> filtrarPorFecha(LocalDate fechaInicio, LocalDate fechaFin) {
        if (fechaInicio == null && fechaFin == null) {
            return obtenerActivos();
        }

        LocalDate inicio = fechaInicio != null ? fechaInicio : LocalDate.of(2000, 1, 1);
        LocalDate fin = fechaFin != null ? fechaFin : LocalDate.now();

        LocalDateTime inicioDateTime = inicio.atStartOfDay();
        LocalDateTime finDateTime = fin.atTime(LocalTime.MAX);

        Long empresaId = getEmpresaId();
        return productoRepository.findByActivoTrueAndFechaIngresoBetween(inicioDateTime, finDateTime, empresaId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerPorTipo(TipoProducto tipo) {
        Long empresaId = getEmpresaId();
        return productoRepository.findByTipoAndActivoTrueAndEmpresaId(tipo, empresaId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Integer obtenerStockPorTipo(TipoProducto tipo) {
        Long empresaId = getEmpresaId();
        return productoRepository.findByTipoAndActivoTrueAndEmpresaId(tipo, empresaId).stream()
                .mapToInt(Producto::getStockActual)
                .sum();
    }

    @Transactional(readOnly = true)
    public Integer obtenerStockPorEstado(EstadoProducto estado) {
        Long empresaId = getEmpresaId();
        return productoRepository.findByEstadoAndActivoTrueAndEmpresaId(estado, empresaId).stream()
                .mapToInt(Producto::getStockActual)
                .sum();
    }

    @Transactional
    public ProductoResponse actualizar(Long id, ProductoRequest request) {
        Producto producto = findProductoById(id);

        producto.setNombre(request.getNombre().trim());
        producto.setDescripcion(request.getDescripcion());
        producto.setPrecio(request.getPrecio());
        producto.setTipo(request.getTipo());
        producto.setStockActual(request.getStockActual());

        if (request.getEstado() != null) {
            producto.setEstado(request.getEstado());
        }

        return mapToResponse(productoRepository.save(producto));
    }

    @Transactional
    public List<ProductoResponse> actualizarPar(Long idCarga, ProductoUpdateRequest request) {
        Long empresaId = getEmpresaId();
        Producto carga = findProductoById(idCarga);

        Optional<Producto> vacioOpt = productoRepository
                .findEquivalentePorTipoNombreYEstado(carga.getTipo(), carga.getNombre(), EstadoProducto.VACIO,
                        empresaId);

        carga.setNombre(request.getNombre());
        carga.setDescripcion(request.getDescripcion());
        carga.setPrecio(request.getPrecio());
        if (request.getCantidadCarga() != null) {
            carga.setStockActual(request.getCantidadCarga());
        }
        carga = productoRepository.save(carga);

        if (vacioOpt.isPresent()) {
            Producto vacio = vacioOpt.get();
            vacio.setNombre(request.getNombre());
            vacio.setDescripcion(request.getDescripcion());
            vacio.setPrecio(request.getPrecio());
            if (request.getCantidadVacio() != null) {
                vacio.setStockActual(request.getCantidadVacio());
            }
            Producto vacioGuardado = productoRepository.save(vacio);
            return List.of(mapToResponse(carga), mapToResponse(vacioGuardado));
        }

        return List.of(mapToResponse(carga));
    }

    @Transactional
    public void eliminar(Long id) {
        Producto producto = findProductoById(id);
        producto.setActivo(false);
        productoRepository.save(producto);
    }

    @Transactional
    public void actualizarStock(Long id, Integer cantidad) {
        Producto producto = findProductoById(id);

        int nuevoStock = producto.getStockActual() + cantidad;
        if (nuevoStock < 0) {
            throw new IllegalArgumentException("Stock insuficiente para el producto: " + producto.getNombre());
        }

        producto.setStockActual(nuevoStock);
        productoRepository.save(producto);
    }

    @Transactional(readOnly = true)
    public Integer obtenerStockVacioDisponible(Long productoCargaId) {
        Producto productoCarga = findProductoById(productoCargaId);
        Long empresaId = getEmpresaId();
        return productoRepository.getStockTotalByTipoAndEstado(productoCarga.getTipo(), EstadoProducto.VACIO,
                empresaId);
    }

    private Producto findProductoById(Long id) {
        Long empresaId = getEmpresaId();
        return productoRepository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado con id: " + id));
    }

    private Usuario getUsuarioActual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return (Usuario) auth.getPrincipal();
    }

    private Long getEmpresaId() {
        return getUsuarioActual().getEmpresa().getId();
    }

    private ProductoResponse mapToResponse(Producto producto) {
        return ProductoResponse.builder()
                .id(producto.getId())
                .nombre(producto.getNombre())
                .descripcion(producto.getDescripcion())
                .precio(producto.getPrecio())
                .tipo(producto.getTipo())
                .estado(producto.getEstado())
                .stockActual(producto.getStockActual())
                .activo(producto.getActivo())
                .fechaIngreso(producto.getFechaIngreso())
                .build();
    }
}
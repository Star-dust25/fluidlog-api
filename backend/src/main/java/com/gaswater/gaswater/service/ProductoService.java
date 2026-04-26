package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.producto.ProductoRequest;
import com.gaswater.gaswater.dto.producto.ProductoUpdateRequest;
import com.gaswater.gaswater.dto.producto.ProductoResponse;
import com.gaswater.gaswater.entity.Producto;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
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
        String nombre = request.getNombre().trim();

        if (productoRepository.existsByNombreIgnoreCaseAndTipoAndActivoTrue(nombre, request.getTipo())) {
            throw new IllegalArgumentException("Ya existe un producto registrado con esta marca y tipo");
        }

        Producto productoCarga = Producto.builder()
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
        return productoRepository.findAll().stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerActivos() {
        return productoRepository.findByActivoTrue().stream()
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

        return productoRepository.findByActivoTrueAndFechaIngresoBetween(inicioDateTime, finDateTime)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerPorTipo(TipoProducto tipo) {
        return productoRepository.findByTipoAndActivoTrue(tipo).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Integer obtenerStockPorTipo(TipoProducto tipo) {
        return productoRepository.findByTipoAndActivoTrue(tipo).stream()
                .mapToInt(Producto::getStockActual)
                .sum();
    }

    @Transactional(readOnly = true)
    public Integer obtenerStockPorEstado(EstadoProducto estado) {
        return productoRepository.findByEstadoAndActivoTrue(estado).stream()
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
        Producto carga = findProductoById(idCarga);

        Optional<Producto> vacioOpt = productoRepository
                .findEquivalentePorTipoNombreYEstado(carga.getTipo(), carga.getNombre(), EstadoProducto.VACIO);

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
        return productoRepository.getStockTotalByTipoAndEstado(productoCarga.getTipo(), EstadoProducto.VACIO);
    }

    private Producto findProductoById(Long id) {
        return productoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado con id: " + id));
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
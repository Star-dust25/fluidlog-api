package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.producto.ProductoRequest;
import com.gaswater.gaswater.dto.producto.ProductoResponse;
import com.gaswater.gaswater.entity.Producto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProductoService {

    private final ProductoRepository productoRepository;

    @Transactional
    public ProductoResponse crear(ProductoRequest request) {
        Producto producto = Producto.builder()
                .nombre(request.getNombre())
                .descripcion(request.getDescripcion())
                .precio(request.getPrecio())
                .tipo(request.getTipo())
                .estado(request.getEstado())
                .stockActual(request.getStockActual())
                .activo(true)
                .build();

        producto = productoRepository.save(producto);
        return mapToResponse(producto);
    }

    @Transactional(readOnly = true)
    public ProductoResponse obtenerPorId(Long id) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado con id: " + id));
        return mapToResponse(producto);
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerTodos() {
        return productoRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerActivos() {
        return productoRepository.findByActivoTrue().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> filtrarPorFecha(LocalDate fechaInicio, LocalDate fechaFin) {
        if (fechaInicio == null && fechaFin == null) {
            return obtenerActivos();
        }
        if (fechaInicio != null && fechaFin == null) {
            fechaFin = LocalDate.now();
        }

        if (fechaInicio == null) {
            fechaInicio = LocalDate.of(2020, 1, 1);
        }

        LocalDateTime inicioDateTime = fechaInicio.atStartOfDay();
        LocalDateTime finDateTime = fechaFin.atTime(LocalTime.MAX);

        return productoRepository.findByActivoTrueAndFechaIngresoBetween(inicioDateTime, finDateTime).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> obtenerPorTipo(TipoProducto tipo) {
        return productoRepository.findByTipoAndActivoTrue(tipo).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Integer obtenerStockPorTipo(TipoProducto tipo) {
        return productoRepository.findByTipoAndActivoTrue(tipo).stream()
                .mapToInt(Producto::getStockActual)
                .sum();
    }

    @Transactional
    public ProductoResponse actualizar(Long id, ProductoRequest request) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado con id: " + id));

        producto.setNombre(request.getNombre());
        producto.setDescripcion(request.getDescripcion());
        producto.setPrecio(request.getPrecio());
        producto.setTipo(request.getTipo());
        producto.setEstado(request.getEstado());
        producto.setStockActual(request.getStockActual());

        producto = productoRepository.save(producto);
        return mapToResponse(producto);
    }

    @Transactional
    public void eliminar(Long id) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado con id: " + id));
        producto.setActivo(false);
        productoRepository.save(producto);
    }

    @Transactional
    public void actualizarStock(Long id, Integer cantidad) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado con id: " + id));

        int nuevoStock = producto.getStockActual() + cantidad;
        if (nuevoStock < 0) {
            throw new RuntimeException("Stock insuficiente para el producto: " + producto.getNombre());
        }

        producto.setStockActual(nuevoStock);
        productoRepository.save(producto);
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

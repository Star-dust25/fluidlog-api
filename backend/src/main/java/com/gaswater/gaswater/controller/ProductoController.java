package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.producto.ProductoRequest;
import com.gaswater.gaswater.dto.producto.ProductoUpdateRequest;
import com.gaswater.gaswater.dto.producto.ProductoResponse;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.service.ProductoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/productos")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
public class ProductoController {

    private final ProductoService productoService;

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<ProductoResponse>> crear(@Valid @RequestBody ProductoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productoService.crear(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProductoResponse> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(productoService.obtenerPorId(id));
    }

    @GetMapping
    public ResponseEntity<List<ProductoResponse>> obtenerTodos() {
        return ResponseEntity.ok(productoService.obtenerTodos());
    }

    @GetMapping("/activos")
    public ResponseEntity<List<ProductoResponse>> obtenerActivos() {
        return ResponseEntity.ok(productoService.obtenerActivos());
    }

    @GetMapping("/filtrar")
    public ResponseEntity<List<ProductoResponse>> filtrarPorFecha(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaFin) {
        return ResponseEntity.ok(productoService.filtrarPorFecha(fechaInicio, fechaFin));
    }

    @GetMapping("/tipo/{tipo}")
    public ResponseEntity<List<ProductoResponse>> obtenerPorTipo(@PathVariable TipoProducto tipo) {
        return ResponseEntity.ok(productoService.obtenerPorTipo(tipo));
    }

    @GetMapping("/stock/{tipo}")
    public ResponseEntity<Integer> obtenerStockPorTipo(@PathVariable TipoProducto tipo) {
        return ResponseEntity.ok(productoService.obtenerStockPorTipo(tipo));
    }

    @GetMapping("/{id}/vacio-disponible")
    public ResponseEntity<Integer> obtenerStockVacioDisponible(@PathVariable Long id) {
        return ResponseEntity.ok(productoService.obtenerStockVacioDisponible(id));
    }

    @PatchMapping("/{id}/par")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<ProductoResponse>> actualizarPar(
            @PathVariable Long id,
            @Valid @RequestBody ProductoUpdateRequest request) {
        return ResponseEntity.ok(productoService.actualizarPar(id, request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ProductoResponse> actualizar(
            @PathVariable Long id,
            @Valid @RequestBody ProductoRequest request) {
        return ResponseEntity.ok(productoService.actualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        productoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

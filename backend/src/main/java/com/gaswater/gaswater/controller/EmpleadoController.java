package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.empleado.EmpleadoRequest;
import com.gaswater.gaswater.dto.empleado.EmpleadoResponse;
import com.gaswater.gaswater.service.EmpleadoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/empleados")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class EmpleadoController {

    private final EmpleadoService empleadoService;

    @PostMapping
    public ResponseEntity<EmpleadoResponse> crear(@Valid @RequestBody EmpleadoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(empleadoService.crear(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<EmpleadoResponse> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(empleadoService.obtenerPorId(id));
    }

    @GetMapping
    public ResponseEntity<List<EmpleadoResponse>> obtenerTodos() {
        return ResponseEntity.ok(empleadoService.obtenerTodos());
    }

    @GetMapping("/activos")
    public ResponseEntity<List<EmpleadoResponse>> obtenerActivos() {
        return ResponseEntity.ok(empleadoService.obtenerActivos());
    }

    @GetMapping("/buscar")
    public ResponseEntity<List<EmpleadoResponse>> buscar(@RequestParam String term) {
        return ResponseEntity.ok(empleadoService.buscar(term));
    }

    @PutMapping("/{id}")
    public ResponseEntity<EmpleadoResponse> actualizar(
            @PathVariable Long id,
            @Valid @RequestBody EmpleadoRequest request) {
        return ResponseEntity.ok(empleadoService.actualizar(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        empleadoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<EmpleadoResponse> cambiarEstado(
            @PathVariable Long id,
            @RequestParam boolean activo) {
        return ResponseEntity.ok(empleadoService.cambiarEstado(id, activo));
    }

    @PatchMapping("/{id}/sueldo")
    public ResponseEntity<EmpleadoResponse> actualizarSueldo(
            @PathVariable Long id,
            @RequestParam BigDecimal sueldo) {
        return ResponseEntity.ok(empleadoService.actualizarSueldo(id, sueldo));
    }
}

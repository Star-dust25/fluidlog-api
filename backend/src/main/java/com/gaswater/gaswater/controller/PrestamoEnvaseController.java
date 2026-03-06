package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.prestamo.PrestamoEnvaseRequest;
import com.gaswater.gaswater.dto.prestamo.PrestamoEnvaseResponse;
import com.gaswater.gaswater.service.PrestamoEnvaseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/prestamos-envase")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
public class PrestamoEnvaseController {

    private final PrestamoEnvaseService prestamoEnvaseService;

    @PostMapping
    public ResponseEntity<PrestamoEnvaseResponse> crear(@Valid @RequestBody PrestamoEnvaseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(prestamoEnvaseService.crear(request));
    }

    @GetMapping
    public ResponseEntity<List<PrestamoEnvaseResponse>> obtenerTodos() {
        return ResponseEntity.ok(prestamoEnvaseService.obtenerTodos());
    }

    @GetMapping("/pendientes")
    public ResponseEntity<List<PrestamoEnvaseResponse>> obtenerPendientes() {
        return ResponseEntity.ok(prestamoEnvaseService.obtenerPendientes());
    }

    @GetMapping("/{id}")
    public ResponseEntity<PrestamoEnvaseResponse> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(prestamoEnvaseService.obtenerPorId(id));
    }

    @GetMapping("/buscar")
    public ResponseEntity<List<PrestamoEnvaseResponse>> buscarPorNombre(@RequestParam String nombre) {
        return ResponseEntity.ok(prestamoEnvaseService.buscarPorNombre(nombre));
    }

    @PatchMapping("/{id}/devolver")
    public ResponseEntity<PrestamoEnvaseResponse> marcarDevuelto(@PathVariable Long id) {
        return ResponseEntity.ok(prestamoEnvaseService.marcarDevuelto(id));
    }
}
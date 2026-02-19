package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.clientecredito.ClienteCreditoRequest;
import com.gaswater.gaswater.dto.clientecredito.ClienteCreditoResponse;
import com.gaswater.gaswater.service.ClienteCreditoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/clientes-credito")
@RequiredArgsConstructor
public class ClienteCreditoController {

    private final ClienteCreditoService clienteCreditoService;

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ClienteCreditoResponse> crear(@Valid @RequestBody ClienteCreditoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(clienteCreditoService.crear(request));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<ClienteCreditoResponse> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(clienteCreditoService.obtenerPorId(id));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<List<ClienteCreditoResponse>> obtenerTodos() {
        return ResponseEntity.ok(clienteCreditoService.listarTodos());
    }

    @GetMapping("/activos")
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<List<ClienteCreditoResponse>> obtenerActivos() {
        return ResponseEntity.ok(clienteCreditoService.listarActivos());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ClienteCreditoResponse> actualizar(
            @PathVariable Long id,
            @Valid @RequestBody ClienteCreditoRequest request) {
        return ResponseEntity.ok(clienteCreditoService.actualizar(id, request));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> cambiarEstado(@PathVariable Long id, @RequestParam Boolean activo) {
        clienteCreditoService.cambiarEstado(id, activo);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/buscar")
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<List<ClienteCreditoResponse>> buscar(@RequestParam String term) {
        return ResponseEntity.ok(clienteCreditoService.buscar(term));
    }
}

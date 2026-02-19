package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.ventacredito.VentaCreditoRequest;
import com.gaswater.gaswater.dto.ventacredito.VentaCreditoResponse;
import com.gaswater.gaswater.service.VentaCreditoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ventas-credito")
@RequiredArgsConstructor
public class VentaCreditoController {

    private final VentaCreditoService ventaCreditoService;

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<VentaCreditoResponse> crear(@Valid @RequestBody VentaCreditoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ventaCreditoService.crear(request));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<VentaCreditoResponse> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(ventaCreditoService.obtenerPorId(id));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<VentaCreditoResponse>> obtenerTodas() {
        return ResponseEntity.ok(ventaCreditoService.listarTodas());
    }

    @GetMapping("/estado/{estado}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<VentaCreditoResponse>> obtenerPorEstado(@PathVariable String estado) {
        return ResponseEntity.ok(ventaCreditoService.listarPorEstado(estado));
    }

    @GetMapping("/cliente/{clienteCreditoId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<VentaCreditoResponse>> obtenerPorCliente(@PathVariable Long clienteCreditoId) {
        return ResponseEntity.ok(ventaCreditoService.listarPorCliente(clienteCreditoId));
    }

    @PatchMapping("/{id}/marcar-pagado")
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<VentaCreditoResponse> marcarComoPagado(@PathVariable Long id) {
        return ResponseEntity.ok(ventaCreditoService.marcarComoPagado(id));
    }

    @GetMapping("/proximas-vencer")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<VentaCreditoResponse>> obtenerProximasAVencer() {
        return ResponseEntity.ok(ventaCreditoService.obtenerProximasAVencer());
    }

    @PostMapping("/{id}/recordatorio")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> registrarRecordatorio(@PathVariable Long id) {
        ventaCreditoService.registrarRecordatorio(id);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/actualizar-vencidos")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> actualizarVencidos() {
        ventaCreditoService.actualizarVencidos();
        return ResponseEntity.ok().build();
    }
}

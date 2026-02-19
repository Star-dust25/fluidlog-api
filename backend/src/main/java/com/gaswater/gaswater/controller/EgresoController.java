package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.egreso.EgresoRequest;
import com.gaswater.gaswater.dto.egreso.EgresoResponse;
import com.gaswater.gaswater.entity.enums.TipoEgreso;
import com.gaswater.gaswater.service.EgresoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/egresos")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class EgresoController {

    private final EgresoService egresoService;

    @PostMapping
    public ResponseEntity<EgresoResponse> crear(@Valid @RequestBody EgresoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(egresoService.crear(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<EgresoResponse> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(egresoService.obtenerPorId(id));
    }

    @GetMapping
    public ResponseEntity<List<EgresoResponse>> obtenerTodos() {
        return ResponseEntity.ok(egresoService.obtenerTodos());
    }

    @GetMapping("/periodo")
    public ResponseEntity<List<EgresoResponse>> obtenerPorPeriodo(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime fin) {
        return ResponseEntity.ok(egresoService.obtenerPorPeriodo(inicio, fin));
    }

    @GetMapping("/tipo/{tipo}")
    public ResponseEntity<List<EgresoResponse>> obtenerPorTipo(@PathVariable TipoEgreso tipo) {
        return ResponseEntity.ok(egresoService.obtenerPorTipo(tipo));
    }

    @GetMapping("/total-periodo")
    public ResponseEntity<BigDecimal> obtenerTotalPorPeriodo(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime fin) {
        return ResponseEntity.ok(egresoService.obtenerTotalPorPeriodo(inicio, fin));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        egresoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

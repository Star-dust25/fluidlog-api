package com.gaswater.gaswater.controller;

import com.gaswater.gaswater.dto.dashboard.DashboardAdminResponse;
import com.gaswater.gaswater.dto.dashboard.DashboardEmpleadoResponse;
import com.gaswater.gaswater.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<DashboardAdminResponse> obtenerDashboardAdmin() {
        return ResponseEntity.ok(dashboardService.obtenerDashboardAdmin());
    }

    @GetMapping("/empleado")
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    public ResponseEntity<DashboardEmpleadoResponse> obtenerDashboardEmpleado() {
        return ResponseEntity.ok(dashboardService.obtenerDashboardEmpleado());
    }
}

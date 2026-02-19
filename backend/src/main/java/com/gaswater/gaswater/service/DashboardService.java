package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.dashboard.DashboardAdminResponse;
import com.gaswater.gaswater.dto.dashboard.DashboardEmpleadoResponse;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final VentaService ventaService;
    private final EgresoService egresoService;
    private final ProductoService productoService;
    private final ClienteRepository clienteRepository;
    private final EmpleadoRepository empleadoRepository;

    @Transactional(readOnly = true)
    public DashboardAdminResponse obtenerDashboardAdmin() {
        LocalDateTime hoy = LocalDate.now().atStartOfDay();
        LocalDateTime finHoy = LocalDate.now().atTime(LocalTime.MAX);
        LocalDateTime inicioMes = LocalDate.now().withDayOfMonth(1).atStartOfDay();
        LocalDateTime finMes = LocalDate.now().withDayOfMonth(LocalDate.now().lengthOfMonth()).atTime(LocalTime.MAX);

        BigDecimal totalVentasMes = ventaService.obtenerTotalPorPeriodo(inicioMes, finMes);
        BigDecimal totalVentasHoy = ventaService.obtenerTotalPorPeriodo(hoy, finHoy);
        BigDecimal totalEgresosMes = egresoService.obtenerTotalPorPeriodo(inicioMes, finMes);
        BigDecimal totalEgresosHoy = egresoService.obtenerTotalPorPeriodo(hoy, finHoy);

        Long cantidadVentasMes = ventaService.obtenerCantidadPorPeriodo(inicioMes, finMes);
        Long cantidadVentasHoy = ventaService.obtenerCantidadPorPeriodo(hoy, finHoy);

        Integer stockBidonesAgua = productoService.obtenerStockPorTipo(TipoProducto.BIDON_AGUA);
        Integer stockBalonesGas = productoService.obtenerStockPorTipo(TipoProducto.BALON_GAS);

        Integer totalClientes = Math.toIntExact(clienteRepository.count());
        Integer totalEmpleados = Math.toIntExact(empleadoRepository.count());

        BigDecimal gananciaMes = totalVentasMes.subtract(totalEgresosMes);
        BigDecimal gananciaHoy = totalVentasHoy.subtract(totalEgresosHoy);

        return DashboardAdminResponse.builder()
                .totalVentasMes(totalVentasMes)
                .totalVentasHoy(totalVentasHoy)
                .totalEgresosMes(totalEgresosMes)
                .totalEgresosHoy(totalEgresosHoy)
                .gananciaMes(gananciaMes)
                .gananciaHoy(gananciaHoy)
                .cantidadVentasMes(cantidadVentasMes)
                .cantidadVentasHoy(cantidadVentasHoy)
                .stockBidonesAgua(stockBidonesAgua)
                .stockBalonesGas(stockBalonesGas)
                .totalClientes(totalClientes)
                .totalEmpleados(totalEmpleados)
                .build();
    }

    @Transactional(readOnly = true)
    public DashboardEmpleadoResponse obtenerDashboardEmpleado() {
        LocalDateTime inicioMes = LocalDate.now().withDayOfMonth(1).atStartOfDay();
        LocalDateTime finMes = LocalDate.now().withDayOfMonth(LocalDate.now().lengthOfMonth()).atTime(LocalTime.MAX);

        BigDecimal totalVentasMes = ventaService.obtenerTotalPorPeriodo(inicioMes, finMes);
        Long cantidadVentasMes = ventaService.obtenerCantidadPorPeriodo(inicioMes, finMes);

        Integer stockBidonesAgua = productoService.obtenerStockPorTipo(TipoProducto.BIDON_AGUA);
        Integer stockBalonesGas = productoService.obtenerStockPorTipo(TipoProducto.BALON_GAS);

        return DashboardEmpleadoResponse.builder()
                .totalVentasMes(totalVentasMes)
                .cantidadVentasMes(cantidadVentasMes)
                .stockBidonesAgua(stockBidonesAgua)
                .stockBalonesGas(stockBalonesGas)
                .build();
    }
}

package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.dashboard.DashboardAdminResponse;
import com.gaswater.gaswater.dto.dashboard.DashboardEmpleadoResponse;
import com.gaswater.gaswater.entity.Usuario;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.EstadoPrestamo;
import com.gaswater.gaswater.entity.enums.TipoMovimientoPrestamo;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

@Service
@RequiredArgsConstructor
public class DashboardService {

        private final VentaService ventaService;
        private final EgresoService egresoService;
        private final ProductoService productoService;
        private final ClienteRepository clienteRepository;
        private final EmpleadoRepository empleadoRepository;
        private final PrestamoEnvaseRepository prestamoEnvaseRepository;
        private final VentaCreditoRepository ventaCreditoRepository;

        @Transactional(readOnly = true)
        public DashboardAdminResponse obtenerDashboardAdmin() {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                Usuario usuario = (Usuario) authentication.getPrincipal();
                Long empresaId = usuario.getEmpresa().getId();
                LocalDateTime[] hoy = periodoHoy();
                LocalDateTime[] mes = periodoMes();

                BigDecimal totalVentasMes = ventaService.obtenerTotalPorPeriodo(mes[0], mes[1])
                                .add(ventaCreditoRepository.getTotalPagadasPorPeriodo(mes[0], mes[1], empresaId));
                BigDecimal totalVentasHoy = ventaService.obtenerTotalPorPeriodo(hoy[0], hoy[1])
                                .add(ventaCreditoRepository.getTotalPagadasPorPeriodo(hoy[0], hoy[1], empresaId));
                Long cantidadVentasMes = ventaService.obtenerCantidadPorPeriodo(mes[0], mes[1])
                                + ventaCreditoRepository.getCountPagadasPorPeriodo(mes[0], mes[1], empresaId);
                Long cantidadVentasHoy = ventaService.obtenerCantidadPorPeriodo(hoy[0], hoy[1])
                                + ventaCreditoRepository.getCountPagadasPorPeriodo(hoy[0], hoy[1], empresaId);
                BigDecimal totalEgresosMes = egresoService.obtenerTotalPorPeriodo(mes[0], mes[1]);
                BigDecimal totalEgresosHoy = egresoService.obtenerTotalPorPeriodo(hoy[0], hoy[1]);

                return DashboardAdminResponse.builder()
                                .totalVentasMes(totalVentasMes)
                                .totalVentasHoy(totalVentasHoy)
                                .totalEgresosMes(totalEgresosMes)
                                .totalEgresosHoy(totalEgresosHoy)
                                .gananciaMes(totalVentasMes.subtract(totalEgresosMes))
                                .gananciaHoy(totalVentasHoy.subtract(totalEgresosHoy))
                                .cantidadVentasMes(cantidadVentasMes)
                                .cantidadVentasHoy(cantidadVentasHoy)
                                .stockBidonesAgua(productoService.obtenerStockPorTipo(TipoProducto.BIDON_AGUA))
                                .stockBalonesGas(productoService.obtenerStockPorTipo(TipoProducto.BALON_GAS))
                                .stockListoParaVenta(productoService.obtenerStockPorEstado(EstadoProducto.CARGA))
                                .stockVacio(productoService.obtenerStockPorEstado(EstadoProducto.VACIO))
                                .totalClientes(Math.toIntExact(clienteRepository.countByEmpresaId(empresaId)))
                                .totalEmpleados(Math.toIntExact(empleadoRepository.countByEmpresaId(empresaId)))
                                .envasesPrestados(Math.toIntExact(prestamoEnvaseRepository
                                                .countByEstadoAndTipoMovimientoAndEmpresaId(
                                                                EstadoPrestamo.PENDIENTE,
                                                                TipoMovimientoPrestamo.DAMOS_PRESTADO,
                                                                empresaId)))
                                .build();
        }

        @Transactional(readOnly = true)
        public DashboardEmpleadoResponse obtenerDashboardEmpleado() {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                Long usuarioId = ((Usuario) authentication.getPrincipal()).getId();
                Long empresaId = ((Usuario) authentication.getPrincipal()).getEmpresa().getId();

                LocalDateTime[] hoy = periodoHoy();
                LocalDateTime[] mes = periodoMes();

                BigDecimal totalVentasHoy = ventaService.obtenerTotalPorPeriodoYUsuario(usuarioId, hoy[0], hoy[1])
                                .add(ventaCreditoRepository.getTotalPagadasPorPeriodoYUsuario(usuarioId,
                                                hoy[0], hoy[1], empresaId));
                Long cantidadVentasHoy = ventaService.obtenerCantidadPorPeriodoYUsuario(usuarioId, hoy[0], hoy[1])
                                + ventaCreditoRepository.getCountPagadasPorPeriodoYUsuario(usuarioId, hoy[0],
                                                hoy[1], empresaId);
                BigDecimal totalVentasMes = ventaService.obtenerTotalPorPeriodoYUsuario(usuarioId, mes[0], mes[1])
                                .add(ventaCreditoRepository.getTotalPagadasPorPeriodoYUsuario(usuarioId,
                                                mes[0], mes[1], empresaId));
                Long cantidadVentasMes = ventaService.obtenerCantidadPorPeriodoYUsuario(usuarioId, mes[0], mes[1])
                                + ventaCreditoRepository.getCountPagadasPorPeriodoYUsuario(usuarioId, mes[0],
                                                mes[1], empresaId);

                return DashboardEmpleadoResponse.builder()
                                .totalVentasHoy(totalVentasHoy)
                                .cantidadVentasHoy(cantidadVentasHoy)
                                .totalVentasMes(totalVentasMes)
                                .cantidadVentasMes(cantidadVentasMes)
                                .stockListoParaVenta(productoService.obtenerStockPorEstado(EstadoProducto.CARGA))
                                .stockBidonesAgua(productoService.obtenerStockPorTipo(TipoProducto.BIDON_AGUA))
                                .stockBalonesGas(productoService.obtenerStockPorTipo(TipoProducto.BALON_GAS))
                                .build();
        }

        private LocalDateTime[] periodoHoy() {
                LocalDate hoy = LocalDate.now(ZoneId.of("America/Lima"));
                return new LocalDateTime[] { hoy.atStartOfDay(), hoy.atTime(LocalTime.MAX) };
        }

        private LocalDateTime[] periodoMes() {
                LocalDate hoy = LocalDate.now(ZoneId.of("America/Lima"));
                return new LocalDateTime[] {
                                hoy.withDayOfMonth(1).atStartOfDay(),
                                hoy.withDayOfMonth(hoy.lengthOfMonth()).atTime(LocalTime.MAX)
                };
        }
}

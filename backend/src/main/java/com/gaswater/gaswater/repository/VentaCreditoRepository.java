package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.VentaCredito;
import com.gaswater.gaswater.entity.enums.EstadoCredito;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VentaCreditoRepository extends JpaRepository<VentaCredito, Long> {

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "clienteCredito", "usuarioRegistro" })
        @Query("SELECT vc FROM VentaCredito vc ORDER BY vc.fechaVenta DESC")
        List<VentaCredito> findAllWithDetails();

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "clienteCredito", "usuarioRegistro" })
        @Query("SELECT vc FROM VentaCredito vc WHERE vc.id = :id")
        Optional<VentaCredito> findByIdWithDetails(@Param("id") Long id);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "clienteCredito", "usuarioRegistro" })
        @Query("SELECT vc FROM VentaCredito vc WHERE vc.estado = :estado ORDER BY vc.fechaVenta DESC")
        List<VentaCredito> findByEstado(@Param("estado") EstadoCredito estado);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "clienteCredito", "usuarioRegistro" })
        @Query("SELECT vc FROM VentaCredito vc WHERE vc.clienteCredito.id = :clienteCreditoId ORDER BY vc.fechaVenta DESC")
        List<VentaCredito> findByClienteCreditoIdOrderByFechaVentaDesc(
                        @Param("clienteCreditoId") Long clienteCreditoId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "clienteCredito", "usuarioRegistro" })
        @Query("SELECT vc FROM VentaCredito vc WHERE vc.estado = 'PENDIENTE' " +
                        "AND (vc.fechaVencimiento = :fecha OR vc.fechaVencimiento = :fechaTresDias) " +
                        "ORDER BY vc.fechaVencimiento ASC")
        List<VentaCredito> findProximasAVencer(
                        @Param("fecha") LocalDate fecha,
                        @Param("fechaTresDias") LocalDate fechaTresDias);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "clienteCredito", "usuarioRegistro" })
        @Query("SELECT vc FROM VentaCredito vc WHERE vc.usuarioRegistro.id = :usuarioId ORDER BY vc.fechaVenta DESC")
        List<VentaCredito> findByUsuarioRegistroId(@Param("usuarioId") Long usuarioId);

        @Query("SELECT COALESCE(SUM(vc.montoTotal), 0) FROM VentaCredito vc WHERE vc.usuarioRegistro.id = :usuarioId " +
                        "AND vc.fechaVenta BETWEEN :inicio AND :fin")
        BigDecimal getTotalPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COUNT(vc) FROM VentaCredito vc WHERE vc.usuarioRegistro.id = :usuarioId " +
                        "AND vc.fechaVenta BETWEEN :inicio AND :fin")
        Long getCountPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COALESCE(SUM(vc.montoTotal), 0) FROM VentaCredito vc " +
                        "WHERE vc.estado = 'PAGADO' " +
                        "AND vc.fechaPago BETWEEN :inicio AND :fin")
        BigDecimal getTotalPagadasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COUNT(vc) FROM VentaCredito vc " +
                        "WHERE vc.estado = 'PAGADO' " +
                        "AND vc.fechaPago BETWEEN :inicio AND :fin")
        Long getCountPagadasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COALESCE(SUM(vc.montoTotal), 0) FROM VentaCredito vc " +
                        "WHERE vc.usuarioRegistro.id = :usuarioId " +
                        "AND vc.estado = 'PAGADO' " +
                        "AND vc.fechaPago BETWEEN :inicio AND :fin")
        BigDecimal getTotalPagadasPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COUNT(vc) FROM VentaCredito vc " +
                        "WHERE vc.usuarioRegistro.id = :usuarioId " +
                        "AND vc.estado = 'PAGADO' " +
                        "AND vc.fechaPago BETWEEN :inicio AND :fin")
        Long getCountPagadasPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);
}

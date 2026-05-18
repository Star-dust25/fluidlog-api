package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Venta;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VentaRepository extends JpaRepository<Venta, Long> {

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.empresa.id = :empresaId ORDER BY v.fechaVenta DESC")
        List<Venta> findAllWithDetails(@Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.id = :id AND v.empresa.id = :empresaId")
        Optional<Venta> findByIdWithDetails(@Param("id") Long id, @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.cliente.id = :clienteId AND v.empresa.id = :empresaId ORDER BY v.fechaVenta DESC")
        List<Venta> findByClienteId(@Param("clienteId") Long clienteId, @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.usuario.id = :usuarioId AND v.empresa.id = :empresaId ORDER BY v.fechaVenta DESC")
        List<Venta> findByUsuarioId(@Param("usuarioId") Long usuarioId, @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.empresa.id = :empresaId AND v.fechaVenta BETWEEN :inicio AND :fin ORDER BY v.fechaVenta DESC")
        List<Venta> findByFechaVentaBetween(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT SUM(v.total) FROM Venta v WHERE v.empresa.id = :empresaId AND v.fechaVenta BETWEEN :inicio AND :fin")
        BigDecimal getTotalVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT COUNT(v) FROM Venta v WHERE v.empresa.id = :empresaId AND v.fechaVenta BETWEEN :inicio AND :fin")
        Long getCountVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT SUM(v.total) FROM Venta v WHERE v.usuario.id = :usuarioId " +
                        "AND v.empresa.id = :empresaId AND v.fechaVenta BETWEEN :inicio AND :fin")
        BigDecimal getTotalVentasPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT COUNT(v) FROM Venta v WHERE v.usuario.id = :usuarioId " +
                        "AND v.empresa.id = :empresaId AND v.fechaVenta BETWEEN :inicio AND :fin")
        Long getCountVentasPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.cliente.id = :clienteId " +
                        "AND v.empresa.id = :empresaId AND v.fechaVenta BETWEEN :inicio AND :fin ORDER BY v.fechaVenta DESC")
        List<Venta> findVentasByClienteAndPeriodo(@Param("clienteId") Long clienteId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT DISTINCT v FROM Venta v " +
                        "WHERE v.empresa.id = :empresaId AND EXISTS (SELECT 1 FROM DetalleVenta dv WHERE dv.venta = v AND dv.producto.id = :productoId) "
                        +
                        "ORDER BY v.fechaVenta DESC")
        List<Venta> findByProductoId(@Param("productoId") Long productoId, @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT DISTINCT v FROM Venta v " +
                        "WHERE v.empresa.id = :empresaId " +
                        "AND (:usuarioId IS NULL OR v.usuario.id = :usuarioId) " +
                        "AND (:clienteId IS NULL OR v.cliente.id = :clienteId) " +
                        "AND (:productoId IS NULL OR EXISTS (" +
                        "  SELECT 1 FROM DetalleVenta dv WHERE dv.venta = v AND dv.producto.id = :productoId)) " +
                        "AND (:inicio IS NULL OR v.fechaVenta >= :inicio) " +
                        "AND (:fin IS NULL OR v.fechaVenta <= :fin) " +
                        "ORDER BY v.fechaVenta DESC")
        List<Venta> buscarConFiltros(
                        @Param("empresaId") Long empresaId,
                        @Param("usuarioId") Long usuarioId,
                        @Param("clienteId") Long clienteId,
                        @Param("productoId") Long productoId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);
}

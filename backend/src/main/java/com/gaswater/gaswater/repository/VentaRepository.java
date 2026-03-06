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
        @Query("SELECT v FROM Venta v ORDER BY v.fechaVenta DESC")
        List<Venta> findAllWithDetails();

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.id = :id")
        Optional<Venta> findByIdWithDetails(@Param("id") Long id);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.cliente.id = :clienteId ORDER BY v.fechaVenta DESC")
        List<Venta> findByClienteId(@Param("clienteId") Long clienteId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.usuario.id = :usuarioId ORDER BY v.fechaVenta DESC")
        List<Venta> findByUsuarioId(@Param("usuarioId") Long usuarioId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.fechaVenta BETWEEN :inicio AND :fin ORDER BY v.fechaVenta DESC")
        List<Venta> findByFechaVentaBetween(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT SUM(v.total) FROM Venta v WHERE v.fechaVenta BETWEEN :inicio AND :fin")
        BigDecimal getTotalVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COUNT(v) FROM Venta v WHERE v.fechaVenta BETWEEN :inicio AND :fin")
        Long getCountVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT SUM(v.total) FROM Venta v WHERE v.usuario.id = :usuarioId " +
                        "AND v.fechaVenta BETWEEN :inicio AND :fin")
        BigDecimal getTotalVentasPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COUNT(v) FROM Venta v WHERE v.usuario.id = :usuarioId " +
                        "AND v.fechaVenta BETWEEN :inicio AND :fin")
        Long getCountVentasPorPeriodoYUsuario(@Param("usuarioId") Long usuarioId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT v FROM Venta v WHERE v.cliente.id = :clienteId " +
                        "AND v.fechaVenta BETWEEN :inicio AND :fin ORDER BY v.fechaVenta DESC")
        List<Venta> findVentasByClienteAndPeriodo(@Param("clienteId") Long clienteId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT DISTINCT v FROM Venta v " +
                        "WHERE EXISTS (SELECT 1 FROM DetalleVenta dv WHERE dv.venta = v AND dv.producto.id = :productoId) "
                        +
                        "ORDER BY v.fechaVenta DESC")
        List<Venta> findByProductoId(@Param("productoId") Long productoId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "cliente", "usuario" })
        @Query("SELECT DISTINCT v FROM Venta v " +
                        "WHERE (:usuarioId IS NULL OR v.usuario.id = :usuarioId) " +
                        "AND (:clienteId IS NULL OR v.cliente.id = :clienteId) " +
                        "AND (:productoId IS NULL OR EXISTS (" +
                        "  SELECT 1 FROM DetalleVenta dv WHERE dv.venta = v AND dv.producto.id = :productoId)) " +
                        "AND (:inicio IS NULL OR v.fechaVenta >= :inicio) " +
                        "AND (:fin IS NULL OR v.fechaVenta <= :fin) " +
                        "ORDER BY v.fechaVenta DESC")
        List<Venta> buscarConFiltros(
                        @Param("usuarioId") Long usuarioId,
                        @Param("clienteId") Long clienteId,
                        @Param("productoId") Long productoId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);
}

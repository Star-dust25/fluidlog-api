package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Venta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface VentaRepository extends JpaRepository<Venta, Long> {

        List<Venta> findByClienteId(Long clienteId);

        List<Venta> findByUsuarioId(Long usuarioId);

        List<Venta> findByFechaVentaBetween(LocalDateTime inicio, LocalDateTime fin);

        @Query("SELECT v FROM Venta v WHERE v.fechaVenta BETWEEN :inicio AND :fin ORDER BY v.fechaVenta DESC")
        List<Venta> findVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT SUM(v.total) FROM Venta v WHERE v.fechaVenta BETWEEN :inicio AND :fin")
        BigDecimal getTotalVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT COUNT(v) FROM Venta v WHERE v.fechaVenta BETWEEN :inicio AND :fin")
        Long getCountVentasPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT v FROM Venta v WHERE v.cliente.id = :clienteId " +
                        "AND v.fechaVenta BETWEEN :inicio AND :fin")
        List<Venta> findVentasByClienteAndPeriodo(@Param("clienteId") Long clienteId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin);

        @Query("SELECT DISTINCT v FROM Venta v JOIN v.detalles d WHERE d.producto.id = :productoId")
        List<Venta> findByProductoId(@Param("productoId") Long productoId);

        @Query("SELECT DISTINCT v FROM Venta v JOIN v.detalles d " +
                        "WHERE (:usuarioId IS NULL OR v.usuario.id = :usuarioId) " +
                        "AND (:clienteId IS NULL OR v.cliente.id = :clienteId) " +
                        "AND (:productoId IS NULL OR d.producto.id = :productoId) " +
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

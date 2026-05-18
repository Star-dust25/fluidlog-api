package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.DetalleVenta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;

public interface DetalleVentaRepository extends JpaRepository<DetalleVenta, Long> {

        List<DetalleVenta> findByVentaIdAndEmpresaId(Long ventaId, Long empresaId);

        List<DetalleVenta> findByProductoIdAndEmpresaId(Long productoId, Long empresaId);

        @Query("SELECT dv FROM DetalleVenta dv WHERE dv.empresa.id = :empresaId AND dv.venta.fechaVenta BETWEEN :inicio AND :fin")
        List<DetalleVenta> findDetallesByPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT SUM(dv.cantidad) FROM DetalleVenta dv " +
                        "WHERE dv.producto.id = :productoId AND dv.empresa.id = :empresaId " +
                        "AND dv.venta.fechaVenta BETWEEN :inicio AND :fin")
        Integer getCantidadVendidaPorProductoYPeriodo(@Param("productoId") Long productoId,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);
}
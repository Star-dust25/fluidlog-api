package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Producto;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long> {

        List<Producto> findByActivoTrue();

        List<Producto> findByTipoAndActivoTrue(TipoProducto tipo);

        List<Producto> findByEstadoAndActivoTrue(EstadoProducto estado);

        List<Producto> findByTipoAndEstadoAndActivoTrue(TipoProducto tipo, EstadoProducto estado);

        List<Producto> findByStockActualLessThanAndActivoTrue(Integer stockMinimo);

        @Query("SELECT p FROM Producto p WHERE p.activo = true " +
                        "AND p.fechaIngreso BETWEEN :fechaInicio AND :fechaFin " +
                        "ORDER BY p.fechaIngreso DESC")
        List<Producto> findByActivoTrueAndFechaIngresoBetween(
                        @Param("fechaInicio") LocalDateTime fechaInicio,
                        @Param("fechaFin") LocalDateTime fechaFin);

        boolean existsByNombreIgnoreCaseAndTipoAndActivoTrue(String nombre, TipoProducto tipo);

        @Query("SELECT p FROM Producto p WHERE p.tipo = :tipo AND p.nombre = :nombre " +
                        "AND p.estado = :estado AND p.activo = true")
        Optional<Producto> findEquivalentePorTipoNombreYEstado(
                        @Param("tipo") TipoProducto tipo,
                        @Param("nombre") String nombre,
                        @Param("estado") EstadoProducto estado);

        @Query("SELECT COALESCE(SUM(p.stockActual), 0) FROM Producto p " +
                        "WHERE p.tipo = :tipo AND p.estado = :estado AND p.activo = true")
        Integer getStockTotalByTipoAndEstado(
                        @Param("tipo") TipoProducto tipo,
                        @Param("estado") EstadoProducto estado);
}

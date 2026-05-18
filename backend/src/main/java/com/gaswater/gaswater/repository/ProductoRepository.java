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

        Optional<Producto> findByIdAndEmpresaId(Long id, Long empresaId);

        List<Producto> findByActivoTrueAndEmpresaId(Long empresaId);

        List<Producto> findByEmpresaId(Long empresaId);

        List<Producto> findByTipoAndActivoTrueAndEmpresaId(TipoProducto tipo, Long empresaId);

        List<Producto> findByEstadoAndActivoTrueAndEmpresaId(EstadoProducto estado, Long empresaId);

        List<Producto> findByTipoAndEstadoAndActivoTrueAndEmpresaId(TipoProducto tipo, EstadoProducto estado,
                        Long empresaId);

        List<Producto> findByStockActualLessThanAndActivoTrueAndEmpresaId(Integer stockMinimo, Long empresaId);

        @Query("SELECT p FROM Producto p WHERE p.activo = true AND p.empresa.id = :empresaId " +
                        "AND p.fechaIngreso BETWEEN :fechaInicio AND :fechaFin " +
                        "ORDER BY p.fechaIngreso DESC")
        List<Producto> findByActivoTrueAndFechaIngresoBetween(
                        @Param("fechaInicio") LocalDateTime fechaInicio,
                        @Param("fechaFin") LocalDateTime fechaFin,
                        @Param("empresaId") Long empresaId);

        boolean existsByNombreIgnoreCaseAndTipoAndActivoTrueAndEmpresaId(String nombre, TipoProducto tipo,
                        Long empresaId);

        @Query("SELECT p FROM Producto p WHERE p.tipo = :tipo AND p.nombre = :nombre " +
                        "AND p.estado = :estado AND p.activo = true AND p.empresa.id = :empresaId")
        Optional<Producto> findEquivalentePorTipoNombreYEstado(
                        @Param("tipo") TipoProducto tipo,
                        @Param("nombre") String nombre,
                        @Param("estado") EstadoProducto estado,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT COALESCE(SUM(p.stockActual), 0) FROM Producto p " +
                        "WHERE p.tipo = :tipo AND p.estado = :estado AND p.activo = true AND p.empresa.id = :empresaId")
        Integer getStockTotalByTipoAndEstado(
                        @Param("tipo") TipoProducto tipo,
                        @Param("estado") EstadoProducto estado,
                        @Param("empresaId") Long empresaId);
}

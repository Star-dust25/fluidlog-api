package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Egreso;
import com.gaswater.gaswater.entity.enums.TipoEgreso;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface EgresoRepository extends JpaRepository<Egreso, Long> {

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.productoOrigen", "proveedor",
                        "empleado", "usuarioRegistro" })
        @Query("SELECT e FROM Egreso e WHERE e.empresa.id = :empresaId ORDER BY e.fechaEgreso DESC")
        List<Egreso> findAllWithDetails(@Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.productoOrigen", "proveedor",
                        "empleado", "usuarioRegistro" })
        @Query("SELECT e FROM Egreso e WHERE e.id = :id AND e.empresa.id = :empresaId")
        Optional<Egreso> findByIdWithDetails(@Param("id") Long id, @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.productoOrigen", "proveedor",
                        "empleado", "usuarioRegistro" })
        @Query("SELECT e FROM Egreso e WHERE e.empresa.id = :empresaId AND e.fechaEgreso BETWEEN :inicio AND :fin ORDER BY e.fechaEgreso DESC")
        List<Egreso> findByFechaEgresoBetween(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.productoOrigen", "proveedor",
                        "empleado", "usuarioRegistro" })
        @Query("SELECT e FROM Egreso e WHERE e.tipo = :tipo AND e.empresa.id = :empresaId ORDER BY e.fechaEgreso DESC")
        List<Egreso> findByTipo(@Param("tipo") TipoEgreso tipo, @Param("empresaId") Long empresaId);

        @Query("SELECT SUM(e.monto) FROM Egreso e WHERE e.empresa.id = :empresaId AND e.fechaEgreso BETWEEN :inicio AND :fin")
        BigDecimal getTotalEgresosPorPeriodo(@Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.productoOrigen", "proveedor",
                        "empleado", "usuarioRegistro" })
        @Query("SELECT e FROM Egreso e WHERE e.tipo = :tipo " +
                        "AND e.empresa.id = :empresaId AND e.fechaEgreso BETWEEN :inicio AND :fin ORDER BY e.fechaEgreso DESC")
        List<Egreso> findEgresosByTipoAndPeriodo(@Param("tipo") TipoEgreso tipo,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);

        @Query("SELECT SUM(e.monto) FROM Egreso e WHERE e.tipo = :tipo " +
                        "AND e.empresa.id = :empresaId AND e.fechaEgreso BETWEEN :inicio AND :fin")
        BigDecimal getTotalEgresosByTipoYPeriodo(@Param("tipo") TipoEgreso tipo,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fin") LocalDateTime fin,
                        @Param("empresaId") Long empresaId);
}

package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Egreso;
import com.gaswater.gaswater.entity.enums.TipoEgreso;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface EgresoRepository extends JpaRepository<Egreso, Long> {

    List<Egreso> findByFechaEgresoBetween(LocalDateTime inicio, LocalDateTime fin);

    List<Egreso> findByTipo(TipoEgreso tipo);

    @Query("SELECT e FROM Egreso e WHERE e.fechaEgreso BETWEEN :inicio AND :fin ORDER BY e.fechaEgreso DESC")
    List<Egreso> findEgresosPorPeriodo(@Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin);

    @Query("SELECT SUM(e.monto) FROM Egreso e WHERE e.fechaEgreso BETWEEN :inicio AND :fin")
    BigDecimal getTotalEgresosPorPeriodo(@Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin);

    @Query("SELECT e FROM Egreso e WHERE e.tipo = :tipo " +
            "AND e.fechaEgreso BETWEEN :inicio AND :fin")
    List<Egreso> findEgresosByTipoAndPeriodo(@Param("tipo") TipoEgreso tipo,
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin);

    @Query("SELECT SUM(e.monto) FROM Egreso e WHERE e.tipo = :tipo " +
            "AND e.fechaEgreso BETWEEN :inicio AND :fin")
    BigDecimal getTotalEgresosByTipoYPeriodo(@Param("tipo") TipoEgreso tipo,
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin);
}

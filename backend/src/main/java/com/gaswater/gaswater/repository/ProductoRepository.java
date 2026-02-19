package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Producto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ProductoRepository extends JpaRepository<Producto, Long> {

    List<Producto> findByActivoTrue();

    List<Producto> findByTipoAndActivoTrue(TipoProducto tipo);

    List<Producto> findByStockActualLessThanAndActivoTrue(Integer stockMinimo);

    @Query("SELECT p FROM Producto p WHERE p.activo = true AND p.fechaIngreso BETWEEN :fechaInicio AND :fechaFin ORDER BY p.fechaIngreso DESC")
    List<Producto> findByActivoTrueAndFechaIngresoBetween(@Param("fechaInicio") LocalDateTime fechaInicio,
            @Param("fechaFin") LocalDateTime fechaFin);
}

package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.VentaCredito;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface VentaCreditoRepository extends JpaRepository<VentaCredito, Long> {

    List<VentaCredito> findByEstado(VentaCredito.EstadoCredito estado);

    @Query("SELECT vc FROM VentaCredito vc WHERE vc.estado = 'PENDIENTE' " +
            "AND (vc.fechaVencimiento = :fecha OR " +
            "vc.fechaVencimiento = :fechaTresDias)")
    List<VentaCredito> findProximasAVencer(
            @Param("fecha") LocalDate fecha,
            @Param("fechaTresDias") LocalDate fechaTresDias);

    List<VentaCredito> findByClienteCreditoIdOrderByFechaVentaDesc(Long clienteCreditoId);
}

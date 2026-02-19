package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.DetalleVentaCredito;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DetalleVentaCreditoRepository extends JpaRepository<DetalleVentaCredito, Long> {
}

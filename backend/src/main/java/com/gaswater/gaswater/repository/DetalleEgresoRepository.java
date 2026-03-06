package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.DetalleEgreso;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DetalleEgresoRepository extends JpaRepository<DetalleEgreso, Long> {

    List<DetalleEgreso> findByEgresoId(Long egresoId);
}
package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.ClienteCredito;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ClienteCreditoRepository extends JpaRepository<ClienteCredito, Long> {

    List<ClienteCredito> findByActivoTrue();

    List<ClienteCredito> findByNombreContainingIgnoreCaseOrTelefonoContaining(String nombre, String telefono);
}

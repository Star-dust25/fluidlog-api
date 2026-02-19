package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.ClienteCredito;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClienteCreditoRepository extends JpaRepository<ClienteCredito, Long> {

    List<ClienteCredito> findByActivoTrue();

    List<ClienteCredito> findByNombreContainingIgnoreCaseOrTelefonoContaining(String nombre, String telefono);
}

package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.ClienteCredito;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClienteCreditoRepository extends JpaRepository<ClienteCredito, Long> {

    List<ClienteCredito> findByActivoTrueAndEmpresaId(Long empresaId);

    @Query("SELECT c FROM ClienteCredito c WHERE c.empresa.id = :empresaId AND " +
            "(LOWER(c.nombre) LIKE LOWER(CONCAT('%', :termino, '%')) " +
            "OR c.telefono LIKE CONCAT('%', :termino, '%'))")
    List<ClienteCredito> searchByNombreOrTelefono(@Param("empresaId") Long empresaId,
            @Param("termino") String termino);

    Optional<ClienteCredito> findByIdAndEmpresaId(Long id, Long empresaId);

    List<ClienteCredito> findByEmpresaId(Long empresaId);
}

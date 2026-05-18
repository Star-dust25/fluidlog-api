package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    Optional<Cliente> findByIdAndEmpresaId(Long id, Long empresaId);

    Optional<Cliente> findByDniAndEmpresaId(String dni, Long empresaId);

    boolean existsByDniAndEmpresaId(String dni, Long empresaId);

    boolean existsByEmailAndEmpresaId(String email, Long empresaId);

    List<Cliente> findByActivoTrueAndEmpresaId(Long empresaId);

    List<Cliente> findByEmpresaId(Long empresaId);

    long countByEmpresaId(Long empresaId);

    @Query("SELECT c FROM Cliente c WHERE c.empresa.id = :empresaId AND " +
            "(LOWER(c.nombres) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(c.apellidoPaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(c.apellidoMaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR c.dni LIKE CONCAT('%', :searchTerm, '%'))")
    List<Cliente> searchClientes(@Param("empresaId") Long empresaId, @Param("searchTerm") String searchTerm);
}
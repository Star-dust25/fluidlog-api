package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    Optional<Cliente> findByDni(String dni);

    boolean existsByDni(String dni);

    boolean existsByEmail(String email);

    List<Cliente> findByActivoTrue();

    @Query("SELECT c FROM Cliente c WHERE LOWER(c.nombres) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(c.apellidoPaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(c.apellidoMaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR c.dni LIKE CONCAT('%', :searchTerm, '%')")
    List<Cliente> searchClientes(@Param("searchTerm") String searchTerm);
}
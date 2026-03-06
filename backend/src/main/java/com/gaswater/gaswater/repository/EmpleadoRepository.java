package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Empleado;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface EmpleadoRepository extends JpaRepository<Empleado, Long> {

    Optional<Empleado> findByDni(String dni);

    boolean existsByDni(String dni);

    boolean existsByEmail(String email);

    List<Empleado> findByActivoTrue();

    @Query("SELECT e FROM Empleado e WHERE LOWER(e.nombres) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(e.apellidoPaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(e.apellidoMaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR e.dni LIKE CONCAT('%', :searchTerm, '%')")
    List<Empleado> searchEmpleados(@Param("searchTerm") String searchTerm);
}

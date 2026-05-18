package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Empleado;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface EmpleadoRepository extends JpaRepository<Empleado, Long> {

    Optional<Empleado> findByIdAndEmpresaId(Long id, Long empresaId);

    Optional<Empleado> findByDniAndEmpresaId(String dni, Long empresaId);

    boolean existsByDniAndEmpresaId(String dni, Long empresaId);

    boolean existsByEmailAndEmpresaId(String email, Long empresaId);

    List<Empleado> findByActivoTrueAndEmpresaId(Long empresaId);

    List<Empleado> findByEmpresaId(Long empresaId);

    long countByEmpresaId(Long empresaId);

    @Query("SELECT e FROM Empleado e WHERE e.empresa.id = :empresaId AND " +
            "(LOWER(e.nombres) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(e.apellidoPaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR LOWER(e.apellidoMaterno) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
            "OR e.dni LIKE CONCAT('%', :searchTerm, '%'))")
    List<Empleado> searchEmpleados(@Param("empresaId") Long empresaId, @Param("searchTerm") String searchTerm);
}

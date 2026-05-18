package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Proveedor;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ProveedorRepository extends JpaRepository<Proveedor, Long> {

    List<Proveedor> findByNombreContainingIgnoreCaseAndEmpresaId(String nombre, Long empresaId);

    boolean existsByNombreIgnoreCaseAndEmpresaId(String nombre, Long empresaId);

    Optional<Proveedor> findByIdAndEmpresaId(Long id, Long empresaId);

    List<Proveedor> findByEmpresaId(Long empresaId);
}

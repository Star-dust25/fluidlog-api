package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Empresa;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmpresaRepository extends JpaRepository<Empresa, Long> {
}

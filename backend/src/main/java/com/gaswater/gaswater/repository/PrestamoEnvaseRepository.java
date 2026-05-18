package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.PrestamoEnvase;
import com.gaswater.gaswater.entity.enums.EstadoPrestamo;
import com.gaswater.gaswater.entity.enums.TipoEntidadPrestamo;
import com.gaswater.gaswater.entity.enums.TipoMovimientoPrestamo;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface PrestamoEnvaseRepository extends JpaRepository<PrestamoEnvase, Long> {

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.empresa.id = :empresaId ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findAllWithDetails(@Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.id = :id AND p.empresa.id = :empresaId")
        Optional<PrestamoEnvase> findByIdWithDetails(@Param("id") Long id, @Param("empresaId") Long empresaId);

        Optional<PrestamoEnvase> findByIdAndEmpresaId(Long id, Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.estado = :estado AND p.empresa.id = :empresaId ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByEstado(@Param("estado") EstadoPrestamo estado, @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.tipoEntidad = :tipoEntidad AND p.empresa.id = :empresaId ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByTipoEntidad(@Param("tipoEntidad") TipoEntidadPrestamo tipoEntidad,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.tipoMovimiento = :tipoMovimiento AND p.empresa.id = :empresaId ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByTipoMovimiento(@Param("tipoMovimiento") TipoMovimientoPrestamo tipoMovimiento,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.empresa.id = :empresaId AND LOWER(p.nombreEntidad) LIKE LOWER(CONCAT('%', :nombre, '%')) "
                        +
                        "ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByNombreEntidadContainingIgnoreCase(@Param("nombre") String nombre,
                        @Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.estado = 'PENDIENTE' AND p.empresa.id = :empresaId ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findPendientes(@Param("empresaId") Long empresaId);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.estado = :estado AND p.tipoMovimiento = :tipoMovimiento " +
                        "AND p.empresa.id = :empresaId ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByEstadoAndTipoMovimiento(
                        @Param("estado") EstadoPrestamo estado,
                        @Param("tipoMovimiento") TipoMovimientoPrestamo tipoMovimiento,
                        @Param("empresaId") Long empresaId);

        long countByEstadoAndTipoMovimientoAndEmpresaId(EstadoPrestamo estado, TipoMovimientoPrestamo tipoMovimiento,
                        Long empresaId);
}

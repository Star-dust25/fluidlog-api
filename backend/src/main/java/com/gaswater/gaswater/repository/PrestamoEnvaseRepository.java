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
        @Query("SELECT p FROM PrestamoEnvase p ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findAllWithDetails();

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.id = :id")
        Optional<PrestamoEnvase> findByIdWithDetails(@Param("id") Long id);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.estado = :estado ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByEstado(@Param("estado") EstadoPrestamo estado);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.tipoEntidad = :tipoEntidad ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByTipoEntidad(@Param("tipoEntidad") TipoEntidadPrestamo tipoEntidad);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.tipoMovimiento = :tipoMovimiento ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByTipoMovimiento(@Param("tipoMovimiento") TipoMovimientoPrestamo tipoMovimiento);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE LOWER(p.nombreEntidad) LIKE LOWER(CONCAT('%', :nombre, '%')) " +
                        "ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByNombreEntidadContainingIgnoreCase(@Param("nombre") String nombre);

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.estado = 'PENDIENTE' ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findPendientes();

        @EntityGraph(attributePaths = { "producto", "usuarioRegistro" })
        @Query("SELECT p FROM PrestamoEnvase p WHERE p.estado = :estado AND p.tipoMovimiento = :tipoMovimiento " +
                        "ORDER BY p.fechaPrestamo DESC")
        List<PrestamoEnvase> findByEstadoAndTipoMovimiento(
                        @Param("estado") EstadoPrestamo estado,
                        @Param("tipoMovimiento") TipoMovimientoPrestamo tipoMovimiento);

        long countByEstadoAndTipoMovimiento(EstadoPrestamo estado, TipoMovimientoPrestamo tipoMovimiento);
}

package com.gaswater.gaswater.repository;

import com.gaswater.gaswater.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    @Query("SELECT u FROM Usuario u JOIN FETCH u.persona JOIN FETCH u.empresa WHERE u.username = :username")
    Optional<Usuario> findByUsernameWithPersona(@Param("username") String username);

    Optional<Usuario> findByUsername(String username);

    boolean existsByUsername(String username);

    Optional<Usuario> findByPersonaId(Long personaId);

    Optional<Usuario> findByPersonaIdAndEmpresaId(Long personaId, Long empresaId);
}

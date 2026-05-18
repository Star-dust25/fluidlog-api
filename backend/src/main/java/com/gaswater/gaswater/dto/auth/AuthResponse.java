package com.gaswater.gaswater.dto.auth;

import com.gaswater.gaswater.entity.enums.Rol;
import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class AuthResponse {

    String token;

    @Builder.Default
    String tipo = "Bearer";

    Long usuarioId;
    String username;
    Rol rol;
    Long personaId;
    String nombreCompleto;
    Long empresaId;
}

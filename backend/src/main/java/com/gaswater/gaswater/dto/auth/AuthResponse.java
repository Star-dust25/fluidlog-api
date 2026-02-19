package com.gaswater.gaswater.dto.auth;

import com.gaswater.gaswater.entity.enums.Rol;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {

    private String token;

    @Builder.Default
    private String tipo = "Bearer";

    private Long usuarioId;
    private String username;
    private Rol rol;
    private Long personaId;
    private String nombreCompleto;
}

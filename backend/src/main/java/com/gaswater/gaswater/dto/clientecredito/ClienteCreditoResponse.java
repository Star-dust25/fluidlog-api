package com.gaswater.gaswater.dto.clientecredito;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClienteCreditoResponse {
    private Long id;
    private String nombre;
    private String telefono;
    private Boolean activo;
    private LocalDateTime fechaRegistro;
}

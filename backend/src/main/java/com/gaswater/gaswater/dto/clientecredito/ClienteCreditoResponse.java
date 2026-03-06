package com.gaswater.gaswater.dto.clientecredito;

import lombok.Builder;
import lombok.Value;
import java.time.LocalDateTime;

@Value
@Builder
public class ClienteCreditoResponse {

    Long id;
    String nombre;
    String telefono;
    Boolean activo;
    LocalDateTime fechaRegistro;
}
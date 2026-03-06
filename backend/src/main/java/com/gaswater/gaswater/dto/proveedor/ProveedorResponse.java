package com.gaswater.gaswater.dto.proveedor;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class ProveedorResponse {

    Long id;
    String nombre;
    String telefono;
}
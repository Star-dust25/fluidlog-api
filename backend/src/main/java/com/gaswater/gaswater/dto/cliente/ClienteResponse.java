package com.gaswater.gaswater.dto.cliente;

import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Value
@Builder
public class ClienteResponse {

    Long id;
    String dni;
    String nombres;
    String apellidoPaterno;
    String apellidoMaterno;
    String nombreCompleto;
    String telefono;
    String direccion;
    String email;
    LocalDate fechaNacimiento;
    LocalDateTime fechaRegistro;
    BigDecimal totalCompras;
    Boolean activo;
}

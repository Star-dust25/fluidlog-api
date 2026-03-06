package com.gaswater.gaswater.dto.empleado;

import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;
import java.time.LocalDate;

@Value
@Builder
public class EmpleadoResponse {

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
    BigDecimal sueldo;
    Boolean activo;
}

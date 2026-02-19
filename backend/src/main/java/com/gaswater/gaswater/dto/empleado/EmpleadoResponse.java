package com.gaswater.gaswater.dto.empleado;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmpleadoResponse {

    private Long id;
    private String dni;
    private String nombres;
    private String apellidoPaterno;
    private String apellidoMaterno;
    private String nombreCompleto;
    private String telefono;
    private String direccion;
    private String email;
    private LocalDate fechaNacimiento;
    private BigDecimal sueldo;
    private Boolean activo;
}

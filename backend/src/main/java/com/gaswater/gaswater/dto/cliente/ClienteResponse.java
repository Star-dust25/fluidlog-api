package com.gaswater.gaswater.dto.cliente;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClienteResponse {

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
    private LocalDateTime fechaRegistro;
    private BigDecimal totalCompras;
    private Boolean activo;
}

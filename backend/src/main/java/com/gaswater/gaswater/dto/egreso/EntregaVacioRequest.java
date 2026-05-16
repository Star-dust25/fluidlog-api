package com.gaswater.gaswater.dto.egreso;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EntregaVacioRequest {

    @NotNull(message = "El producto vacio es obligatorio")
    private Long productoId;

    @NotNull(message = "La cantidad de vacios entregados es obligatoria")
    @Min(value = 1, message = "La cantidad de vacios entregados debe ser al menos 1")
    private Integer cantidad;

    @Min(value = 0, message = "La cantidad de canje no puede ser negativa")
    private Integer cantidadCanje;

    private java.math.BigDecimal precioUnitario;

    private java.math.BigDecimal precioEnvase;
}
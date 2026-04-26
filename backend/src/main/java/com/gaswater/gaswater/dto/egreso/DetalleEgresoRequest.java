package com.gaswater.gaswater.dto.egreso;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DetalleEgresoRequest {

    @NotNull(message = "El producto es obligatorio")
    private Long productoId;

    // En compra multimarca identifica la marca VACIO origen de esta linea.
    private Long productoOrigenId;

    @NotNull(message = "La cantidad es obligatoria")
    @Min(value = 1, message = "La cantidad debe ser al menos 1")
    private Integer cantidad;

    @NotNull(message = "El precio unitario es obligatorio")
    @DecimalMin(value = "0.0", inclusive = true, message = "El precio no puede ser negativo")
    private BigDecimal precioUnitario;
    private BigDecimal precioEnvaseAplicado;
    private Boolean entregaEnvaseVacio;
    private Integer cantidadCanje;
}

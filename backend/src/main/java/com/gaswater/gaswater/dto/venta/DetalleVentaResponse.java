package com.gaswater.gaswater.dto.venta;

import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;

@Value
@Builder
public class DetalleVentaResponse {

    Long id;
    Long productoId;
    String productoNombre;
    Integer cantidad;
    BigDecimal precioUnitario;
    BigDecimal precioEnvaseAplicado;
    BigDecimal subtotal;
    Boolean canje;
}

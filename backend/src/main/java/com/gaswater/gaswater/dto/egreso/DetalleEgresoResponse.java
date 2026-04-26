package com.gaswater.gaswater.dto.egreso;

import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;

@Value
@Builder
public class DetalleEgresoResponse {

    Long id;
    Long productoId;
    String productoNombre;
    Long productoOrigenId;
    String productoOrigenNombre;
    String productoOrigenTipo;
    String productoOrigenEstado;
    String productoTipo;
    String productoEstado;
    Integer cantidad;
    BigDecimal precioUnitario;
    BigDecimal subtotal;
    BigDecimal precioEnvaseAplicado;
    Boolean entregaEnvaseVacio;
    Integer cantidadCanje;
}

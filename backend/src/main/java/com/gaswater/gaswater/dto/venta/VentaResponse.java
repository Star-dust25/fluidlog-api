package com.gaswater.gaswater.dto.venta;

import com.gaswater.gaswater.entity.enums.TipoVenta;
import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Value
@Builder
public class VentaResponse {

    Long id;
    LocalDateTime fechaVenta;
    BigDecimal total;
    TipoVenta tipoVenta;
    Long usuarioId;
    String usuarioNombre;
    Long clienteId;
    String clienteNombre;
    List<DetalleVentaResponse> detalles;
}

package com.gaswater.gaswater.dto.venta;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VentaResponse {

    private Long id;
    private LocalDateTime fechaVenta;
    private BigDecimal total;
    private Long usuarioId;
    private String usuarioNombre;
    private Long clienteId;
    private String clienteNombre;
    private List<DetalleVentaResponse> detalles;
}

package com.gaswater.gaswater.dto.ventacredito;

import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Value
@Builder
public class VentaCreditoResponse {

    Long id;
    Long clienteCreditoId;
    String clienteCreditoNombre;
    String clienteCreditoTelefono;
    BigDecimal montoTotal;
    BigDecimal montoPagado;
    BigDecimal saldoPendiente;
    LocalDateTime fechaVenta;
    LocalDate fechaVencimiento;
    String estado;
    LocalDateTime ultimoRecordatorio;
    String observaciones;
    Long usuarioRegistroId;
    String usuarioRegistroNombre;
    List<DetalleVentaCreditoResponse> detalles;
}

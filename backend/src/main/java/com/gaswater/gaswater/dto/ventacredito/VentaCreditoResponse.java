package com.gaswater.gaswater.dto.ventacredito;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VentaCreditoResponse {
    private Long id;
    private Long clienteCreditoId;
    private String clienteCreditoNombre;
    private String clienteCreditoTelefono;
    private BigDecimal montoTotal;
    private BigDecimal montoPagado;
    private BigDecimal saldoPendiente;
    private LocalDateTime fechaVenta;
    private LocalDate fechaVencimiento;
    private String estado;
    private LocalDateTime ultimoRecordatorio;
    private String observaciones;
    private Long usuarioRegistroId;
    private String usuarioRegistroNombre;
    private List<DetalleVentaCreditoResponse> detalles;
}

package com.gaswater.gaswater.dto.dashboard;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardAdminResponse {

    private BigDecimal totalVentasMes;
    private BigDecimal totalVentasHoy;
    private BigDecimal totalEgresosMes;
    private BigDecimal totalEgresosHoy;
    private BigDecimal gananciaMes;
    private BigDecimal gananciaHoy;
    private Long cantidadVentasMes;
    private Long cantidadVentasHoy;
    private Integer stockBidonesAgua;
    private Integer stockBalonesGas;
    private Integer totalClientes;
    private Integer totalEmpleados;
}

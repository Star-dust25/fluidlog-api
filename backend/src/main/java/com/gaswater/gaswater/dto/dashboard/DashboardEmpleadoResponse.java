package com.gaswater.gaswater.dto.dashboard;

import lombok.Builder;
import lombok.Value;

import java.math.BigDecimal;

@Value
@Builder
public class DashboardEmpleadoResponse {

    BigDecimal totalVentasHoy;
    Long cantidadVentasHoy;
    BigDecimal totalVentasMes;
    Long cantidadVentasMes;
    Integer stockListoParaVenta;
    Integer stockBidonesAgua;
    Integer stockBalonesGas;
}

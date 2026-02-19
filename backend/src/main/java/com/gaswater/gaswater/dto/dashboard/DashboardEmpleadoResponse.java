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
public class DashboardEmpleadoResponse {

    private BigDecimal totalVentasMes;
    private Long cantidadVentasMes;
    private Integer stockBidonesAgua;
    private Integer stockBalonesGas;
}

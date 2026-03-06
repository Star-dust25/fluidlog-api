package com.gaswater.gaswater.dto.dashboard;

import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;

@Value
@Builder
public class DashboardAdminResponse {

    BigDecimal totalVentasMes;
    BigDecimal totalVentasHoy;
    BigDecimal totalEgresosMes;
    BigDecimal totalEgresosHoy;
    BigDecimal gananciaMes;
    BigDecimal gananciaHoy;
    Long cantidadVentasMes;
    Long cantidadVentasHoy;
    Integer stockBidonesAgua;
    Integer stockBalonesGas;
    Integer totalClientes;
    Integer totalEmpleados;
    Integer stockListoParaVenta;
    Integer envasesPrestados;
    Integer stockVacio;
}

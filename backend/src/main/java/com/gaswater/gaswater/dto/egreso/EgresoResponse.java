package com.gaswater.gaswater.dto.egreso;

import com.gaswater.gaswater.entity.enums.TipoEgreso;
import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Value
@Builder
public class EgresoResponse {

    Long id;
    LocalDateTime fechaEgreso;
    String descripcion;
    BigDecimal monto;
    TipoEgreso tipo;
    Long usuarioRegistroId;
    String usuarioRegistroNombre;
    Long proveedorId;
    String proveedorNombre;
    Long empleadoId;
    String empleadoNombre;
    List<DetalleEgresoResponse> detalles;
}

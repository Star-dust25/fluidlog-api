package com.gaswater.gaswater.dto.egreso;

import com.gaswater.gaswater.entity.enums.TipoEgreso;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EgresoResponse {

    private Long id;
    private LocalDateTime fechaEgreso;
    private String descripcion;
    private BigDecimal monto;
    private TipoEgreso tipo;
    private Long usuarioRegistroId;
    private String usuarioRegistroNombre;
}

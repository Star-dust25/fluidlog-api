package com.gaswater.gaswater.dto.egreso;

import com.gaswater.gaswater.entity.enums.TipoEgreso;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EgresoRequest {

    private String descripcion;

    @NotNull(message = "El tipo de egreso es obligatorio")
    private TipoEgreso tipo;
    private LocalDateTime fechaEgreso;
    private BigDecimal monto;
    private Long proveedorId;
    private Long empleadoId;

    @Builder.Default
    private List<DetalleEgresoRequest> detalles = new ArrayList<>();

    @Builder.Default
    private List<EntregaVacioRequest> entregasVacio = new ArrayList<>();
}
